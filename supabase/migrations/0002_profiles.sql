-- One profile per account: the owner's own name and photo.
create table if not exists public.profiles (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null unique default auth.uid() references auth.users(id) on delete cascade,
  name        text not null default '' check (length(name) <= 60),
  -- small square thumbnail made in the browser, stored as a data URL
  avatar      text check (avatar like 'data:image/%' and length(avatar) <= 300000),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create or replace trigger touch_profiles before update on public.profiles
  for each row execute function public.touch_updated_at();

alter table public.profiles enable row level security;
create policy "owner access" on public.profiles for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
revoke all on public.profiles from anon;
grant select, insert, update, delete on public.profiles to authenticated;

alter publication supabase_realtime add table public.profiles;
