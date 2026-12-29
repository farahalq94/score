// Turns a saved copy into SQL for a NEW, empty Supabase project.
//   node scripts/restore.mjs "<copy>.json.gz" > restore.sql
// Run every file in supabase/migrations first, then restore.sql. It refuses to
// run where accounts already exist, so it can't overwrite a working project.
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";

const data = JSON.parse(gunzipSync(readFileSync(process.argv[2])).toString());
if (data.format !== 1) throw new Error("Unknown copy format");
const tag = `$b${randomBytes(8).toString("hex")}$`;
process.stdout.write(`begin;
do $r$ begin
  if exists (select 1 from auth.users) then raise exception 'This project already has accounts. Restore only into a new one.'; end if;
end $r$;
set local session_replication_role = replica; -- no triggers: rows go back exactly as they were
create temp table backup on commit drop as select ${tag}${JSON.stringify(data)}${tag}::jsonb as d;
do $r$
declare t record; cols text;
begin
  for t in
    select 'auth' s, 'users' n, d->'users' rows from backup
    union all select 'auth', 'identities', d->'identities' from backup
    union all select 'public', e.key, e.value from backup, jsonb_each(d->'tables') e
  loop
    if t.s = 'public' then execute format('delete from public.%I', t.n); end if;
    select string_agg(quote_ident(column_name), ',') into cols from information_schema.columns
      where table_schema = t.s and table_name = t.n and is_generated = 'NEVER' and t.rows->0 ? column_name;
    continue when cols is null;
    execute format('insert into %I.%I (%s) select %s from jsonb_populate_recordset(null::%I.%I, $1)', t.s, t.n, cols, cols, t.s, t.n) using t.rows;
  end loop;
end $r$;
commit;
`);
