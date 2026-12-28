import type { DB, ID, Outcome, Session } from "./types";

export interface Tally {
  games: number;
  wins: number;
  losses: number;
  draws: number;
}

export interface PlayerStats extends Tally {
  playerId: ID;
  winPct: number; // 0..100
  rating: number; // 0..100 performance score used for ranking
  currentStreak: number; // consecutive wins up to the latest game
  longestStreak: number;
  lastPlayed: string | null;
  byGame: Record<ID, Tally>;
  form: Outcome[]; // last 5, newest first
}

export interface StatsFilter {
  gameId?: ID | null;
  groupId?: ID | null;
  since?: string | null; // ISO date
  until?: string | null;
}

export const sessionDate = (s: Session) => s.completed_at ?? s.started_at;

/** Completed sessions matching a filter, oldest first. */
export function completedSessions(db: DB, f: StatsFilter = {}) {
  return db.sessions
    .filter(
      (s) =>
        s.status === "completed" &&
        (!f.gameId || s.game_id === f.gameId) &&
        (!f.groupId || s.group_id === f.groupId) &&
        (!f.since || sessionDate(s) >= f.since) &&
        (!f.until || sessionDate(s) <= f.until),
    )
    .sort((a, b) => sessionDate(a).localeCompare(sessionDate(b)));
}

/**
 * Bayesian-smoothed win rate: two virtual wins and two virtual losses are
 * added, so 4 wins from 4 games (75) doesn't outrank 18 wins from 20 (83).
 * Draws count as half a win.
 */
export const ratingOf = (t: Tally) => ((t.wins + 0.5 * t.draws + 2) / (t.games + 4)) * 100;

const blank = (): Tally => ({ games: 0, wins: 0, losses: 0, draws: 0 });
const bump = (t: Tally, o: Outcome) => {
  t.games++;
  if (o === "win") t.wins++;
  else if (o === "loss") t.losses++;
  else t.draws++;
};

export function computeStats(db: DB, f: StatsFilter = {}): Map<ID, PlayerStats> {
  const sessions = completedSessions(db, f);
  const bySession = new Map<ID, typeof db.session_players>();
  for (const sp of db.session_players) {
    const list = bySession.get(sp.session_id);
    if (list) list.push(sp);
    else bySession.set(sp.session_id, [sp]);
  }
  const out = new Map<ID, PlayerStats>();
  const run = new Map<ID, number>();
  for (const s of sessions) {
    for (const sp of bySession.get(s.id) ?? []) {
      if (!sp.outcome) continue;
      let st = out.get(sp.player_id);
      if (!st) {
        st = {
          playerId: sp.player_id,
          ...blank(),
          winPct: 0,
          rating: 0,
          currentStreak: 0,
          longestStreak: 0,
          lastPlayed: null,
          byGame: {},
          form: [],
        };
        out.set(sp.player_id, st);
      }
      bump(st, sp.outcome);
      bump((st.byGame[s.game_id] ??= blank()), sp.outcome);
      const r = sp.outcome === "win" ? (run.get(sp.player_id) ?? 0) + 1 : 0;
      run.set(sp.player_id, r);
      st.longestStreak = Math.max(st.longestStreak, r);
      st.currentStreak = r;
      st.lastPlayed = sessionDate(s);
      st.form = [sp.outcome, ...st.form].slice(0, 5);
    }
  }
  for (const st of out.values()) {
    st.winPct = st.games ? (st.wins / st.games) * 100 : 0;
    st.rating = ratingOf(st);
  }
  return out;
}

export function leaderboard(db: DB, f: StatsFilter = {}, includeArchived = false) {
  const stats = computeStats(db, f);
  const alive = new Set(db.players.filter((p) => includeArchived || !p.archived_at).map((p) => p.id));
  return [...stats.values()]
    .filter((s) => alive.has(s.playerId))
    .sort((a, b) => b.rating - a.rating || b.wins - a.wins || a.losses - b.losses);
}

export interface Relation extends Tally {
  playerId: ID;
}

/**
 * Opponents (anyone not on your team) and teammates for one player,
 * with your results in those games.
 */
export function relations(db: DB, playerId: ID, f: StatsFilter = {}) {
  const sessions = new Set(completedSessions(db, f).map((s) => s.id));
  const mine = db.session_players.filter((sp) => sp.player_id === playerId && sessions.has(sp.session_id));
  const opp = new Map<ID, Relation>();
  const mates = new Map<ID, Relation>();
  for (const me of mine) {
    if (!me.outcome) continue;
    for (const other of db.session_players) {
      if (other.session_id !== me.session_id || other.player_id === playerId) continue;
      const sameTeam = me.team_id && other.team_id === me.team_id;
      const map = sameTeam ? mates : opp;
      const rel = map.get(other.player_id) ?? { playerId: other.player_id, ...blank() };
      // head-to-head: compare against that opponent, not the whole table
      let o: Outcome = me.outcome;
      if (!sameTeam && other.outcome) {
        if (me.outcome === "win" && other.outcome !== "win") o = "win";
        else if (other.outcome === "win" && me.outcome !== "win") o = "loss";
        else if (me.placement != null && other.placement != null && me.placement !== other.placement)
          o = me.placement < other.placement ? "win" : "loss";
        else o = "draw";
      }
      bump(rel, o);
      map.set(other.player_id, rel);
    }
  }
  const sort = (m: Map<ID, Relation>) => [...m.values()].sort((a, b) => b.games - a.games);
  return { opponents: sort(opp), teammates: sort(mates) };
}

export function headToHead(db: DB, a: ID, b: ID, f: StatsFilter = {}): Tally {
  return relations(db, a, f).opponents.find((r) => r.playerId === b) ?? blank();
}

export const pct = (n: number) => `${Math.round(n)}%`;
