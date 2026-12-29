// Pure domain operations: (db, ...) => new db. The store diffs the result
// into database writes, so every action is automatically persisted.
import { BUILTIN_GAMES, DEFAULT_ROUNDS, GAME_KINDS, findGameByName, kindRules, roundsSettings } from "./games";
import { finalizeSession } from "./scoring";
import type { DB, Game, GameEvent, GameKind, GameSettings, Group, ID, Mode, Player, Session, SessionResult, ForfeitPrefs } from "./types";

export const uid = () => crypto.randomUUID();
/** Unguessable text for links and keys. */
export const randomHex = (bytes: number) => Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (b) => b.toString(16).padStart(2, "0")).join("");
export const now = () => new Date().toISOString();

const norm = (s: string | null | undefined) => (s ?? "").trim().toLowerCase();

// --------------------------------------------------------------- games ----
export function saveProfile(db: DB, input: { name?: string; avatar?: string | null; forfeits?: ForfeitPrefs }): DB {
  const t = now();
  const current = db.profiles[0] ?? { id: uid(), name: "", avatar: null, created_at: t, updated_at: t };
  return { ...db, profiles: [{ ...current, ...input, updated_at: t }] };
}

export function ensureBuiltinGames(db: DB): DB {
  // someone may have typed the game in themselves before it was built in
  const missing = BUILTIN_GAMES.filter((b) => !db.games.some((g) => g.key === b.key) && !findGameByName(db.games, b.name_en) && !findGameByName(db.games, b.name_ar));
  if (!missing.length) return db;
  const t = now();
  return {
    ...db,
    games: [
      ...db.games,
      ...missing.map((b) => ({ ...b, id: uid(), is_builtin: true, archived_at: null, created_at: t, updated_at: t })),
    ],
  };
}

export function saveGame(db: DB, input: Partial<Game> & { id?: ID }): DB {
  const t = now();
  if (input.id && db.games.some((g) => g.id === input.id)) {
    return { ...db, games: db.games.map((g) => (g.id === input.id ? { ...g, ...input, updated_at: t } : g)) };
  }
  const key = `custom_${Date.now().toString(36)}`;
  const game: Game = {
    id: uid(),
    key,
    name_en: input.name_en || input.name_ar || "Game",
    name_ar: input.name_ar || input.name_en || "لعبة",
    engine: "rounds",
    icon: input.icon || "dice",
    settings: (input.settings as GameSettings) ?? { ...DEFAULT_ROUNDS },
    is_builtin: false,
    sort: 100 + db.games.length,
    archived_at: null,
    created_at: t,
    updated_at: t,
  };
  return { ...db, games: [...db.games, game] };
}

/** Add a game by name and type. If the name already exists, that game is shown again and returned. */
export function addNamedGame(db: DB, name: string, kind: GameKind): { db: DB; id: ID } {
  const found = findGameByName(db.games, name);
  if (found) return { db: found.archived_at ? saveGame(db, { id: found.id, archived_at: null }) : db, id: found.id };
  const clean = name.trim().replace(/\s+/g, " ");
  const next = saveGame(db, { name_en: clean, name_ar: clean, icon: GAME_KINDS[kind].icon, settings: kindRules(kind) });
  return { db: next, id: next.games[next.games.length - 1].id };
}

/** Only custom games nobody has played can be deleted; others are hidden instead. */
export function deleteGame(db: DB, id: ID): DB {
  const g = db.games.find((x) => x.id === id);
  if (!g || g.is_builtin || db.sessions.some((s) => s.game_id === id)) return db;
  return {
    ...db,
    games: db.games.filter((x) => x.id !== id),
    tournaments: db.tournaments.map((t) => (t.game_id === id ? { ...t, game_id: null } : t)),
  };
}

// ------------------------------------------------------------- players ----
export function findDuplicatePlayer(db: DB, name: string, nickname: string | null, exceptId?: ID) {
  return db.players.find(
    (p) => p.id !== exceptId && norm(p.name) === norm(name) && norm(p.nickname) === norm(nickname),
  );
}

export interface PlayerInput {
  name: string;
  nickname?: string | null;
  avatar?: string | null;
  groupIds?: ID[];
}

export function savePlayer(db: DB, input: PlayerInput & { id?: ID }, isDemo = false): { db: DB; id: ID } {
  const t = now();
  const id = input.id ?? uid();
  const fields = {
    name: input.name.trim(),
    nickname: input.nickname?.trim() || null,
    avatar: input.avatar ?? null,
  };
  let players: Player[];
  if (db.players.some((p) => p.id === id)) {
    players = db.players.map((p) => (p.id === id ? { ...p, ...fields, updated_at: t } : p));
  } else {
    players = [...db.players, { id, ...fields, archived_at: null, is_demo: isDemo, created_at: t, updated_at: t }];
  }
  let next: DB = { ...db, players };
  if (input.groupIds) next = setPlayerGroups(next, id, input.groupIds);
  return { db: next, id };
}

export function setPlayerGroups(db: DB, playerId: ID, groupIds: ID[]): DB {
  const keep = db.group_members.filter((m) => m.player_id !== playerId || groupIds.includes(m.group_id));
  const have = new Set(keep.filter((m) => m.player_id === playerId).map((m) => m.group_id));
  const add = groupIds
    .filter((g) => !have.has(g))
    .map((group_id) => ({ id: uid(), group_id, player_id: playerId, is_demo: false, created_at: now() }));
  return { ...db, group_members: [...keep, ...add] };
}

export function setGroupMembers(db: DB, groupId: ID, playerIds: ID[]): DB {
  const keep = db.group_members.filter((m) => m.group_id !== groupId || playerIds.includes(m.player_id));
  const have = new Set(keep.filter((m) => m.group_id === groupId).map((m) => m.player_id));
  const add = playerIds
    .filter((p) => !have.has(p))
    .map((player_id) => ({ id: uid(), group_id: groupId, player_id, is_demo: false, created_at: now() }));
  return { ...db, group_members: [...keep, ...add] };
}

export const playerHasGames = (db: DB, playerId: ID) => db.session_players.some((sp) => sp.player_id === playerId);

export function archivePlayer(db: DB, id: ID, archived: boolean): DB {
  return {
    ...db,
    players: db.players.map((p) => (p.id === id ? { ...p, archived_at: archived ? now() : null, updated_at: now() } : p)),
  };
}

/** Hard delete — only allowed for players who never played (records are kept forever). */
export function deletePlayer(db: DB, id: ID): DB {
  if (playerHasGames(db, id)) return archivePlayer(db, id, true);
  return {
    ...db,
    players: db.players.filter((p) => p.id !== id),
    group_members: db.group_members.filter((m) => m.player_id !== id),
  };
}

// -------------------------------------------------------------- groups ----
export function saveGroup(
  db: DB,
  input: Partial<Group> & { name: string; memberIds?: ID[] },
  isDemo = false,
): { db: DB; id: ID } {
  const t = now();
  const id = input.id ?? uid();
  const fields = {
    name: input.name.trim(),
    description: input.description?.trim() || null,
    color: input.color || "brand",
    icon: input.icon || "users",
  };
  let groups: Group[];
  if (db.groups.some((g) => g.id === id)) groups = db.groups.map((g) => (g.id === id ? { ...g, ...fields, updated_at: t } : g));
  else groups = [...db.groups, { id, ...fields, archived_at: null, is_demo: isDemo, created_at: t, updated_at: t }];
  let next: DB = { ...db, groups };
  if (input.memberIds) next = setGroupMembers(next, id, input.memberIds);
  return { db: next, id };
}

/** Deleting a group keeps its games (they just lose the group label). */
export function deleteGroup(db: DB, id: ID): DB {
  return {
    ...db,
    groups: db.groups.filter((g) => g.id !== id),
    group_members: db.group_members.filter((m) => m.group_id !== id),
    sessions: db.sessions.map((s) => (s.group_id === id ? { ...s, group_id: null } : s)),
  };
}

// ------------------------------------------------------------ sessions ----
export interface NewSessionInput {
  gameId: ID;
  groupId: ID | null;
  mode: Mode;
  settings: GameSettings;
  /** individual: list of player ids. teams: team name + player ids. */
  players: ID[];
  teams?: { name: string; playerIds: ID[] }[];
  chess?: { white: ID; black: ID };
  startedAt?: string;
  /** What the loser will have to do, agreed before playing. */
  forfeit?: string;
}

export function createSession(db: DB, input: NewSessionInput): { db: DB; id: ID } {
  const t = now();
  const id = uid();
  const session: Session = {
    id,
    game_id: input.gameId,
    group_id: input.groupId,
    status: "in_progress",
    mode: input.chess ? "individual" : input.mode,
    settings: input.settings,
    result: input.forfeit ? { forfeit: input.forfeit } : {},
    notes: null,
    started_at: input.startedAt ?? t,
    completed_at: null,
    is_demo: false,
    created_at: t,
    updated_at: t,
  };
  const teams: DB["teams"] = [];
  const sps: DB["session_players"] = [];
  if (input.chess) {
    (["white", "black"] as const).forEach((side, i) =>
      sps.push({
        id: uid(),
        session_id: id,
        player_id: input.chess![side],
        team_id: null,
        side,
        position: i,
        final_score: null,
        placement: null,
        outcome: null,
        is_demo: false,
        created_at: t,
      }),
    );
  } else if (input.mode === "teams" && input.teams) {
    input.teams.forEach((tm, i) => {
      const teamId = uid();
      teams.push({
        id: teamId,
        session_id: id,
        name: tm.name,
        position: i,
        final_score: null,
        outcome: null,
        is_demo: false,
        created_at: t,
      });
      tm.playerIds.forEach((pid) =>
        sps.push({
          id: uid(),
          session_id: id,
          player_id: pid,
          team_id: teamId,
          side: null,
          position: sps.length,
          final_score: null,
          placement: null,
          outcome: null,
          is_demo: false,
          created_at: t,
        }),
      );
    });
  } else {
    input.players.forEach((pid, i) =>
      sps.push({
        id: uid(),
        session_id: id,
        player_id: pid,
        team_id: null,
        side: null,
        position: i,
        final_score: null,
        placement: null,
        outcome: null,
        is_demo: false,
        created_at: t,
      }),
    );
  }
  return {
    db: {
      ...db,
      sessions: [...db.sessions, session],
      teams: [...db.teams, ...teams],
      session_players: [...db.session_players, ...sps],
    },
    id,
  };
}

/** Same players, teams and rules — a new game. Chess swaps colours. */
export function rematch(db: DB, sessionId: ID): { db: DB; id: ID } | null {
  const s = db.sessions.find((x) => x.id === sessionId);
  if (!s) return null;
  const sps = db.session_players.filter((sp) => sp.session_id === sessionId).sort((a, b) => a.position - b.position);
  const game = db.games.find((g) => g.id === s.game_id);
  if (game?.engine === "chess") {
    const white = sps.find((sp) => sp.side === "black")?.player_id;
    const black = sps.find((sp) => sp.side === "white")?.player_id;
    if (!white || !black) return null;
    return createSession(db, { gameId: s.game_id, groupId: s.group_id, mode: "individual", settings: s.settings, players: [white, black], chess: { white, black } });
  }
  const teams =
    s.mode === "teams"
      ? db.teams
          .filter((t) => t.session_id === sessionId)
          .sort((a, b) => a.position - b.position)
          .map((t) => ({ name: t.name, playerIds: sps.filter((sp) => sp.team_id === t.id).map((sp) => sp.player_id) }))
      : undefined;
  return createSession(db, {
    gameId: s.game_id,
    groupId: s.group_id,
    mode: s.mode,
    settings: s.settings,
    players: sps.map((sp) => sp.player_id),
    teams,
  });
}

export function updateSession(db: DB, id: ID, patch: Partial<Session>): DB {
  const next = {
    ...db,
    sessions: db.sessions.map((s) => (s.id === id ? { ...s, ...patch, updated_at: now() } : s)),
  };
  return finalizeSession(next, id);
}

/** Add a round: points keyed by entrant id (team id or player id). */
export function addRound(db: DB, sessionId: ID, mode: Mode, points: Record<ID, number>): DB {
  const t = now();
  const number = db.rounds.filter((r) => r.session_id === sessionId).reduce((m, r) => Math.max(m, r.number), 0) + 1;
  const roundId = uid();
  const scores = Object.entries(points).map(([eid, p]) => ({
    id: uid(),
    session_id: sessionId,
    round_id: roundId,
    team_id: mode === "teams" ? eid : null,
    player_id: mode === "teams" ? null : eid,
    points: p,
    is_demo: false,
    created_at: t,
  }));
  const next = {
    ...db,
    rounds: [...db.rounds, { id: roundId, session_id: sessionId, number, is_demo: false, created_at: t }],
    round_scores: [...db.round_scores, ...scores],
  };
  return touch(finalizeSession(next, sessionId), sessionId);
}

/** Correct an existing round's scores. */
export function editRound(db: DB, sessionId: ID, roundId: ID, mode: Mode, points: Record<ID, number>): DB {
  const t = now();
  const others = db.round_scores.filter((s) => s.round_id !== roundId);
  const old = db.round_scores.filter((s) => s.round_id === roundId);
  const scores = Object.entries(points).map(([eid, p]) => {
    const prev = old.find((s) => (s.team_id ?? s.player_id) === eid);
    if (prev) return prev.points === p ? prev : { ...prev, points: p };
    return {
      id: uid(),
      session_id: sessionId,
      round_id: roundId,
      team_id: mode === "teams" ? eid : null,
      player_id: mode === "teams" ? null : eid,
      points: p,
      is_demo: false,
      created_at: t,
    };
  });
  return touch(finalizeSession({ ...db, round_scores: [...others, ...scores] }, sessionId), sessionId);
}

/** Delete a round (used for undo) and renumber the rest. */
export function deleteRound(db: DB, sessionId: ID, roundId: ID): DB {
  const rounds = db.rounds.filter((r) => r.id !== roundId);
  const mine = rounds.filter((r) => r.session_id === sessionId).sort((a, b) => a.number - b.number);
  const renum = new Map(mine.map((r, i) => [r.id, i + 1]));
  const next: DB = {
    ...db,
    rounds: rounds.map((r) => (renum.has(r.id) && renum.get(r.id) !== r.number ? { ...r, number: renum.get(r.id)! } : r)),
    round_scores: db.round_scores.filter((s) => s.round_id !== roundId),
  };
  return touch(finalizeSession(next, sessionId), sessionId);
}

export function undoLastRound(db: DB, sessionId: ID): DB {
  const last = db.rounds
    .filter((r) => r.session_id === sessionId)
    .sort((a, b) => b.number - a.number)[0];
  return last ? deleteRound(db, sessionId, last.id) : db;
}

export function completeSession(db: DB, id: ID, result?: SessionResult): DB {
  const s = db.sessions.find((x) => x.id === id);
  return updateSession(db, id, {
    status: "completed",
    completed_at: s?.completed_at ?? now(),
    result: result ?? s?.result ?? {},
  });
}

export function reopenSession(db: DB, id: ID): DB {
  return updateSession(db, id, { status: "in_progress" });
}

export function renameTeam(db: DB, teamId: ID, name: string): DB {
  return { ...db, teams: db.teams.map((t) => (t.id === teamId ? { ...t, name } : t)) };
}

export function deleteSession(db: DB, id: ID): DB {
  return {
    ...db,
    sessions: db.sessions.filter((s) => s.id !== id),
    teams: db.teams.filter((t) => t.session_id !== id),
    session_players: db.session_players.filter((sp) => sp.session_id !== id),
    rounds: db.rounds.filter((r) => r.session_id !== id),
    round_scores: db.round_scores.filter((s) => s.session_id !== id),
  };
}

function touch(db: DB, id: ID): DB {
  return { ...db, sessions: db.sessions.map((s) => (s.id === id ? { ...s, updated_at: now() } : s)) };
}

// ----------------------------------------------------------- demo data ----
export const hasDemo = (db: DB) =>
  db.players.some((p) => p.is_demo) || db.sessions.some((s) => s.is_demo) || db.groups.some((g) => g.is_demo);

/**
 * Remove everything marked as demo. Demo players who were later used in
 * your own (real) games are archived instead, so no real record is lost.
 */
export function removeDemo(db: DB): DB {
  const demoSessions = new Set(db.sessions.filter((s) => s.is_demo).map((s) => s.id));
  let next: DB = {
    ...db,
    sessions: db.sessions.filter((s) => !demoSessions.has(s.id)),
    teams: db.teams.filter((t) => !demoSessions.has(t.session_id)),
    session_players: db.session_players.filter((sp) => !demoSessions.has(sp.session_id)),
    rounds: db.rounds.filter((r) => !demoSessions.has(r.session_id)),
    round_scores: db.round_scores.filter((s) => !demoSessions.has(s.session_id)),
  };
  const usedInReal = new Set(next.session_players.map((sp) => sp.player_id));
  const demoGroups = new Set(next.groups.filter((g) => g.is_demo).map((g) => g.id));
  next = {
    ...next,
    players: next.players
      .filter((p) => !p.is_demo || usedInReal.has(p.id))
      .map((p) => (p.is_demo && !p.archived_at ? { ...p, archived_at: now() } : p)),
    groups: next.groups.filter((g) => !g.is_demo),
    sessions: next.sessions.map((s) => (s.group_id && demoGroups.has(s.group_id) ? { ...s, group_id: null } : s)),
  };
  const alivePlayers = new Set(next.players.map((p) => p.id));
  next.group_members = next.group_members.filter((m) => !demoGroups.has(m.group_id) && alivePlayers.has(m.player_id));
  return next;
}

// ------------------------------------------------------------ game night invites
export function saveEvent(db: DB, id: ID, fields: Pick<GameEvent, "title" | "starts_at" | "place" | "note">): DB {
  if (db.events.some((e) => e.id === id)) return { ...db, events: db.events.map((e) => (e.id === id ? { ...e, ...fields } : e)) };
  return { ...db, events: [...db.events, { id, code: randomHex(12), ...fields, created_at: now(), updated_at: now() }] };
}
/** The database removes the replies along with the invite. */
export const deleteEvent = (db: DB, id: ID): DB => ({
  ...db,
  events: db.events.filter((e) => e.id !== id),
  event_replies: db.event_replies.filter((r) => r.event_id !== id),
});
export const removeReply = (db: DB, id: ID): DB => ({ ...db, event_replies: db.event_replies.filter((r) => r.id !== id) });

export { roundsSettings };
