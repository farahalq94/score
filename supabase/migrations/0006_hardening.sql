-- Security hardening: narrower privileges, rows that can't point into another
-- account, size limits, and limits on repeated requests.

-- ------------------------------------------------------------- privileges
-- Row level security doesn't cover TRUNCATE, so nobody but the owner gets it.
revoke truncate, references, trigger on all tables in schema public from anon, authenticated;
-- A table or function added later is closed until a migration opens it.
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public revoke execute on functions from anon, authenticated;
alter default privileges for role postgres revoke execute on functions from public;
revoke all on function public.guard_games(), public.guard_players(), public.guard_session_players(), public.touch_updated_at()
  from public, anon, authenticated;

-- ------------------------------------------- links stay inside one account
-- (id, owner_id) is checked together, so a row can't refer to someone else's.
-- "no action" still protects players and games that have history, but lets an
-- account be deleted as a whole.
alter table public.players  add constraint players_id_owner  unique (id, owner_id);
alter table public.groups   add constraint groups_id_owner   unique (id, owner_id);
alter table public.games    add constraint games_id_owner    unique (id, owner_id);
alter table public.sessions add constraint sessions_id_owner unique (id, owner_id);
alter table public.teams    add constraint teams_id_owner    unique (id, owner_id);
alter table public.rounds   add constraint rounds_id_owner   unique (id, owner_id);

alter table public.group_members
  drop constraint group_members_group_id_fkey, drop constraint group_members_player_id_fkey,
  add constraint group_members_group_id_fkey  foreign key (group_id, owner_id)  references public.groups (id, owner_id)  on delete cascade,
  add constraint group_members_player_id_fkey foreign key (player_id, owner_id) references public.players (id, owner_id) on delete cascade;
alter table public.sessions
  drop constraint sessions_game_id_fkey, drop constraint sessions_group_id_fkey,
  add constraint sessions_game_id_fkey  foreign key (game_id, owner_id)  references public.games (id, owner_id),
  add constraint sessions_group_id_fkey foreign key (group_id, owner_id) references public.groups (id, owner_id) on delete set null (group_id);
alter table public.teams
  drop constraint teams_session_id_fkey,
  add constraint teams_session_id_fkey foreign key (session_id, owner_id) references public.sessions (id, owner_id) on delete cascade;
alter table public.session_players
  drop constraint session_players_session_id_fkey, drop constraint session_players_player_id_fkey, drop constraint session_players_team_id_fkey,
  add constraint session_players_session_id_fkey foreign key (session_id, owner_id) references public.sessions (id, owner_id) on delete cascade,
  add constraint session_players_player_id_fkey  foreign key (player_id, owner_id)  references public.players (id, owner_id),
  add constraint session_players_team_id_fkey    foreign key (team_id, owner_id)    references public.teams (id, owner_id) on delete set null (team_id);
alter table public.rounds
  drop constraint rounds_session_id_fkey,
  add constraint rounds_session_id_fkey foreign key (session_id, owner_id) references public.sessions (id, owner_id) on delete cascade;
alter table public.round_scores
  drop constraint round_scores_session_id_fkey, drop constraint round_scores_round_id_fkey,
  drop constraint round_scores_team_id_fkey, drop constraint round_scores_player_id_fkey,
  add constraint round_scores_session_id_fkey foreign key (session_id, owner_id) references public.sessions (id, owner_id) on delete cascade,
  add constraint round_scores_round_id_fkey   foreign key (round_id, owner_id)   references public.rounds (id, owner_id)   on delete cascade,
  add constraint round_scores_team_id_fkey    foreign key (team_id, owner_id)    references public.teams (id, owner_id)    on delete cascade,
  add constraint round_scores_player_id_fkey  foreign key (player_id, owner_id)  references public.players (id, owner_id);
alter table public.tournaments
  drop constraint tournaments_game_id_fkey, drop constraint tournaments_group_id_fkey,
  add constraint tournaments_game_id_fkey  foreign key (game_id, owner_id)  references public.games (id, owner_id)  on delete set null (game_id),
  add constraint tournaments_group_id_fkey foreign key (group_id, owner_id) references public.groups (id, owner_id) on delete set null (group_id);

-- ------------------------------------------------------------ size limits
alter table public.players
  add constraint players_size check (length(name) <= 80 and length(nickname) <= 80),
  add constraint players_photo check (avatar like 'data:image/jpeg;base64,%' and length(avatar) <= 300000);
alter table public.profiles add constraint profiles_photo check (avatar like 'data:image/jpeg;base64,%');
alter table public.groups add constraint groups_size
  check (length(name) <= 80 and length(coalesce(description, '')) <= 2000 and length(color) <= 40 and length(icon) <= 40);
alter table public.games add constraint games_size
  check (length(key) <= 80 and length(name_en) <= 80 and length(name_ar) <= 80 and length(icon) <= 40 and length(settings::text) <= 10000);
alter table public.sessions add constraint sessions_size
  check (length(settings::text) <= 10000 and length(result::text) <= 10000 and length(coalesce(notes, '')) <= 2000);
alter table public.teams add constraint teams_size check (length(name) <= 80);
alter table public.tournaments add constraint tournaments_size check (length(data::text) <= 100000);

/** Most rows one account may keep in a table; the number is the trigger's argument. */
create or replace function public.limit_rows() returns trigger
language plpgsql security definer set search_path = '' as $$
declare n bigint;
begin
  execute format('select count(*) from public.%I where owner_id = $1', tg_table_name) into n using new.owner_id;
  if n > tg_argv[0]::int then raise exception 'LIMIT_REACHED' using errcode = 'P0001'; end if;
  return null;
end $$;
revoke all on function public.limit_rows() from public, anon, authenticated;
create trigger limit_rows after insert on public.groups         for each row execute function public.limit_rows(200);
create trigger limit_rows after insert on public.games          for each row execute function public.limit_rows(200);
create trigger limit_rows after insert on public.tournaments    for each row execute function public.limit_rows(300);
create trigger limit_rows after insert on public.events         for each row execute function public.limit_rows(300);
create trigger limit_rows after insert on public.session_photos for each row execute function public.limit_rows(200);
create trigger limit_rows after insert on public.sessions       for each row execute function public.limit_rows(10000);

-- ------------------------------------------------------ repeated requests
create table public.rate_limits (
  key     text primary key,
  hits    int not null,
  resets  timestamptz not null
);
alter table public.rate_limits enable row level security;  -- no policy: only the functions below use it
revoke all on public.rate_limits from anon, authenticated;

/** Counts one request; false once `most` were made within `span`. */
create or replace function public.allow_hit(what text, most int, span interval) returns boolean
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  delete from public.rate_limits where key in
    (select r.key from public.rate_limits r where r.resets < now() - interval '1 hour' limit 50 for update skip locked);
  insert into public.rate_limits as r (key, hits, resets) values (what, 1, now() + span)
    on conflict (key) do update set
      hits = case when r.resets < now() then 1 else least(r.hits + 1, most + 1) end,
      resets = case when r.resets < now() then now() + span else r.resets end
    returning hits into n;
  return n <= most;
end $$;
revoke all on function public.allow_hit(text, int, interval) from public, anon, authenticated;
grant execute on function public.allow_hit(text, int, interval) to service_role;

/* Exact username only, 30 searches in 10 minutes, so accounts can't be browsed. */
create or replace function public.find_account(wanted text)
returns table (name text, username text, avatar text, state text)
language plpgsql volatile security definer set search_path = '' as $$
begin
  if auth.uid() is null then return; end if;
  if not public.allow_hit('find:' || auth.uid(), 30, interval '10 minutes') then
    raise exception 'TOO_MANY' using errcode = 'P0001';
  end if;
  return query
    select p.name, p.username, p.avatar,
      case when p.owner_id = auth.uid() then 'me'
           when exists (select 1 from public.players x where x.owner_id = auth.uid() and x.account_id = p.owner_id) then 'added'
           when exists (select 1 from public.friend_requests r where r.from_id = auth.uid() and r.to_id = p.owner_id) then 'sent'
           else 'new' end
    from public.profiles p
    where p.username = lower(trim(leading '@' from trim(wanted)));
end $$;

create or replace function public.request_friend(wanted text) returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.need_profile(); them uuid;
begin
  if not public.allow_hit('ask:' || me, 30, interval '10 minutes') then
    raise exception 'TOO_MANY' using errcode = 'P0001';
  end if;
  select owner_id into them from public.profiles where username = lower(trim(leading '@' from trim(wanted)));
  -- an answer, not an error: an error would undo the count above
  if them is null or them = me then return 'none'; end if;
  if exists (select 1 from public.friend_requests where from_id = them and to_id = me) then
    perform public.link_accounts(me, them);
    return 'added';
  end if;
  if (select count(*) from public.friend_requests where from_id = me) >= 50 then
    raise exception 'TOO_MANY' using errcode = 'P0001';
  end if;
  insert into public.friend_requests (from_id, to_id) values (me, them) on conflict do nothing;
  return 'sent';
end $$;

create or replace function public.answer_event(event_code text, guest text, guest_name text, reply text) returns json
language plpgsql security definer set search_path = '' as $$
declare
  e public.events;
  h text := encode(extensions.digest(guest, 'sha256'), 'hex');
  n text := trim(regexp_replace(guest_name, '\s+', ' ', 'g'));
begin
  if guest is null or guest !~ '^[0-9a-f]{32}$' or n is null or length(n) not between 1 and 40
     or reply is null or reply not in ('yes', 'maybe', 'no') then
    raise exception 'BAD_REPLY' using errcode = 'P0001';
  end if;
  select * into e from public.events where code = event_code for update;  -- one reply at a time, so the limit holds
  if e.id is null then raise exception 'NOT_FOUND' using errcode = 'P0001'; end if;
  if e.starts_at < now() - interval '12 hours' then raise exception 'CLOSED' using errcode = 'P0001'; end if;
  if not public.allow_hit('reply:' || e.id || ':' || h, 20, interval '10 minutes') then
    raise exception 'TOO_MANY' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.event_replies where event_id = e.id and guest_hash = h)
     and (select count(*) from public.event_replies where event_id = e.id) >= 100 then
    raise exception 'FULL' using errcode = 'P0001';
  end if;
  insert into public.event_replies (owner_id, event_id, guest_hash, name, answer) values (e.owner_id, e.id, h, n, reply)
    on conflict (event_id, guest_hash) do update set name = excluded.name, answer = excluded.answer, updated_at = now();
  return public.event_info(event_code, guest);
end $$;

/** The payment service starts every payment here: at most 5 an hour for one person. Null = too many. */
create or replace function public.start_payment(buyer uuid) returns public.payments
language plpgsql security definer set search_path = '' as $$
declare p public.payments;
begin
  if not public.allow_hit('pay:' || buyer, 5, interval '1 hour') then return null; end if;
  insert into public.payments (owner_id, amount, currency)
    select buyer, c.price, c.currency from public.plus_config c returning * into strict p;
  return p;
end $$;
revoke all on function public.start_payment(uuid) from public, anon, authenticated;
grant execute on function public.start_payment(uuid) to service_role;

-- ------------------------------------------------------------ fail closed
-- Without its settings row the lock stays on.
create or replace function public.guard_sessions() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(auth.role(), '') <> 'authenticated' then return new; end if;
  if tg_op = 'UPDATE' then
    new.game_id := old.game_id;  -- a free Uno game can't be turned into another game
    return new;
  end if;
  if exists (select 1 from public.sessions s where s.id = new.id) then return new; end if;
  if exists (select 1 from public.games g where g.id = new.game_id and g.owner_id = new.owner_id and g.key = 'uno') then return new; end if;
  if coalesce((select plus_required from public.plus_config), true)
     and not coalesce((select expires_at > now() from public.my_plus()), false) then
    raise exception 'SCORE_PLUS_REQUIRED' using errcode = 'P0001';
  end if;
  return new;
end $$;
