import { roundsSettings } from "./games";
import type { DB, ID, Outcome, Round, RoundsSettings, Session } from "./types";

/** Something that scores: a team (team mode) or a single player. */
export interface Entrant {
  id: ID; // team id or player id
  kind: "team" | "player";
  name: string;
  playerIds: ID[];
  position: number;
}

export function playerLabel(db: DB, playerId: ID) {
  const p = db.players.find((x) => x.id === playerId);
  return p ? p.nickname || p.name : "?";
}

export function entrantsFor(db: DB, session: Session): Entrant[] {
  const sps = db.session_players
    .filter((sp) => sp.session_id === session.id)
    .sort((a, b) => a.position - b.position);
  if (session.mode === "teams") {
    return db.teams
      .filter((t) => t.session_id === session.id)
      .sort((a, b) => a.position - b.position)
      .map((t) => ({
        id: t.id,
        kind: "team" as const,
        name: t.name,
        playerIds: sps.filter((sp) => sp.team_id === t.id).map((sp) => sp.player_id),
        position: t.position,
      }));
  }
  return sps.map((sp) => ({
    id: sp.player_id,
    kind: "player" as const,
    name: playerLabel(db, sp.player_id),
    playerIds: [sp.player_id],
    position: sp.position,
  }));
}

export function sessionRounds(db: DB, sessionId: ID): Round[] {
  return db.rounds.filter((r) => r.session_id === sessionId).sort((a, b) => a.number - b.number);
}

/** points[roundId][entrantId] */
export function scoreMatrix(db: DB, sessionId: ID) {
  const m: Record<ID, Record<ID, number>> = {};
  for (const s of db.round_scores) {
    if (s.session_id !== sessionId) continue;
    const key = (s.team_id ?? s.player_id) as ID;
    (m[s.round_id] ??= {})[key] = (m[s.round_id]?.[key] ?? 0) + Number(s.points);
  }
  return m;
}

export interface RoundRow {
  round: Round;
  points: Record<ID, number>;
  running: Record<ID, number>;
}

export function roundRows(db: DB, session: Session, entrants: Entrant[]): RoundRow[] {
  const m = scoreMatrix(db, session.id);
  const running: Record<ID, number> = Object.fromEntries(entrants.map((e) => [e.id, 0]));
  return sessionRounds(db, session.id).map((round) => {
    const points: Record<ID, number> = {};
    for (const e of entrants) {
      points[e.id] = m[round.id]?.[e.id] ?? 0;
      running[e.id] += points[e.id];
    }
    return { round, points, running: { ...running } };
  });
}

export function totalsFor(db: DB, session: Session, entrants: Entrant[]): Record<ID, number> {
  const m = scoreMatrix(db, session.id);
  const t: Record<ID, number> = Object.fromEntries(entrants.map((e) => [e.id, 0]));
  for (const r of Object.values(m)) for (const e of entrants) t[e.id] += r[e.id] ?? 0;
  return t;
}

const better = (s: RoundsSettings) => (a: number, b: number) => (s.direction === "high" ? b - a : a - b);

/** Competition ranking (1,1,3): ties share a place. */
export function placements(settings: RoundsSettings, totals: Record<ID, number>): Record<ID, number> {
  const ids = Object.keys(totals).sort((a, b) => better(settings)(totals[a], totals[b]));
  const out: Record<ID, number> = {};
  ids.forEach((id, i) => {
    out[id] = i > 0 && totals[id] === totals[ids[i - 1]] ? out[ids[i - 1]] : i + 1;
  });
  return out;
}

/** Has the configured end condition been reached? */
export function endReached(settings: RoundsSettings, totals: Record<ID, number>, roundCount: number) {
  const vals = Object.values(totals);
  if (!vals.length || roundCount === 0) return false;
  if (settings.end === "target" && settings.target != null) return vals.some((v) => v >= settings.target!);
  if (settings.end === "rounds" && settings.rounds != null) return roundCount >= settings.rounds;
  return false;
}

/** Best entrant ids by score (several when tied). */
export function leaders(settings: RoundsSettings, totals: Record<ID, number>): ID[] {
  const p = placements(settings, totals);
  return Object.keys(p).filter((id) => p[id] === 1);
}

export function outcomeOf(id: ID, winners: ID[], allIds: ID[]): Outcome {
  if (!winners.includes(id) || !allIds.includes(id)) return "loss";
  // a shared first place counts as a draw for everyone sharing it
  return winners.length === 1 ? "win" : "draw";
}

export interface SessionSummary {
  entrants: Entrant[];
  totals: Record<ID, number>;
  placements: Record<ID, number>;
  winners: ID[]; // entrant ids
  roundCount: number;
  settings: RoundsSettings | null;
}

/** Everything needed to show a session's standing. Chess has no totals. */
export function summarize(db: DB, session: Session): SessionSummary {
  const entrants = entrantsFor(db, session);
  const game = db.games.find((g) => g.id === session.game_id);
  if (game?.engine === "chess") {
    const r = session.result.chess;
    const sps = db.session_players.filter((sp) => sp.session_id === session.id);
    const white = sps.find((sp) => sp.side === "white")?.player_id;
    const black = sps.find((sp) => sp.side === "black")?.player_id;
    const winners =
      r === "white" && white ? [white] : r === "black" && black ? [black] : r === "draw" ? entrants.map((e) => e.id) : [];
    const totals = Object.fromEntries(
      entrants.map((e) => [e.id, r === "draw" ? 0.5 : winners.includes(e.id) ? 1 : 0]),
    );
    const pl = Object.fromEntries(entrants.map((e) => [e.id, winners.includes(e.id) ? 1 : 2]));
    return { entrants, totals, placements: pl, winners, roundCount: 0, settings: null };
  }
  const settings = roundsSettings(session.settings);
  const totals = totalsFor(db, session, entrants);
  const pl = placements(settings, totals);
  const manual = session.result.manualWinners?.filter((id) => entrants.some((e) => e.id === id));
  const winners = manual && manual.length ? manual : leaders(settings, totals);
  return {
    entrants,
    totals,
    placements: pl,
    winners,
    roundCount: sessionRounds(db, session.id).length,
    settings,
  };
}

/**
 * Recompute stored results (final_score, placement, outcome) for a session.
 * Called inside every commit that touches a session, so statistics are
 * always derived from the latest corrected scores.
 */
export function finalizeSession(db: DB, sessionId: ID): DB {
  const session = db.sessions.find((s) => s.id === sessionId);
  if (!session) return db;
  const done = session.status === "completed";
  const sum = summarize(db, session);
  const allIds = sum.entrants.map((e) => e.id);
  const winnersSet = sum.winners;

  const teamOutcome: Record<ID, Outcome | null> = {};
  if (session.mode === "teams")
    for (const e of sum.entrants) teamOutcome[e.id] = done ? outcomeOf(e.id, winnersSet, allIds) : null;

  const teams = db.teams.map((t) => {
    if (t.session_id !== sessionId) return t;
    const fs = sum.totals[t.id] ?? 0;
    const oc = teamOutcome[t.id] ?? null;
    return t.final_score === fs && t.outcome === oc ? t : { ...t, final_score: fs, outcome: oc };
  });

  const session_players = db.session_players.map((sp) => {
    if (sp.session_id !== sessionId) return sp;
    const eid = session.mode === "teams" ? sp.team_id : sp.player_id;
    const fs = eid ? (sum.totals[eid] ?? 0) : 0;
    const pl = done && eid ? (sum.placements[eid] ?? null) : null;
    let oc: Outcome | null = null;
    if (done && eid) oc = session.mode === "teams" ? teamOutcome[eid] : outcomeOf(eid, winnersSet, allIds);
    // For winner overrides placement follows the outcome.
    const placement = oc === "win" ? 1 : pl;
    return sp.final_score === fs && sp.placement === placement && sp.outcome === oc
      ? sp
      : { ...sp, final_score: fs, placement, outcome: oc };
  });

  return { ...db, teams, session_players };
}

/** Whoever came last in a finished game; everyone who didn't win when places aren't clear. Nobody after a draw. */
export function losersOf(session: Session, sum: SessionSummary): Entrant[] {
  if (session.status !== "completed" || sum.winners.length !== 1 || session.result.chess === "draw") return [];
  const lost = sum.entrants.filter((e) => !sum.winners.includes(e.id));
  const worst = Math.max(...lost.map((e) => sum.placements[e.id] ?? 0));
  return lost.filter((e) => (sum.placements[e.id] ?? 0) === worst);
}
