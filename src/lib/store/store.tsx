"use client";

import type { Session as AuthSession } from "@supabase/supabase-js";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { ensureBuiltinGames } from "../actions";
import { buildDemo } from "../demo";
import { emptyDB, TABLE_ORDER, type DB, type Op } from "../types";
import { localAdapter, supabase, supabaseAdapter, supabaseConfigured, type Adapter } from "./adapters";
import { PREF_LANG } from "./prefs";

interface StoreValue {
  db: DB;
  ready: boolean;
  backend: "local" | "supabase";
  authed: boolean;
  email: string | null;
  saving: boolean;
  /** Apply a pure change; it is diffed and persisted automatically. */
  commit: (fn: (db: DB) => DB) => void;
  reload: () => Promise<void>;
  signOut: () => Promise<void>;
  toast: (msg: string, kind?: "ok" | "error") => void;
  toasts: { id: number; msg: string; kind: "ok" | "error" }[];
}

const Ctx = createContext<StoreValue | null>(null);

/** Turn two snapshots into row-level writes (deletes child→parent, upserts parent→child). */
export function diff(prev: DB, next: DB): Op[] {
  const deletes: Op[] = [];
  const upserts: Op[] = [];
  for (const table of TABLE_ORDER) {
    const a = prev[table] as { id: string }[];
    const b = next[table] as { id: string }[];
    if (a === b) continue;
    const old = new Map(a.map((r) => [r.id, r]));
    const rows = b.filter((r) => old.get(r.id) !== r);
    const ids = new Set(b.map((r) => r.id));
    const gone = a.filter((r) => !ids.has(r.id)).map((r) => r.id);
    if (rows.length) upserts.push({ type: "upsert", table, rows: rows as unknown as Record<string, unknown>[] });
    if (gone.length) deletes.unshift({ type: "delete", table, ids: gone });
  }
  return [...deletes, ...upserts];
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const adapter: Adapter = supabaseConfigured ? supabaseAdapter : localAdapter;
  const [db, setDb] = useState<DB>(emptyDB);
  const dbRef = useRef<DB>(db);
  const [ready, setReady] = useState(false);
  const [auth, setAuth] = useState<AuthSession | null>(null);
  const [authChecked, setAuthChecked] = useState(!supabaseConfigured);
  const [pending, setPending] = useState(0);
  const [toasts, setToasts] = useState<StoreValue["toasts"]>([]);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const lastWrite = useRef(0);

  const toast = useCallback((msg: string, kind: "ok" | "error" = "ok") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, msg, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);

  const persist = useCallback(
    (prev: DB, next: DB) => {
      const ops = diff(prev, next);
      if (!ops.length) return;
      setPending((n) => n + 1);
      lastWrite.current = Date.now();
      queue.current = queue.current
        .then(() => adapter.apply(ops, next))
        .catch(async (e) => {
          console.error(e);
          toast(localStorage.getItem(PREF_LANG) === "ar" ? "ما قدرنا نحفظ — تأكد من الاتصال." : "Couldn't save — please check your connection.", "error");
          try {
            const fresh = await adapter.load();
            dbRef.current = fresh;
            setDb(fresh);
          } catch {}
        })
        .finally(() => {
          lastWrite.current = Date.now();
          setPending((n) => n - 1);
        });
    },
    [adapter, toast],
  );

  const commit = useCallback(
    (fn: (db: DB) => DB) => {
      const prev = dbRef.current;
      const next = fn(prev);
      if (next === prev) return;
      dbRef.current = next;
      setDb(next);
      persist(prev, next);
    },
    [persist],
  );

  const load = useCallback(async () => {
    let loaded = await adapter.load();
    const firstRun = loaded.games.length === 0 && loaded.players.length === 0;
    const base = loaded;
    const seedLang = localStorage.getItem(PREF_LANG) === "ar" ? "ar" : "en";
    loaded = firstRun ? buildDemo(loaded, seedLang) : ensureBuiltinGames(loaded);
    dbRef.current = loaded;
    setDb(loaded);
    if (loaded !== base) persist(base, loaded);
  }, [adapter, persist]);

  // auth (Supabase only)
  useEffect(() => {
    if (!supabaseConfigured) return;
    supabase()
      .auth.getSession()
      .then(({ data }) => {
        setAuth(data.session);
        setAuthChecked(true);
      });
    const { data } = supabase().auth.onAuthStateChange((_e, s) => setAuth(s));
    return () => data.subscription.unsubscribe();
  }, []);

  const userId = auth?.user.id ?? null;
  const authed = !supabaseConfigured || !!userId;

  useEffect(() => {
    if (!authChecked || !authed) return;
    let alive = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- show the loader while (re)loading data
    setReady(false);
    load()
      .catch((e) => {
        console.error(e);
        toast(String(e?.message ?? e), "error");
      })
      .finally(() => alive && setReady(true));
    return () => {
      alive = false;
    };
  }, [authChecked, authed, userId, load, toast]);

  // realtime refresh when another device changes something
  useEffect(() => {
    if (!supabaseConfigured || !userId) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ch = supabase()
      .channel("db-changes")
      .on("postgres_changes", { event: "*", schema: "public" }, () => {
        clearTimeout(timer);
        timer = setTimeout(async () => {
          if (Date.now() - lastWrite.current < 2500) return; // our own write echoing back
          try {
            const fresh = await adapter.load();
            dbRef.current = fresh;
            setDb(fresh);
          } catch {}
        }, 900);
      })
      .subscribe();
    return () => {
      clearTimeout(timer);
      supabase().removeChannel(ch);
    };
  }, [userId, adapter]);

  const value = useMemo<StoreValue>(
    () => ({
      db,
      ready,
      backend: adapter.kind,
      authed,
      email: auth?.user.email ?? null,
      saving: pending > 0,
      commit,
      reload: load,
      signOut: async () => {
        if (supabaseConfigured) await supabase().auth.signOut();
        dbRef.current = emptyDB();
        setDb(emptyDB());
      },
      toast,
      toasts,
    }),
    [db, ready, adapter.kind, authed, auth, pending, commit, load, toast, toasts],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useStore outside StoreProvider");
  return v;
}

export { supabaseConfigured };
