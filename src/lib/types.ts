// Row types mirror supabase/migrations one-to-one.

export type ID = string;
export type Outcome = "win" | "loss" | "draw";
export type Mode = "individual" | "teams";
export type Engine = "rounds" | "chess";

/** The account owner's own name and photo (one row per account). */
export interface ForfeitPrefs {
  /** the account's own forfeits, newest first */
  mine: string[];
  /** ids switched off */
  off: string[];
}
export interface Profile {
  id: ID;
  name: string;
  username?: string | null;
  avatar: string | null;
  forfeits?: ForfeitPrefs | null;
  created_at: string;
  updated_at: string;
}

export interface Player {
  id: ID;
  /** The account this player signed up with; its profile sets the name and photo. */
  account_id?: ID | null;
  name: string;
  nickname: string | null;
  avatar: string | null;
  archived_at: string | null;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface Group {
  id: ID;
  name: string;
  description: string | null;
  color: string;
  icon: string;
  archived_at: string | null;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface GroupMember {
  id: ID;
  group_id: ID;
  player_id: ID;
  is_demo: boolean;
  created_at: string;
}

export type GameKind = "trivia" | "cards" | "board" | "party" | "sports" | "video" | "other";

/** Rules for any round-based game (dominoes, card games, custom games). */
export interface RoundsSettings {
  modes: Mode[]; // modes this game allows
  defaultMode: Mode;
  minPlayers: number;
  maxPlayers: number;
  teamCount: number; // default number of teams in team mode
  direction: "high" | "low"; // high = most points is best; low = fewest points is best
  end: "target" | "rounds" | "manual";
  target: number | null; // used when end = target
  rounds: number | null; // used when end = rounds
  allowNegative: boolean;
  quickScores: number[]; // one-tap score buttons
  rulesNote: string; // free-text house rules
  kind?: GameKind; // type of game (icon, colour, filter); missing on rows saved before it existed
}

export interface ChessSettings {
  timeControl: string; // e.g. "10+0" (informational)
}

export type GameSettings = RoundsSettings | ChessSettings;

export interface Game {
  id: ID;
  key: string;
  name_en: string;
  name_ar: string;
  engine: Engine;
  icon: string;
  settings: GameSettings;
  is_builtin: boolean;
  sort: number;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface SessionResult {
  chess?: "white" | "black" | "draw";
  /** Manual override of the computed winner (team ids or player ids). */
  manualWinners?: ID[];
  /** What the loser has to do: agreed before the game, or chosen after it. */
  forfeit?: string;
}

export interface TournamentEntry {
  id: string;
  name: string;
  playerIds: ID[]; // one player, or two for a pair
}
export interface Tournament {
  id: ID;
  name: string;
  game_id: ID | null;
  group_id: ID | null;
  format: "knockout" | "league";
  data: {
    entries: TournamentEntry[]; // in draw order
    results: Record<string, { sessionId?: ID; winner?: ID | "draw" }>;
  };
  created_at: string;
  updated_at: string;
}

export interface Session {
  id: ID;
  game_id: ID;
  group_id: ID | null;
  status: "in_progress" | "completed";
  mode: Mode;
  settings: GameSettings;
  result: SessionResult;
  notes: string | null;
  started_at: string;
  completed_at: string | null;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface Team {
  id: ID;
  session_id: ID;
  name: string;
  position: number;
  final_score: number | null;
  outcome: Outcome | null;
  is_demo: boolean;
  created_at: string;
}

export interface SessionPlayer {
  id: ID;
  session_id: ID;
  player_id: ID;
  team_id: ID | null;
  side: "white" | "black" | null;
  position: number;
  final_score: number | null;
  placement: number | null;
  outcome: Outcome | null;
  is_demo: boolean;
  created_at: string;
}

export interface Round {
  id: ID;
  session_id: ID;
  number: number;
  is_demo: boolean;
  created_at: string;
}

export interface RoundScore {
  id: ID;
  session_id: ID;
  round_id: ID;
  team_id: ID | null;
  player_id: ID | null;
  points: number;
  is_demo: boolean;
  created_at: string;
}

/** A planned game night; friends reply through its link. */
export interface GameEvent {
  id: ID;
  code: string;
  title: string;
  starts_at: string;
  place: string | null;
  note: string | null;
  created_at: string;
  updated_at: string;
}
/** Written by the guests themselves (answer_event); the host can only remove one. */
export interface EventReply {
  id: ID;
  event_id: ID;
  name: string;
  answer: "yes" | "maybe" | "no";
  created_at: string;
}

export interface DB {
  profiles: Profile[];
  players: Player[];
  groups: Group[];
  group_members: GroupMember[];
  games: Game[];
  sessions: Session[];
  teams: Team[];
  session_players: SessionPlayer[];
  rounds: Round[];
  round_scores: RoundScore[];
  tournaments: Tournament[];
  events: GameEvent[];
  event_replies: EventReply[];
}

export type TableName = keyof DB;
export type Row<T extends TableName> = DB[T][number];

/** Tables in parent → child order (upserts go in this order, deletes reversed). */
export const TABLE_ORDER: TableName[] = [
  "profiles",
  "players",
  "groups",
  "group_members",
  "games",
  "sessions",
  "teams",
  "session_players",
  "rounds",
  "round_scores",
  "tournaments",
  "events",
  "event_replies",
];

export type Op =
  | { type: "upsert"; table: TableName; rows: Record<string, unknown>[] }
  | { type: "delete"; table: TableName; ids: ID[] };

export const emptyDB = (): DB => ({
  profiles: [],
  players: [],
  groups: [],
  group_members: [],
  games: [],
  sessions: [],
  teams: [],
  session_players: [],
  rounds: [],
  round_scores: [],
  tournaments: [],
  events: [],
  event_replies: [],
});
