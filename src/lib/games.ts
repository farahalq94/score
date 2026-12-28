import type { ChessSettings, Game, RoundsSettings } from "./types";

/**
 * Built-in game catalogue. Every account gets these rows on first load.
 * Round-based games share one scoring engine driven entirely by
 * RoundsSettings, so adding a new game is just adding a row (see /games).
 *
 * The card games (هند، هند روسي، كوت) ship with neutral starter settings only:
 * their scoring direction, target and team structure are deliberately left
 * for the host to set to their own house rules.
 */

export const DEFAULT_ROUNDS: RoundsSettings = {
  modes: ["individual", "teams"],
  defaultMode: "individual",
  minPlayers: 2,
  maxPlayers: 8,
  teamCount: 2,
  direction: "high",
  end: "manual",
  target: null,
  rounds: null,
  allowNegative: true,
  quickScores: [5, 10, 20, 50],
  rulesNote: "",
};

export const DEFAULT_CHESS: ChessSettings = { timeControl: "" };

type BuiltIn = Pick<Game, "key" | "name_en" | "name_ar" | "engine" | "icon" | "settings" | "sort">;

const CARD_NOTE =
  "Starter settings — open Games › Edit rules to set your house rules (scoring direction, target, teams).";

export const BUILTIN_GAMES: BuiltIn[] = [
  {
    key: "dominoes",
    name_en: "Dominoes",
    name_ar: "دومينو",
    engine: "rounds",
    icon: "dominoes",
    sort: 1,
    settings: {
      ...DEFAULT_ROUNDS,
      modes: ["individual", "teams"],
      defaultMode: "teams",
      minPlayers: 2,
      maxPlayers: 4,
      teamCount: 2,
      direction: "high",
      end: "target",
      target: 100,
      allowNegative: false,
      quickScores: [5, 10, 15, 20, 25, 30],
      rulesNote: "First to reach the target wins. Change the target before starting.",
    },
  },
  {
    key: "chess",
    name_en: "Chess",
    name_ar: "شطرنج",
    engine: "chess",
    icon: "chess",
    sort: 2,
    settings: { ...DEFAULT_CHESS },
  },
  {
    key: "hand",
    name_en: "Hand",
    name_ar: "هند",
    engine: "rounds",
    icon: "cards",
    sort: 3,
    settings: { ...DEFAULT_ROUNDS, maxPlayers: 6, rulesNote: CARD_NOTE },
  },
  {
    key: "hand_rusi",
    name_en: "Hand Rusi",
    name_ar: "هند روسي",
    engine: "rounds",
    icon: "cards",
    sort: 4,
    settings: { ...DEFAULT_ROUNDS, maxPlayers: 6, rulesNote: CARD_NOTE },
  },
  {
    key: "koot",
    name_en: "Koot",
    name_ar: "كوت",
    engine: "rounds",
    icon: "spade",
    sort: 5,
    settings: { ...DEFAULT_ROUNDS, defaultMode: "teams", maxPlayers: 6, rulesNote: CARD_NOTE },
  },
  {
    key: "uno",
    name_en: "Uno",
    name_ar: "أونو",
    engine: "rounds",
    icon: "fan",
    sort: 6,
    settings: {
      ...DEFAULT_ROUNDS,
      modes: ["individual", "teams"],
      defaultMode: "individual",
      minPlayers: 2,
      maxPlayers: 10,
      direction: "high",
      end: "target",
      target: 500,
      allowNegative: false,
      quickScores: [10, 20, 30, 40, 50],
      rulesNote:
        "Starter settings: the round winner gets the points left in the others' hands, first to 500 wins. Playing \"lowest total wins\" instead? Edit rules: set Lower wins and your own limit.",
    },
  },
];

export const isRounds = (s: unknown): s is RoundsSettings =>
  !!s && typeof s === "object" && "direction" in (s as object);

export function roundsSettings(s: unknown): RoundsSettings {
  return { ...DEFAULT_ROUNDS, ...(isRounds(s) ? s : {}) };
}

export function gameName(g: Pick<Game, "name_en" | "name_ar"> | undefined, lang: "en" | "ar") {
  if (!g) return "—";
  return lang === "ar" ? g.name_ar || g.name_en : g.name_en || g.name_ar;
}
