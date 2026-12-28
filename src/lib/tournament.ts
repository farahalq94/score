// Tournaments store only who entered and what happened in each match.
// The bracket, the table and the champion are always worked out from that.
import { createSession, now, uid } from "./actions";
import { roundsSettings } from "./games";
import type { DB, ID, Tournament, TournamentEntry } from "./types";

export interface Match {
  key: string;
  round: number;
  a: TournamentEntry | null;
  b: TournamentEntry | null;
  bye: boolean;
  /** The game played for this match, if it is still between these two. */
  sessionId: ID | null;
  playing: boolean;
  winner: ID | "draw" | null;
}

export function shuffled<T>(list: T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function played(t: Tournament, db: DB, key: string, a: TournamentEntry | null, b: TournamentEntry | null): Pick<Match, "sessionId" | "playing" | "winner"> {
  const r = t.data.results[key];
  const none = { sessionId: null, playing: false, winner: null };
  if (!r || !a || !b) return none;
  const session = db.sessions.find((s) => s.id === r.sessionId);
  const sps = session ? db.session_players.filter((sp) => sp.session_id === session.id) : [];
  // an earlier result may have been corrected since, putting someone else in this match
  const same = !!session && [...a.playerIds, ...b.playerIds].every((p) => sps.some((sp) => sp.player_id === p));
  const sessionId = same ? session.id : null;
  const playing = same && session.status === "in_progress";
  if (r.winner && (r.winner === "draw" || r.winner === a.id || r.winner === b.id)) return { sessionId, playing, winner: r.winner };
  if (!same || playing) return { ...none, sessionId, playing };
  const out = (e: TournamentEntry) => sps.find((sp) => sp.player_id === e.playerIds[0])?.outcome;
  return { sessionId, playing, winner: out(a) === "win" ? a.id : out(b) === "win" ? b.id : out(a) === "draw" ? "draw" : null };
}

export function matchesOf(t: Tournament, db: DB): Match[] {
  const { entries } = t.data;
  const out: Match[] = [];
  if (t.format === "league") {
    // circle method: everyone meets everyone once
    const ring: (TournamentEntry | null)[] = entries.length % 2 ? [...entries, null] : [...entries];
    const n = ring.length;
    for (let round = 0; round < n - 1; round++) {
      for (let i = 0; i < n / 2; i++) {
        const a = ring[i], b = ring[n - 1 - i];
        if (!a || !b) continue;
        const key = [a.id, b.id].sort().join("_");
        out.push({ key, round, a, b, bye: false, ...played(t, db, key, a, b) });
      }
      ring.splice(1, 0, ring.pop()!);
    }
    return out;
  }
  let size = 2;
  while (size < entries.length) size *= 2;
  const byes = size - entries.length;
  let next = 0;
  let previous: Match[] = [];
  for (let round = 0, count = size / 2; count >= 1; round++, count /= 2) {
    const current: Match[] = [];
    for (let i = 0; i < count; i++) {
      const key = `${round}-${i}`;
      const through = (m: Match) => (m.bye ? m.a : m.winner === m.a?.id ? m.a : m.winner === m.b?.id ? m.b : null);
      const bye = round === 0 && i < byes;
      const a = round === 0 ? entries[next++] : through(previous[i * 2]);
      const b = round === 0 ? (bye ? null : entries[next++]) : through(previous[i * 2 + 1]);
      current.push({ key, round, a, b, bye, ...played(t, db, key, a, b) });
    }
    out.push(...current);
    previous = current;
  }
  return out;
}

export interface TableRow {
  entry: TournamentEntry;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  rank: number;
}

/** League table: most wins first, then most draws. Equal records share a place. */
export function tableOf(t: Tournament, matches: Match[]): TableRow[] {
  const rows = t.data.entries.map((entry) => {
    const mine = matches.filter((m) => m.winner && (m.a?.id === entry.id || m.b?.id === entry.id));
    const wins = mine.filter((m) => m.winner === entry.id).length;
    const draws = mine.filter((m) => m.winner === "draw").length;
    return { entry, played: mine.length, wins, draws, losses: mine.length - wins - draws, rank: 0 };
  });
  rows.sort((x, y) => y.wins - x.wins || y.draws - x.draws || x.played - y.played);
  rows.forEach((r, i) => {
    const up = rows[i - 1];
    r.rank = up && up.wins === r.wins && up.draws === r.draws ? up.rank : i + 1;
  });
  return rows;
}

/** One champion, several when a league ends level, none while it is still going. */
export function championsOf(t: Tournament, matches: Match[]): TournamentEntry[] {
  if (t.format === "league")
    return matches.length && matches.every((m) => m.winner) ? tableOf(t, matches).filter((r) => r.rank === 1).map((r) => r.entry) : [];
  const final = matches[matches.length - 1];
  return t.data.entries.filter((e) => e.id === final?.winner);
}

export function createTournament(
  db: DB,
  input: { name: string; gameId: ID; groupId: ID | null; format: Tournament["format"]; entries: Omit<TournamentEntry, "id">[] },
): { db: DB; id: ID } {
  const t = now();
  const id = uid();
  const row: Tournament = {
    id,
    name: input.name,
    game_id: input.gameId,
    group_id: input.groupId,
    format: input.format,
    data: { entries: input.entries.map((e) => ({ ...e, id: uid().slice(0, 8) })), results: {} },
    created_at: t,
    updated_at: t,
  };
  return { db: { ...db, tournaments: [...db.tournaments, row] }, id };
}

export function setResult(db: DB, id: ID, key: string, result: { sessionId?: ID; winner?: ID | "draw" } | null): DB {
  return {
    ...db,
    tournaments: db.tournaments.map((t) => {
      if (t.id !== id) return t;
      const results = { ...t.data.results };
      if (result) results[key] = result;
      else delete results[key];
      return { ...t, data: { ...t.data, results }, updated_at: now() };
    }),
  };
}

/** Start the real game for a match, so its score lands in history and leaderboards too. */
export function startMatch(db: DB, t: Tournament, m: Match): { db: DB; id: ID } | null {
  const game = db.games.find((g) => g.id === t.game_id);
  if (!game || !m.a || !m.b) return null;
  const pairs = m.a.playerIds.length > 1;
  const chess = game.engine === "chess";
  const [white, black] = shuffled([m.a.playerIds[0], m.b.playerIds[0]]);
  const r = createSession(db, {
    gameId: game.id,
    groupId: db.groups.some((g) => g.id === t.group_id) ? t.group_id : null,
    mode: pairs ? "teams" : "individual",
    settings: chess ? game.settings : { ...roundsSettings(game.settings), teamCount: 2 },
    players: [...m.a.playerIds, ...m.b.playerIds],
    teams: pairs ? [m.a, m.b].map((e) => ({ name: e.name, playerIds: e.playerIds })) : undefined,
    chess: chess ? { white, black } : undefined,
  });
  return { db: setResult(r.db, t.id, m.key, { sessionId: r.id }), id: r.id };
}
