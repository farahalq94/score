import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { emptyDB, TABLE_ORDER, type DB, type Op } from "../types";

/** A place the database lives. The store diffs every change into ops. */
export interface Adapter {
  kind: "local" | "supabase";
  load(): Promise<DB>;
  apply(ops: Op[], next: DB): Promise<void>;
}

// ---------------------------------------------------------------------------
// Local adapter — this browser only. Used when Supabase isn't configured, so
// the app works (and can be tried) immediately.
// ---------------------------------------------------------------------------
const LOCAL_KEY = "diwaniya-scores:db:v1";

export const localAdapter: Adapter = {
  kind: "local",
  async load() {
    try {
      const raw = localStorage.getItem(LOCAL_KEY);
      return raw ? { ...emptyDB(), ...JSON.parse(raw) } : emptyDB();
    } catch {
      return emptyDB();
    }
  },
  async apply(_ops, next) {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(next));
  },
};

// ---------------------------------------------------------------------------
// Supabase adapter — Postgres with row level security, shared across devices.
// ---------------------------------------------------------------------------
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const supabaseConfigured = Boolean(url && key);

let client: SupabaseClient | null = null;
export function supabase(): SupabaseClient {
  if (!client) client = createClient(url!, key!, { auth: { persistSession: true, autoRefreshToken: true } });
  return client;
}

const PAGE = 1000;

export const supabaseAdapter: Adapter = {
  kind: "supabase",
  async load() {
    const db = emptyDB();
    await Promise.all(
      TABLE_ORDER.map(async (table) => {
        const rows: unknown[] = [];
        for (let from = 0; ; from += PAGE) {
          const { data, error } = await supabase()
            .from(table)
            .select("*")
            .order("created_at", { ascending: true })
            .order("id", { ascending: true })
            .range(from, from + PAGE - 1);
          if (error) throw error;
          rows.push(...(data ?? []));
          if (!data || data.length < PAGE) break;
        }
        (db[table] as unknown[]) = rows.map(normalize);
      }),
    );
    return db;
  },
  async apply(ops) {
    for (const op of ops) {
      if (op.type === "upsert") {
        for (let i = 0; i < op.rows.length; i += 500) {
          const { error } = await supabase().from(op.table).upsert(op.rows.slice(i, i + 500).map(strip));
          if (error) throw error;
        }
      } else {
        for (let i = 0; i < op.ids.length; i += 200) {
          const { error } = await supabase().from(op.table).delete().in("id", op.ids.slice(i, i + 200));
          if (error) throw error;
        }
      }
    }
  },
};

/** Postgres numeric can arrive as a string; make score fields numbers. */
function normalize(row: unknown) {
  const r = { ...(row as Record<string, unknown>) };
  for (const k of ["points", "final_score"]) if (typeof r[k] === "string") r[k] = Number(r[k]);
  delete r.owner_id;
  return r;
}
/** owner_id is filled by the database default (auth.uid()). */
function strip(row: Record<string, unknown>) {
  const r = { ...row };
  delete r.owner_id;
  return r;
}
