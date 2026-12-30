import type { ChessSettings, Game, GameKind, RoundsSettings } from "./types";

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

const RACE_NOTE =
  "Each round is one board: give the winner 1 point. Most points wins when you finish. Want points for second place too? Add them in the same round.";

const PADEL_NOTE = "Each round is one set: give the side that won it 1 point. Most sets wins when you finish.";
const FOOTBALL_NOTE = "Add each goal as it goes in: 1 point to the team that scored. Most goals wins; level at the end is a draw.";
const BOWLING_NOTE = "Each round is one full game: enter every player's final score from the screen. Highest total wins when you finish.";
const CHARADES_NOTE = "Give a team 1 point for each word it guesses. Use the timer for each turn.";
const CARROM_NOTE = "Each round is one board: enter the points its winner earned. To play up to a target, set it in the rules.";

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
  {
    key: "ludo",
    name_en: "Ludo",
    name_ar: "لودو",
    engine: "rounds",
    icon: "ludo",
    sort: 7,
    settings: { ...DEFAULT_ROUNDS, maxPlayers: 6, allowNegative: false, quickScores: [1, 2, 3], rulesNote: RACE_NOTE },
  },
  {
    key: "snakes_ladders",
    name_en: "Snakes and Ladders",
    name_ar: "السلم والثعبان",
    engine: "rounds",
    icon: "snakes",
    sort: 8,
    settings: { ...DEFAULT_ROUNDS, modes: ["individual"], allowNegative: false, quickScores: [1, 2, 3], rulesNote: RACE_NOTE },
  },
  {
    key: "jackaroo",
    name_en: "Jackaroo",
    name_ar: "جاكارو",
    engine: "rounds",
    icon: "marbles",
    sort: 9,
    settings: { ...DEFAULT_ROUNDS, defaultMode: "teams", maxPlayers: 6, quickScores: [1, 2, 3], allowNegative: false, rulesNote: RACE_NOTE },
  },
  {
    key: "carrom",
    name_en: "Carrom",
    name_ar: "كيرم",
    engine: "rounds",
    icon: "carrom",
    sort: 10,
    settings: { ...DEFAULT_ROUNDS, maxPlayers: 4, quickScores: [1, 2, 3, 5, 10], allowNegative: false, rulesNote: CARROM_NOTE },
  },
  {
    key: "monopoly",
    name_en: "Monopoly",
    name_ar: "مونوبولي",
    engine: "rounds",
    icon: "city",
    sort: 11,
    settings: { ...DEFAULT_ROUNDS, modes: ["individual"], quickScores: [1, 2, 3], allowNegative: false, rulesNote: RACE_NOTE },
  },
  {
    key: "charades",
    name_en: "Charades",
    name_ar: "بدون كلام",
    engine: "rounds",
    icon: "masks",
    sort: 12,
    settings: { ...DEFAULT_ROUNDS, defaultMode: "teams", maxPlayers: 20, quickScores: [1, 2, 3], allowNegative: false, rulesNote: CHARADES_NOTE },
  },
  {
    key: "padel",
    name_en: "Padel",
    name_ar: "بادل",
    engine: "rounds",
    icon: "padel",
    sort: 13,
    settings: { ...DEFAULT_ROUNDS, defaultMode: "teams", maxPlayers: 4, quickScores: [1], allowNegative: false, rulesNote: PADEL_NOTE },
  },
  {
    key: "flash",
    name_en: "Flash",
    name_ar: "فلاش",
    engine: "rounds",
    icon: "bolt",
    sort: 14,
    settings: { ...DEFAULT_ROUNDS, quickScores: [1, 5, 10, 20, 50], rulesNote: CARD_NOTE },
  },
  {
    key: "football",
    name_en: "Football",
    name_ar: "كرة قدم",
    engine: "rounds",
    icon: "football",
    sort: 15,
    settings: { ...DEFAULT_ROUNDS, modes: ["teams"], defaultMode: "teams", maxPlayers: 22, quickScores: [1], allowNegative: false, rulesNote: FOOTBALL_NOTE },
  },
  {
    key: "bowling",
    name_en: "Bowling",
    name_ar: "بولينج",
    engine: "rounds",
    icon: "bowling",
    sort: 16,
    settings: { ...DEFAULT_ROUNDS, maxPlayers: 12, quickScores: [1, 5, 10, 50, 100], allowNegative: false, rulesNote: BOWLING_NOTE },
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

// ------------------------------------------------------------- game types
/**
 * A type only sets the icon, the colour and neutral starting values
 * (team mode, player limits, quick buttons). It never decides who wins.
 */
export const GAME_KINDS: Record<GameKind, { icon: string; preset: Partial<RoundsSettings> }> = {
  trivia: { icon: "question", preset: { defaultMode: "teams", maxPlayers: 20, quickScores: [100, 200, 300, 400, 500, 600] } },
  cards: { icon: "cards", preset: { maxPlayers: 10 } },
  board: { icon: "dice", preset: {} },
  party: { icon: "party", preset: { defaultMode: "teams", maxPlayers: 20, quickScores: [1, 2, 3, 5, 10] } },
  sports: { icon: "ball", preset: { defaultMode: "teams", maxPlayers: 20, quickScores: [1, 2, 3] } },
  video: { icon: "gamepad", preset: { quickScores: [1, 3, 5, 10] } },
  other: { icon: "star", preset: { maxPlayers: 20 } },
};
export const KIND_KEYS = Object.keys(GAME_KINDS) as GameKind[];

const BUILTIN_KIND: Record<string, GameKind> = { dominoes: "board", chess: "board", hand: "cards", hand_rusi: "cards", koot: "cards", uno: "cards", ludo: "board", snakes_ladders: "board", jackaroo: "board", carrom: "board", monopoly: "board", charades: "party", padel: "sports", flash: "cards", football: "sports", bowling: "sports" };

export function gameKind(g: Pick<Game, "key" | "engine" | "settings"> | undefined): GameKind {
  if (!g) return "other";
  const k = isRounds(g.settings) ? g.settings.kind : undefined;
  return k && k in GAME_KINDS ? k : (BUILTIN_KIND[g.key] ?? "other");
}

export const kindRules = (kind: GameKind): RoundsSettings => ({ ...DEFAULT_ROUNDS, ...GAME_KINDS[kind].preset, kind });

/** Spelling-insensitive form of a name, so أ/ا, ة/ه and vowel marks don't create duplicates. */
export const nameKey = (s: string) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\u064b-\u065f\u0640]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/\s+/g, " ")
    .trim();

export const findGameByName = (games: Game[], name: string, exceptId?: string) => {
  const k = nameKey(name);
  return k ? games.find((g) => g.id !== exceptId && (nameKey(g.name_en) === k || nameKey(g.name_ar) === k)) : undefined;
};

/** Arabic for the notes that ship with built-in games; notes people write are shown as written. */
const NOTE_AR: Record<string, string> = {
  [PADEL_NOTE]: "كل جولة مجموعة وحدة (سِت): عط الفريق الفايز فيها نقطة. الأكثر فوزاً بالمجموعات يفوز لما تخلصون.",
  [FOOTBALL_NOTE]: "سجلوا كل قول أول ما يصير: نقطة للفريق اللي سجل. الأكثر أهداف يفوز، وإذا تساويتوا تعادل.",
  [BOWLING_NOTE]: "كل جولة لعبة كاملة: اكتبوا نتيجة كل لاعب النهائية من الشاشة. أعلى مجموع يفوز لما تخلصون.",
  [CHARADES_NOTE]: "عط الفريق نقطة على كل كلمة يعرفها. استخدم المؤقت لكل دور.",
  [CARROM_NOTE]: "كل جولة لعبة وحدة: اكتب النقاط اللي كسبها الفايز. تلعبون لين رقم معين؟ حطه في القوانين.",
  [RACE_NOTE]: "كل جولة لعبة كاملة: عط الفايز نقطة وحدة، والأكثر نقاط يفوز لما تخلصون. تبون نقاط للمركز الثاني؟ أضفوها بنفس الجولة.",
  [CARD_NOTE]: "إعدادات مبدئية: افتح الألعاب › تعديل القوانين وحط قوانينكم (منو يفوز، والهدف، والفرق).",
  [(BUILTIN_GAMES[0].settings as RoundsSettings).rulesNote]: "أول من يوصل الهدف يفوز. تقدر تغيّر الهدف قبل ما تبدأ.",
  [(BUILTIN_GAMES[5].settings as RoundsSettings).rulesNote]:
    "إعدادات مبدئية: الفايز بالجولة ياخذ نقاط الأوراق الباقية عند الباقين، وأول من يوصل 500 يفوز. تلعبون «الأقل يفوز»؟ غيّرها من تعديل القوانين.",
};
export const noteText = (note: string, lang: "en" | "ar") => (lang === "ar" ? (NOTE_AR[note] ?? note) : note);
