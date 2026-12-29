-- Game night invites: the host picks a date and shares a link; whoever has the
-- link can see that one invite and reply, with or without an account.

create table if not exists public.events (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  code        text not null unique check (code ~ '^[0-9a-f]{24}$'),
  title       text not null check (length(trim(title)) between 1 and 80),
  starts_at   timestamptz not null,
  place       text check (length(place) <= 200),
  note        text check (length(note) <= 300),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists events_owner on public.events (owner_id);
create or replace trigger touch_events before update on public.events
  for each row execute function public.touch_updated_at();
alter table public.events enable row level security;
revoke all on public.events from anon, authenticated;
grant select, insert, update, delete on public.events to authenticated;
create policy "owner access" on public.events for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

-- Written only by answer_event(). The host can read them and remove one.
create table if not exists public.event_replies (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null references auth.users(id) on delete cascade,  -- the host
  event_id    uuid not null references public.events(id) on delete cascade,
  guest_hash  text not null,  -- proves a later change comes from the same phone
  name        text not null check (length(name) between 1 and 40),
  answer      text not null check (answer in ('yes', 'maybe', 'no')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (event_id, guest_hash)
);
create index if not exists event_replies_owner on public.event_replies (owner_id);
alter table public.event_replies enable row level security;
revoke all on public.event_replies from anon, authenticated;
grant select, delete on public.event_replies to authenticated;
create policy "host reads" on public.event_replies for select to authenticated using (owner_id = (select auth.uid()));
create policy "host removes" on public.event_replies for delete to authenticated using (owner_id = (select auth.uid()));

/** One invite, for whoever has its link. `guest` is a secret their phone made up. */
create or replace function public.event_info(event_code text, guest text default null) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'title', e.title, 'starts_at', e.starts_at, 'place', e.place, 'note', e.note,
    'closed', e.starts_at < now() - interval '12 hours',
    'host', (select p.name from public.profiles p where p.owner_id = e.owner_id),
    'mine', (select json_build_object('name', r.name, 'answer', r.answer) from public.event_replies r
             where r.event_id = e.id and r.guest_hash = encode(extensions.digest(guest, 'sha256'), 'hex')),
    'replies', coalesce((select json_agg(json_build_object('name', r.name, 'answer', r.answer) order by r.created_at)
                         from public.event_replies r where r.event_id = e.id), '[]'::json))
  from public.events e where e.code = event_code
$$;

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
  if not exists (select 1 from public.event_replies where event_id = e.id and guest_hash = h)
     and (select count(*) from public.event_replies where event_id = e.id) >= 100 then
    raise exception 'FULL' using errcode = 'P0001';
  end if;
  insert into public.event_replies (owner_id, event_id, guest_hash, name, answer) values (e.owner_id, e.id, h, n, reply)
    on conflict (event_id, guest_hash) do update set name = excluded.name, answer = excluded.answer, updated_at = now();
  return public.event_info(event_code, guest);
end $$;
revoke all on function public.event_info(text, text) from public;
revoke all on function public.answer_event(text, text, text, text) from public;
grant execute on function public.event_info(text, text) to anon, authenticated;
grant execute on function public.answer_event(text, text, text, text) to anon, authenticated;

alter publication supabase_realtime add table public.events, public.event_replies;
