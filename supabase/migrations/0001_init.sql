-- Score — initial schema
-- Every row belongs to the signed-in account (owner_id = auth.uid()).
-- Row Level Security keeps each account's players, groups and games private.
-- Run this in the Supabase SQL editor (or `supabase db push`).

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Players & groups
-- ---------------------------------------------------------------------------
create table if not exists public.players (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name         text not null check (length(trim(name)) > 0),
  nickname     text,
  avatar       text,                 -- small data-URL thumbnail (optional)
  archived_at  timestamptz,
  is_demo      boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
-- prevent duplicate players (same name + nickname) per account
create unique index if not exists players_unique_name
  on public.players (owner_id, lower(trim(name)), lower(coalesce(trim(nickname), '')));

create table if not exists public.groups (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name         text not null check (length(trim(name)) > 0),
  description  text,
  color        text not null default 'brand',
  icon         text not null default 'users',
  archived_at  timestamptz,
  is_demo      boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- many-to-many: a player can belong to several groups
create table if not exists public.group_members (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  group_id    uuid not null references public.groups(id) on delete cascade,
  player_id   uuid not null references public.players(id) on delete cascade,
  is_demo     boolean not null default false,
  created_at  timestamptz not null default now(),
  unique (group_id, player_id)
);

-- ---------------------------------------------------------------------------
-- Game catalogue (built-in + custom). New games = new rows, no code change
-- needed for round-based games. `engine` picks the scoring interface.
-- ---------------------------------------------------------------------------
create table if not exists public.games (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  key          text not null,                       -- 'dominoes', 'chess', 'hand', ...
  name_en      text not null,
  name_ar      text not null,
  engine       text not null check (engine in ('rounds', 'chess')),
  icon         text not null default 'dice',
  settings     jsonb not null default '{}'::jsonb,  -- default scoring rules (editable)
  is_builtin   boolean not null default false,
  sort         int not null default 100,
  archived_at  timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (owner_id, key)
);

-- ---------------------------------------------------------------------------
-- Sessions (one played game), teams, participants, rounds, scores
-- ---------------------------------------------------------------------------
create table if not exists public.sessions (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  game_id       uuid not null references public.games(id) on delete restrict,
  group_id      uuid references public.groups(id) on delete set null,
  status        text not null default 'in_progress' check (status in ('in_progress', 'completed')),
  mode          text not null default 'individual' check (mode in ('individual', 'teams')),
  settings      jsonb not null default '{}'::jsonb,  -- rules snapshot used for this session
  result        jsonb not null default '{}'::jsonb,  -- chess result / manual winner override
  notes         text,
  started_at    timestamptz not null default now(),
  completed_at  timestamptz,
  is_demo       boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists sessions_owner_started on public.sessions (owner_id, started_at desc);
create index if not exists sessions_game on public.sessions (game_id);
create index if not exists sessions_group on public.sessions (group_id);

create table if not exists public.teams (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  session_id   uuid not null references public.sessions(id) on delete cascade,
  name         text not null,
  position     int not null default 0,
  final_score  numeric,
  outcome      text check (outcome in ('win', 'loss', 'draw')),
  is_demo      boolean not null default false,
  created_at   timestamptz not null default now()
);
create index if not exists teams_session on public.teams (session_id);

create table if not exists public.session_players (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  session_id   uuid not null references public.sessions(id) on delete cascade,
  -- restrict: a player who has played can be archived, never hard-deleted,
  -- so completed game records are never lost.
  player_id    uuid not null references public.players(id) on delete restrict,
  team_id      uuid references public.teams(id) on delete set null,
  side         text check (side in ('white', 'black')),
  position     int not null default 0,
  final_score  numeric,
  placement    int,
  outcome      text check (outcome in ('win', 'loss', 'draw')),
  is_demo      boolean not null default false,
  created_at   timestamptz not null default now(),
  unique (session_id, player_id)
);
create index if not exists session_players_player on public.session_players (player_id);
create index if not exists session_players_session on public.session_players (session_id);

create table if not exists public.rounds (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  session_id  uuid not null references public.sessions(id) on delete cascade,
  number      int not null,
  is_demo     boolean not null default false,
  created_at  timestamptz not null default now()
);
create index if not exists rounds_session on public.rounds (session_id);

create table if not exists public.round_scores (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  session_id  uuid not null references public.sessions(id) on delete cascade,
  round_id    uuid not null references public.rounds(id) on delete cascade,
  team_id     uuid references public.teams(id) on delete cascade,     -- team games
  player_id   uuid references public.players(id) on delete restrict, -- individual games
  points      numeric not null default 0,
  is_demo     boolean not null default false,
  created_at  timestamptz not null default now(),
  check (team_id is not null or player_id is not null)
);
create index if not exists round_scores_round on public.round_scores (round_id);
create index if not exists round_scores_session on public.round_scores (session_id);

create index if not exists group_members_player on public.group_members (player_id);
create index if not exists session_players_team on public.session_players (team_id);
create index if not exists round_scores_team on public.round_scores (team_id);
create index if not exists round_scores_player on public.round_scores (player_id);

-- ---------------------------------------------------------------------------
-- updated_at trigger
-- ---------------------------------------------------------------------------
create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['players', 'groups', 'games', 'sessions'] loop
    execute format('drop trigger if exists touch_%1$s on public.%1$s', t);
    execute format('create trigger touch_%1$s before update on public.%1$s
                    for each row execute function public.touch_updated_at()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Row Level Security: private per account
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['players', 'groups', 'group_members', 'games', 'sessions',
                           'teams', 'session_players', 'rounds', 'round_scores'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "owner access" on public.%I', t);
    execute format('create policy "owner access" on public.%I for all to authenticated
                    using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()))', t);
    -- signed-in accounts only; visitors get nothing
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create index if not exists %1$s_owner on public.%1$s (owner_id)', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Realtime: other signed-in devices refresh automatically
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['players', 'groups', 'group_members', 'games', 'sessions',
                           'teams', 'session_players', 'rounds', 'round_scores'] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;
