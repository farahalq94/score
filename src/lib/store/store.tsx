"use client";

import type { Session as AuthSession } from "@supabase/supabase-js";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { ensureBuiltinGames } from "../actions";
import { emptyDB, TABLE_ORDER, type DB, type Op } from "../types";
import { loadAccount, noAccount, recoverPayments, type Account } from "./account";
import { localAdapter, supabase, supabaseAdapter, supabaseConfigured, type Adapter } from "./adapters";
import { PREF_LANG } from "./prefs";

interface StoreValue {
  db: DB;
  ready: boolean;
  /** The data couldn't be loaded (e.g. no connection), so nothing can be shown or edited yet. */
  loadFailed: boolean;
  retry: () => void;
  backend: "local" | "supabase";
  authed: boolean;
  email: string | null;
  userId: string | null;
  account: Account;
  /** Opened from a password-reset email: ask for a new password before anything else. */
  recovering: boolean;
  finishRecovery: () => void;
  /** An email link was opened after it expired or was already used. */
  linkExpired: boolean;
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
  const [account, setAccount] = useState<Account>(noAccount);
  const [ready, setReady] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [auth, setAuth] = useState<AuthSession | null>(null);
  const [recovering, setRecovering] = useState(false);
  const [linkExpired, setLinkExpired] = useState(false);
  const [authChecked, setAuthChecked] = useState(!supabaseConfigured);
  const [pending, setPending] = useState(0);
  const [toasts, setToasts] = useState<StoreValue["toasts"]>([]);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const lastWrite = useRef(0);
  const writing = useRef(0);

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
      writing.current += 1;
      lastWrite.current = Date.now();
      queue.current = queue.current
        .then(() => adapter.apply(ops, next))
        .catch(async (e) => {
          console.error(e);
          const ar = localStorage.getItem(PREF_LANG) === "ar";
          const why = String((e as { message?: string })?.message);
          toast(
            why.includes("SCORE_PLUS_REQUIRED")
              ? ar ? "هذي اللعبة تحتاج قيم نايت بلس." : "This game needs Game Night Plus."
              : why.includes("LIMIT_REACHED")
              ? ar ? "وصلت الحد الأقصى. احذف شي قديم وحاول مرة ثانية." : "You've reached the limit. Delete something old and try again."
              : ar ? "ما قدرنا نحفظ — تأكد من الاتصال." : "Couldn't save — please check your connection.",
            "error",
          );
          try {
            const fresh = await adapter.load();
            dbRef.current = fresh;
            setDb(fresh);
          } catch {}
        })
        .finally(() => {
          lastWrite.current = Date.now();
          writing.current -= 1;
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
    const [base, acc] = await Promise.all([adapter.load(), adapter.kind === "supabase" ? loadAccount() : noAccount]);
    setAccount(acc);
    const loaded = ensureBuiltinGames(base);
    dbRef.current = loaded;
    setDb(loaded);
    if (loaded !== base) persist(base, loaded);
  }, [adapter, persist]);

  // auth (Supabase only)
  useEffect(() => {
    if (!supabaseConfigured) return;
    if (new URLSearchParams(window.location.hash.slice(1)).has("error_code")) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- the address is only readable in the browser
      setLinkExpired(true);
      window.history.replaceState(null, "", window.location.pathname);
    }
    supabase()
      .auth.getSession()
      .then(({ data }) => {
        setAuth(data.session);
        setAuthChecked(true);
      });
    const { data } = supabase().auth.onAuthStateChange((event, s) => {
      if (event === "PASSWORD_RECOVERY") setRecovering(true);
      if (event === "SIGNED_OUT") setRecovering(false);
      setAuth(s);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const userId = auth?.user.id ?? null;
  const authed = !supabaseConfigured || !!userId;

  useEffect(() => {
    if (!authChecked || !authed) return;
    let alive = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- show the loader while (re)loading data
    setReady(false);
    setLoadFailed(false);
    load()
      .catch((e) => {
        console.error(e);
        if (alive) setLoadFailed(true);
      })
      .finally(() => alive && setReady(true));
    return () => {
      alive = false;
    };
  }, [authChecked, authed, userId, load, attempt]);

  // try again by itself once the connection is back
  useEffect(() => {
    if (!loadFailed) return;
    const again = () => setAttempt((n) => n + 1);
    window.addEventListener("online", again);
    return () => window.removeEventListener("online", again);
  }, [loadFailed]);

  // realtime refresh when another device changes something
  useEffect(() => {
    if (!supabaseConfigured || !userId) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let alive = true;
    // Never replace the screen while our own changes are still being saved, but
    // don't drop the news either: wait, then refresh.
    const refresh = async () => {
      const busy = () => writing.current > 0 || Date.now() - lastWrite.current < 1500;
      if (busy()) return schedule();
      const before = dbRef.current;
      try {
        const [fresh, acc] = await Promise.all([adapter.load(), loadAccount()]);
        if (!alive) return;
        setAccount(acc);
        if (busy() || dbRef.current !== before) return schedule(); // edited while loading
        dbRef.current = fresh;
        setDb(fresh);
      } catch {}
    };
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(refresh, 900);
    };
    const ch = supabase()
      .channel("db-changes")
      .on("postgres_changes", { event: "*", schema: "public" }, schedule)
      .subscribe();
    // phones pause the connection in the background, so catch up on return
    const onVisible = () => document.visibilityState === "visible" && schedule();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
      supabase().removeChannel(ch);
    };
  }, [userId, adapter]);

  // someone who paid but never came back to the app still gets their pass
  useEffect(() => {
    if (!supabaseConfigured || !userId || !ready || loadFailed) return;
    let alive = true;
    let last = 0;
    const check = async () => {
      if (document.visibilityState !== "visible" || Date.now() - last < 15_000) return;
      if (new URLSearchParams(window.location.search).has("tap_id")) return; // the Plus page is already on it
      last = Date.now();
      try {
        if (!(await recoverPayments())) return;
        const acc = await loadAccount();
        if (!alive) return;
        setAccount(acc);
        toast(localStorage.getItem(PREF_LANG) === "ar" ? "وصل الدفع. كل الألعاب مفتوحة لك!" : "Payment received. All games are open!");
      } catch (e) {
        console.warn(e); // tried again next time
      }
    };
    check();
    document.addEventListener("visibilitychange", check);
    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", check);
    };
  }, [userId, ready, loadFailed, toast]);

  const value = useMemo<StoreValue>(
    () => ({
      db,
      ready,
      loadFailed,
      retry: () => setAttempt((n) => n + 1),
      backend: adapter.kind,
      authed,
      email: auth?.user.email ?? null,
      userId,
      account,
      recovering,
      finishRecovery: () => setRecovering(false),
      linkExpired,
      saving: pending > 0,
      commit,
      reload: load,
      signOut: async () => {
        if (supabaseConfigured) await supabase().auth.signOut();
        dbRef.current = emptyDB();
        setDb(emptyDB());
        setAccount(noAccount);
      },
      toast,
      toasts,
    }),
    [db, ready, loadFailed, adapter.kind, authed, auth, userId, account, recovering, linkExpired, pending, commit, load, toast, toasts],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useStore outside StoreProvider");
  return v;
}

export { supabaseConfigured };
