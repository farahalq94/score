-- Game Night: every player is a real account, and Score Plus (yearly pass).
--
-- Rules that must hold whatever the app sends are enforced here:
--  * a new player row must point at an account that agreed to be added
--  * only an account's own profile changes its name and photo
--  * starting any game except Uno needs Score Plus (once plus_required is on)
--  * passes and payments are written by the payment service only
-- Triggers check current_user: requests from the app run as `authenticated`,
-- while the security-definer functions below run as their owner.

-- ---------------------------------------------------------------------------
-- Profiles: username
-- ---------------------------------------------------------------------------
alter table public.profiles add column if not exists username text;
alter table public.profiles add constraint profiles_username_format check (username ~ '^[a-z0-9_]{3,20}$');
create unique index if not exists profiles_username on public.profiles (username);

-- ---------------------------------------------------------------------------
-- Players belong to accounts
-- ---------------------------------------------------------------------------
alter table public.players add column if not exists account_id uuid references auth.users(id) on delete set null;
create unique index if not exists players_owner_account on public.players (owner_id, account_id) where account_id is not null;
create index if not exists players_account on public.players (account_id);
-- two friends may share a name, so only rows without an account must be unique by name
drop index if exists public.players_unique_name;
create unique index players_unique_name
  on public.players (owner_id, lower(trim(name)), lower(coalesce(trim(nickname), ''))) where account_id is null;

create or replace function public.guard_players() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user <> 'authenticated' then return new; end if;
  if tg_op = 'INSERT' then
    -- the app saves with upsert: rows that already exist continue as updates
    if exists (select 1 from public.players p where p.id = new.id) then return new; end if;
    raise exception 'PLAYER_NEEDS_ACCOUNT' using errcode = 'P0001';
  end if;
  new.account_id := old.account_id;
  if old.account_id is not null then
    new.name := old.name;
    new.avatar := old.avatar;
  end if;
  return new;
end $$;
create or replace trigger guard_players before insert or update on public.players
  for each row execute function public.guard_players();

create or replace function public.guard_session_players() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user <> 'authenticated' then return new; end if;
  if tg_op = 'INSERT' and exists (select 1 from public.session_players s where s.id = new.id) then return new; end if;
  if tg_op = 'UPDATE' and new.player_id = old.player_id then return new; end if;
  if not exists (select 1 from public.players p where p.id = new.player_id and p.account_id is not null) then
    raise exception 'PLAYER_NEEDS_ACCOUNT' using errcode = 'P0001';
  end if;
  return new;
end $$;
create or replace trigger guard_session_players before insert or update on public.session_players
  for each row execute function public.guard_session_players();

-- A profile change shows up everywhere that account is a player, and every
-- account is a player in its own list.
create or replace function public.sync_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if trim(new.name) = '' then return new; end if;
  update public.players set name = new.name, avatar = new.avatar
    where account_id = new.owner_id and (name, avatar) is distinct from (new.name, new.avatar);
  insert into public.players (owner_id, account_id, name, avatar)
    values (new.owner_id, new.owner_id, new.name, new.avatar)
    on conflict (owner_id, account_id) where account_id is not null do nothing;
  return new;
end $$;
revoke all on function public.sync_profile() from public, anon, authenticated;
create or replace trigger sync_profile after insert or update on public.profiles
  for each row execute function public.sync_profile();

-- ---------------------------------------------------------------------------
-- Adding friends: invite links and requests by username
-- ---------------------------------------------------------------------------
create table if not exists public.invites (
  owner_id    uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  code        text not null unique default encode(extensions.gen_random_bytes(12), 'hex'),
  expires_at  timestamptz not null default now() + interval '30 days'
);
create table if not exists public.friend_requests (
  id          uuid primary key default gen_random_uuid(),
  from_id     uuid not null references auth.users(id) on delete cascade,
  to_id       uuid not null references auth.users(id) on delete cascade,
  created_at  timestamptz not null default now(),
  unique (from_id, to_id),
  check (from_id <> to_id)
);
create index if not exists friend_requests_to on public.friend_requests (to_id);
alter table public.invites enable row level security;
alter table public.friend_requests enable row level security;
revoke all on public.invites, public.friend_requests from anon, authenticated;
-- Requests are readable by the person asked, so their app hears about them live.
grant select on public.friend_requests to authenticated;
create policy "sent or received" on public.friend_requests for select to authenticated
  using (to_id = (select auth.uid()) or from_id = (select auth.uid()));
create policy "own link" on public.invites for select to authenticated using (owner_id = (select auth.uid()));
alter publication supabase_realtime add table public.friend_requests;

-- internal: put each account in the other's player list
create or replace function public.link_accounts(a uuid, b uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.players (owner_id, account_id, name, avatar)
    select x.owner_id, p.owner_id, p.name, p.avatar
    from (values (a, b), (b, a)) as x(owner_id, friend_id)
    join public.profiles p on p.owner_id = x.friend_id
    on conflict (owner_id, account_id) where account_id is not null
      do update set archived_at = null;
  delete from public.friend_requests where (from_id, to_id) in ((a, b), (b, a));
end $$;
revoke all on function public.link_accounts(uuid, uuid) from public, anon, authenticated;

create or replace function public.need_profile() returns uuid
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles where owner_id = auth.uid() and trim(name) <> '' and username is not null) then
    raise exception 'PROFILE_REQUIRED' using errcode = 'P0001';
  end if;
  return auth.uid();
end $$;
revoke all on function public.need_profile() from public, anon, authenticated;

/* The caller's reusable link; `renew` replaces it, so an old link stops working. */
create or replace function public.my_invite(renew boolean default false) returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.need_profile(); c text;
begin
  if renew then delete from public.invites where owner_id = me;
  else delete from public.invites where owner_id = me and expires_at < now() + interval '1 day'; end if;
  insert into public.invites (owner_id) values (me) on conflict (owner_id) do nothing;
  select code into c from public.invites where owner_id = me;
  return c;
end $$;

create or replace function public.invite_info(invite_code text)
returns table (name text, username text, avatar text, is_me boolean, already boolean)
language sql stable security definer set search_path = '' as $$
  select p.name, p.username, p.avatar, p.owner_id = auth.uid(),
         exists (select 1 from public.players x where x.owner_id = p.owner_id and x.account_id = auth.uid() and x.archived_at is null)
  from public.invites i join public.profiles p on p.owner_id = i.owner_id
  where i.code = invite_code and i.expires_at > now() and auth.uid() is not null
$$;

create or replace function public.accept_invite(invite_code text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.need_profile(); host uuid;
begin
  select owner_id into host from public.invites where code = invite_code and expires_at > now();
  if host is null then raise exception 'INVITE_INVALID' using errcode = 'P0001'; end if;
  if host <> me then perform public.link_accounts(host, me); end if;
end $$;

/* Exact username only, so accounts can't be browsed. */
create or replace function public.find_account(wanted text)
returns table (name text, username text, avatar text, state text)
language sql stable security definer set search_path = '' as $$
  select p.name, p.username, p.avatar,
    case when p.owner_id = auth.uid() then 'me'
         when exists (select 1 from public.players x where x.owner_id = auth.uid() and x.account_id = p.owner_id) then 'added'
         when exists (select 1 from public.friend_requests r where r.from_id = auth.uid() and r.to_id = p.owner_id) then 'sent'
         else 'new' end
  from public.profiles p
  where p.username = lower(trim(leading '@' from trim(wanted))) and auth.uid() is not null
$$;

create or replace function public.request_friend(wanted text) returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.need_profile(); them uuid;
begin
  select owner_id into them from public.profiles where username = lower(trim(leading '@' from trim(wanted)));
  if them is null or them = me then raise exception 'NOT_FOUND' using errcode = 'P0001'; end if;
  -- they already asked me: that is a yes from both sides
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

create or replace function public.my_requests()
returns table (id uuid, name text, username text, avatar text)
language sql stable security definer set search_path = '' as $$
  select r.id, p.name, p.username, p.avatar
  from public.friend_requests r join public.profiles p on p.owner_id = r.from_id
  where r.to_id = auth.uid() order by r.created_at
$$;

create or replace function public.answer_request(request_id uuid, accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.need_profile(); sender uuid;
begin
  delete from public.friend_requests where id = request_id and to_id = me returning from_id into sender;
  if sender is not null and accept then perform public.link_accounts(sender, me); end if;
end $$;

-- ---------------------------------------------------------------------------
-- Score Plus
-- ---------------------------------------------------------------------------
create table if not exists public.plus_config (
  only_row       boolean primary key default true check (only_row),
  plus_required  boolean not null default false,   -- the lock on every game except Uno
  accept_test    boolean not null default true,    -- turn off when Tap goes live
  price          numeric(10,3) not null default 5.000 check (price > 0),
  currency       text not null default 'KWD'
);
insert into public.plus_config default values on conflict do nothing;

create table if not exists public.plus_passes (
  owner_id    uuid not null references auth.users(id) on delete cascade,
  live        boolean not null,                     -- false = bought with test cards
  expires_at  timestamptz not null,
  primary key (owner_id, live)
);
create table if not exists public.payments (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid references auth.users(id) on delete set null,  -- keep the record for accounting
  charge_id    text unique,
  amount       numeric(10,3) not null,
  currency     text not null,
  status       text not null default 'STARTED',
  live         boolean,
  created_at   timestamptz not null default now(),
  paid_at      timestamptz
);
create index if not exists payments_owner on public.payments (owner_id, created_at desc);

alter table public.plus_config enable row level security;
alter table public.plus_passes enable row level security;
alter table public.payments enable row level security;
revoke all on public.plus_config, public.plus_passes, public.payments from anon, authenticated;
grant select on public.plus_config, public.plus_passes, public.payments to authenticated;
create policy "everyone reads the price" on public.plus_config for select to authenticated using (true);
create policy "own passes" on public.plus_passes for select to authenticated using (owner_id = (select auth.uid()));
create policy "own payments" on public.payments for select to authenticated using (owner_id = (select auth.uid()));
grant all on public.plus_config, public.plus_passes, public.payments to service_role;

create or replace function public.my_plus()
returns table (required boolean, expires_at timestamptz, price numeric, currency text)
language sql stable security definer set search_path = '' as $$
  select c.plus_required,
         (select max(p.expires_at) from public.plus_passes p where p.owner_id = auth.uid() and (p.live or c.accept_test)),
         c.price, c.currency
  from public.plus_config c where auth.uid() is not null
$$;

/* Records a charge confirmed with Tap. Safe to call twice: one charge adds one year. */
create or replace function public.settle_payment(payment uuid, charge text, new_status text, is_live boolean) returns text
language plpgsql security definer set search_path = '' as $$
declare p public.payments;
begin
  select * into p from public.payments where id = payment for update;
  if p.id is null or (p.charge_id is not null and p.charge_id <> charge) then return 'UNKNOWN'; end if;
  if p.status = 'CAPTURED' then return p.status; end if;
  update public.payments set status = new_status, charge_id = charge, live = is_live,
    paid_at = case when new_status = 'CAPTURED' then now() end where id = payment;
  if new_status = 'CAPTURED' and p.owner_id is not null then
    insert into public.plus_passes as x (owner_id, live, expires_at) values (p.owner_id, is_live, now() + interval '1 year')
      on conflict (owner_id, live) do update set expires_at = greatest(x.expires_at, now()) + interval '1 year';
  end if;
  return new_status;
end $$;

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
  if (select plus_required from public.plus_config)
     and not coalesce((select expires_at > now() from public.my_plus()), false) then
    raise exception 'SCORE_PLUS_REQUIRED' using errcode = 'P0001';
  end if;
  return new;
end $$;
create or replace trigger guard_sessions before insert or update on public.sessions
  for each row execute function public.guard_sessions();

-- the free game stays Uno
create or replace function public.guard_games() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then new.key := old.key; end if;
  if new.key = 'uno' then new.name_en := 'Uno'; new.name_ar := 'أونو'; end if;
  return new;
end $$;
create or replace trigger guard_games before insert or update on public.games
  for each row execute function public.guard_games();

-- ---------------------------------------------------------------------------
-- Who may call what
-- ---------------------------------------------------------------------------
do $$
declare f text;
begin
  foreach f in array array['my_invite(boolean)', 'invite_info(text)', 'accept_invite(text)', 'find_account(text)',
                           'request_friend(text)', 'my_requests()', 'answer_request(uuid, boolean)', 'my_plus()'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
revoke all on function public.settle_payment(uuid, text, text, boolean) from public, anon, authenticated;
grant execute on function public.settle_payment(uuid, text, text, boolean) to service_role;
revoke all on function public.guard_sessions() from public, anon, authenticated;
