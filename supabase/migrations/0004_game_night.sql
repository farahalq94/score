-- Live scoreboard links, a photo per game, and tournaments.

-- ------------------------------------------------------- live scoreboard
-- Whoever has the code can watch one game without an account, and nothing else.
create table if not exists public.live_links (
  session_id  uuid primary key references public.sessions(id) on delete cascade,
  owner_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  code        text not null unique default encode(extensions.gen_random_bytes(12), 'hex'),
  created_at  timestamptz not null default now()
);
create index if not exists live_links_owner on public.live_links (owner_id);
alter table public.live_links enable row level security;
revoke all on public.live_links from anon, authenticated;
grant select on public.live_links to authenticated;
create policy "own links" on public.live_links for select to authenticated using (owner_id = (select auth.uid()));

/** Turn the link for one of my games on (returns its code) or off (returns null). */
create or replace function public.share_live(session uuid, turn_on boolean default true) returns text
language plpgsql security definer set search_path = '' as $$
declare c text;
begin
  if not exists (select 1 from public.sessions where id = session and owner_id = auth.uid()) then
    raise exception 'NOT_FOUND' using errcode = 'P0001';
  end if;
  if not turn_on then
    delete from public.live_links where session_id = session;
    return null;
  end if;
  insert into public.live_links (session_id, owner_id) values (session, auth.uid()) on conflict (session_id) do nothing;
  select code into c from public.live_links where session_id = session;
  return c;
end $$;
revoke all on function public.share_live(uuid, boolean) from public, anon;
grant execute on function public.share_live(uuid, boolean) to authenticated;

/** The scoreboard behind a link. Nicknames are the host's private notes, so real names are shown. */
create or replace function public.live_game(live_code text) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'status', s.status, 'mode', s.mode, 'started_at', s.started_at,
    'direction', s.settings->>'direction', 'end', s.settings->>'end', 'target', s.settings->'target',
    'chess', s.result->>'chess',
    'game', json_build_object('id', g.id, 'key', g.key, 'name_en', g.name_en, 'name_ar', g.name_ar, 'icon', g.icon,
                              'engine', g.engine, 'settings', json_build_object('kind', g.settings->'kind')),
    'rounds', (select count(*) from public.rounds r where r.session_id = s.id),
    'last', (select json_object_agg(coalesce(x.team_id, x.player_id), x.points) from public.round_scores x
             where x.round_id = (select r.id from public.rounds r where r.session_id = s.id order by r.number desc limit 1)),
    'entrants', case when s.mode = 'teams' then
      (select json_agg(json_build_object('id', t.id, 'name', t.name, 'score', coalesce(t.final_score, 0), 'outcome', t.outcome,
          'players', (select json_agg(json_build_object('name', p.name, 'avatar', p.avatar) order by sp.position)
                      from public.session_players sp join public.players p on p.id = sp.player_id where sp.team_id = t.id))
          order by t.position) from public.teams t where t.session_id = s.id)
    else
      (select json_agg(json_build_object('id', p.id, 'name', p.name, 'score', coalesce(sp.final_score, 0), 'outcome', sp.outcome,
          'side', sp.side, 'players', json_build_array(json_build_object('name', p.name, 'avatar', p.avatar))) order by sp.position)
       from public.session_players sp join public.players p on p.id = sp.player_id where sp.session_id = s.id)
    end)
  from public.live_links l
  join public.sessions s on s.id = l.session_id
  join public.games g on g.id = s.game_id
  where l.code = live_code
$$;
revoke all on function public.live_game(text) from public;
grant execute on function public.live_game(text) to anon, authenticated;

-- ----------------------------------------------------- photo of the night
-- Kept apart from sessions so photos are only downloaded when looked at.
create table if not exists public.session_photos (
  session_id  uuid primary key references public.sessions(id) on delete cascade,
  owner_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  photo       text not null check (photo like 'data:image/jpeg;base64,%' and length(photo) < 900000),
  created_at  timestamptz not null default now()
);
create index if not exists session_photos_owner on public.session_photos (owner_id);
alter table public.session_photos enable row level security;
revoke all on public.session_photos from anon;
grant select, insert, update, delete on public.session_photos to authenticated;
create policy "owner access" on public.session_photos for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid())
              and exists (select 1 from public.sessions s where s.id = session_id and s.owner_id = (select auth.uid())));

-- ----------------------------------------------------------- tournaments
-- data = {entries: [{id, name, playerIds}], results: {matchKey: {sessionId?, winner?}}}
create table if not exists public.tournaments (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name        text not null check (length(trim(name)) between 1 and 80),
  game_id     uuid references public.games(id) on delete set null,
  group_id    uuid references public.groups(id) on delete set null,
  format      text not null check (format in ('knockout', 'league')),
  data        jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists tournaments_owner on public.tournaments (owner_id);
create index if not exists tournaments_game on public.tournaments (game_id);
create index if not exists tournaments_group on public.tournaments (group_id);
create or replace trigger touch_tournaments before update on public.tournaments
  for each row execute function public.touch_updated_at();
alter table public.tournaments enable row level security;
revoke all on public.tournaments from anon;
grant select, insert, update, delete on public.tournaments to authenticated;
create policy "owner access" on public.tournaments for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
alter publication supabase_realtime add table public.tournaments;
