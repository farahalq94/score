-- Each account's own forfeits, and the ready-made ones it switched off.
alter table public.profiles add column forfeits jsonb;
alter table public.profiles add constraint profiles_forfeits check (length(forfeits::text) <= 30000);
