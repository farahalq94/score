"use client";

import { useMemo, useState } from "react";
import { summarize, type SessionSummary } from "./scoring";
import { useStore } from "./store/store";
import type { DB, ID } from "./types";

function groupBy<T extends { session_id: ID }>(rows: T[]) {
  const m = new Map<ID, T[]>();
  for (const r of rows) {
    const l = m.get(r.session_id);
    if (l) l.push(r);
    else m.set(r.session_id, [r]);
  }
  return m;
}

/** Summaries for every session, computed once per data change. */
export function summarizeAll(db: DB): Map<ID, SessionSummary> {
  const rs = groupBy(db.round_scores);
  const rd = groupBy(db.rounds);
  const sp = groupBy(db.session_players);
  const tm = groupBy(db.teams);
  const out = new Map<ID, SessionSummary>();
  for (const s of db.sessions) {
    const sub: DB = {
      ...db,
      round_scores: rs.get(s.id) ?? [],
      rounds: rd.get(s.id) ?? [],
      session_players: sp.get(s.id) ?? [],
      teams: tm.get(s.id) ?? [],
    };
    out.set(s.id, summarize(sub, s));
  }
  return out;
}

export function useLookups() {
  const { db } = useStore();
  return useMemo(
    () => ({
      players: new Map(db.players.map((p) => [p.id, p])),
      games: new Map(db.games.map((g) => [g.id, g])),
      groups: new Map(db.groups.map((g) => [g.id, g])),
      summaries: summarizeAll(db),
    }),
    [db],
  );
}

/** Game Night Plus: which games the signed-in account may start. */
export function usePlus() {
  const { account, backend } = useStore();
  const [now] = useState(() => Date.now());
  const plus = account.plus;
  const active = !!plus.expiresAt && Date.parse(plus.expiresAt) > now;
  const locked = plus.required && !active;
  const paid = (game: { key: string } | undefined) => game?.key !== "uno";
  return {
    ...plus,
    active,
    locked,
    /** Can't be started right now. */
    isLocked: (game: { key: string } | undefined) => locked && paid(game),
    /** Part of Plus: shown on the game even before payments are switched on. */
    showTag: (game: { key: string } | undefined) => backend === "supabase" && !active && paid(game),
  };
}
