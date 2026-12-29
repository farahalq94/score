-- Everything needed to rebuild the project, as one consistent copy. Used by
-- scripts/backup.mjs with a secret key; nobody using the app can call it.
create or replace function public.export_backup() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare t text; part jsonb; tables jsonb := '{}';
begin
  for t in select c.relname from pg_catalog.pg_class c
           where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and c.relname <> 'rate_limits' order by 1 loop
    execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]'') from public.%I x', t) into part;
    tables := tables || jsonb_build_object(t, part);
  end loop;
  return jsonb_build_object(
    'format', 1,
    'taken_at', now(),
    -- half-finished email links are left out; they'd be out of date anyway
    'users', (select coalesce(jsonb_agg(to_jsonb(u) || '{"confirmation_token":"","recovery_token":"","email_change_token_new":"","email_change_token_current":"","phone_change_token":"","reauthentication_token":""}'), '[]') from auth.users u),
    'identities', (select coalesce(jsonb_agg(to_jsonb(i)), '[]') from auth.identities i),
    'tables', tables);
end $$;
revoke all on function public.export_backup() from public, anon, authenticated;
grant execute on function public.export_backup() to service_role;
