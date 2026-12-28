import { summarizeAll } from "./hooks";
import { completedSessions, computeStats, relations, sessionDate } from "./stats";
import type { DB, ID, Session } from "./types";

/** A night runs from 6 in the morning, so games after midnight belong to the evening before. */
export function nightOf(s: Session): string {
  const d = new Date(Date.parse(sessionDate(s)) - 6 * 36e5);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export const nights = (db: DB) => [...new Set(completedSessions(db).map(nightOf))].sort().reverse();
export const years = (db: DB) => [...new Set(nights(db).map((n) => n.slice(0, 4)))];

/** Minutes a game took; null when the times can't be real (left open overnight, date edited). */
export function minutesOf(s: Session): number | null {
  if (!s.completed_at) return null;
  const m = Math.round((Date.parse(s.completed_at) - Date.parse(s.started_at)) / 6e4);
  return m > 0 && m <= 720 ? m : null;
}

export interface Recap {
  sessions: Session[];
  nights: number;
  minutes: number;
  /** everyone sharing the most wins */
  top: { playerIds: ID[]; wins: number } | null;
  ranking: { playerId: ID; wins: number; games: number }[];
  games: { gameId: ID; count: number }[];
  biggest: { session: Session; name: string; margin: number } | null;
  longest: { session: Session; minutes: number } | null;
}

/** `period` is the start of a night key: "2026" for a year, "2026-12-29" for one night. */
export function recap(all: DB, period: string): Recap {
  const sessions = completedSessions(all).filter((s) => nightOf(s).startsWith(period));
  const ids = new Set(sessions.map((s) => s.id));
  const db: DB = { ...all, sessions };
  const sums = summarizeAll(db);
  const ranking = [...computeStats(db).values()]
    .filter((s) => s.games > 0)
    .map((s) => ({ playerId: s.playerId, wins: s.wins, games: s.games }))
    .sort((a, b) => b.wins - a.wins || a.games - b.games);
  const best = ranking[0]?.wins ?? 0;
  const count = new Map<ID, number>();
  let biggest: Recap["biggest"] = null;
  let longest: Recap["longest"] = null;
  let minutes = 0;
  for (const s of sessions) {
    count.set(s.game_id, (count.get(s.game_id) ?? 0) + 1);
    const m = minutesOf(s);
    minutes += m ?? 0;
    if (m && m > (longest?.minutes ?? 0)) longest = { session: s, minutes: m };
    const sum = sums.get(s.id)!;
    if (!sum.settings || sum.winners.length !== 1 || !ids.has(s.id)) continue;
    const won = sum.totals[sum.winners[0]];
    const gaps = sum.entrants.filter((e) => e.id !== sum.winners[0]).map((e) => Math.abs(won - sum.totals[e.id]));
    const margin = gaps.length ? Math.min(...gaps) : 0;
    if (margin > (biggest?.margin ?? 0)) biggest = { session: s, name: sum.entrants.find((e) => e.id === sum.winners[0])!.name, margin };
  }
  return {
    sessions,
    nights: new Set(sessions.map(nightOf)).size,
    minutes,
    top: best ? { wins: best, playerIds: ranking.filter((r) => r.wins === best).map((r) => r.playerId) } : null,
    ranking,
    games: [...count].map(([gameId, n]) => ({ gameId, count: n })).sort((a, b) => b.count - a.count),
    biggest,
    longest,
  };
}

/** One person's year: record, longest winning streak, favourite partner and toughest opponent. */
export function personal(all: DB, period: string, playerId: ID) {
  const sessions = completedSessions(all).filter((s) => nightOf(s).startsWith(period));
  const db: DB = { ...all, sessions };
  const mine = new Map(db.session_players.filter((sp) => sp.player_id === playerId).map((sp) => [sp.session_id, sp.outcome]));
  let games = 0, wins = 0, run = 0, streak = 0;
  for (const s of sessions) {
    if (!mine.has(s.id)) continue;
    games++;
    if (mine.get(s.id) === "win") {
      wins++;
      streak = Math.max(streak, ++run);
    } else run = 0;
  }
  const r = relations(db, playerId);
  const partner = [...r.teammates].sort((a, b) => b.games - a.games)[0] ?? null;
  const rival = [...r.opponents].sort((a, b) => b.losses - a.losses || b.games - a.games)[0] ?? null;
  return { games, wins, streak, partner, rival: rival?.losses ? rival : null };
}
