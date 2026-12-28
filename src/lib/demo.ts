// Demo data: realistic players, groups and ~60 games over the last three
// months. Every row is flagged is_demo so Settings can remove it in one tap.
import { addRound, completeSession, createSession, ensureBuiltinGames, findDuplicatePlayer, saveGroup, savePlayer, setPlayerGroups } from "./actions";
import { roundsSettings } from "./games";
import { finalizeSession } from "./scoring";
import type { DB, ID } from "./types";

type Lang = "en" | "ar";

const PLAYERS: { en: string; ar: string; nick?: [string, string]; groups: number[] }[] = [
  { en: "Abdullah", ar: "عبدالله", nick: ["Abu Fahad", "بوفهد"], groups: [0, 2] },
  { en: "Fahad", ar: "فهد", groups: [0, 1, 2, 4] },
  { en: "Mishari", ar: "مشاري", groups: [1, 2, 4] },
  { en: "Bader", ar: "بدر", groups: [1, 2] },
  { en: "Yousef", ar: "يوسف", nick: ["Joe", "جو"], groups: [1, 4] },
  { en: "Khaled", ar: "خالد", groups: [0, 2] },
  { en: "Nasser", ar: "ناصر", groups: [2, 4] },
  { en: "Noura", ar: "نورة", groups: [0, 3] },
  { en: "Dana", ar: "دانة", groups: [1, 3] },
  { en: "Shaikha", ar: "شيخة", groups: [0, 3] },
  { en: "Haya", ar: "هيا", groups: [3] },
  { en: "Lulwa", ar: "لولوة", nick: ["Lulu", "لولو"], groups: [1, 3] },
  { en: "Maryam", ar: "مريم", groups: [0, 3] },
  { en: "Hamad", ar: "حمد", groups: [5, 0] },
  { en: "Rawan", ar: "روان", groups: [5, 0] },
  { en: "Saud", ar: "سعود", groups: [5] },
];

const GROUPS: { en: string; ar: string; descEn: string; descAr: string; color: string; icon: string }[] = [
  { en: "Family", ar: "العائلة", descEn: "Friday lunch at grandma's", descAr: "غداء الجمعة عند الوالدة", color: "accent", icon: "home" },
  { en: "Friends", ar: "الربع", descEn: "The usual crowd", descAr: "الشلة المعتادة", color: "brand", icon: "users" },
  { en: "Diwaniya", ar: "الديوانية", descEn: "Thursday night diwaniya", descAr: "ديوانية ليلة الجمعة", color: "periwinkle", icon: "coffee" },
  { en: "Girls' Gathering", ar: "قعدة البنات", descEn: "Monthly get-together", descAr: "القعدة الشهرية", color: "lilac", icon: "sparkles" },
  { en: "Boys' Gathering", ar: "قعدة الشباب", descEn: "Weekend chalet", descAr: "شاليه الويكند", color: "positive", icon: "tent" },
  { en: "Teens", ar: "الشباب الصغار", descEn: "Cousins after school", descAr: "العيال بعد المدرسة", color: "negative", icon: "gamepad" },
];

/** Small deterministic PRNG so the demo looks the same everywhere. */
function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildDemo(base: DB, lang: Lang): DB {
  const rand = rng(20261213);
  const pick = <T,>(a: T[]) => a[Math.floor(rand() * a.length)];
  const shuffle = <T,>(a: T[]) => {
    const c = [...a];
    for (let i = c.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [c[i], c[j]] = [c[j], c[i]];
    }
    return c;
  };
  // Some players are simply better at some games — makes leaderboards interesting.
  const skill = new Map<ID, number>();

  let db = ensureBuiltinGames(base);
  const groupIds: ID[] = [];
  for (const g of GROUPS) {
    const r = saveGroup(
      db,
      { name: lang === "ar" ? g.ar : g.en, description: lang === "ar" ? g.descAr : g.descEn, color: g.color, icon: g.icon },
      true,
    );
    db = r.db;
    groupIds.push(r.id);
  }
  const playerIds: ID[] = [];
  for (const p of PLAYERS) {
    const name = lang === "ar" ? p.ar : p.en;
    const nick = p.nick ? (lang === "ar" ? p.nick[1] : p.nick[0]) : null;
    const existing = findDuplicatePlayer(db, name, nick);
    if (existing) {
      // reuse a player that already exists (e.g. demo loaded twice) instead of duplicating
      const keep = db.group_members.filter((m) => m.player_id === existing.id).map((m) => m.group_id);
      db = setPlayerGroups(db, existing.id, [...keep, ...p.groups.map((i) => groupIds[i])]);
      playerIds.push(existing.id);
      skill.set(existing.id, 0.6 + rand() * 0.9);
      continue;
    }
    const r = savePlayer(
      db,
      {
        name: lang === "ar" ? p.ar : p.en,
        nickname: p.nick ? (lang === "ar" ? p.nick[1] : p.nick[0]) : null,
        groupIds: p.groups.map((i) => groupIds[i]),
      },
      true,
    );
    db = r.db;
    playerIds.push(r.id);
    skill.set(r.id, 0.6 + rand() * 0.9);
  }
  // created dates spread back three months
  const t0 = Date.now() - 95 * 864e5;
  db.players = db.players.map((p) => (p.is_demo ? { ...p, created_at: new Date(t0).toISOString() } : p));
  db.groups = db.groups.map((g) => (g.is_demo ? { ...g, created_at: new Date(t0).toISOString() } : g));

  const game = (key: string) => db.games.find((g) => g.key === key)!;
  const membersOf = (gid: ID) => db.group_members.filter((m) => m.group_id === gid).map((m) => m.player_id);
  const newIds = new Set<ID>();

  const plan: { key: string; groups: number[]; weight: number }[] = [
    { key: "dominoes", groups: [0, 1, 2, 4], weight: 5 },
    { key: "chess", groups: [1, 2, 5, 0], weight: 4 },
    { key: "hand", groups: [3, 0, 1], weight: 3 },
    { key: "hand_rusi", groups: [3, 1], weight: 2 },
    { key: "koot", groups: [2, 4], weight: 2 },
  ];
  const weighted = plan.flatMap((p) => Array(p.weight).fill(p));

  const TOTAL = 62;
  // the extra last game (i === TOTAL) is a dominoes game left unfinished, to show drafts
  for (let i = 0; i <= TOTAL; i++) {
    const p = (i === TOTAL ? plan[0] : pick(weighted)) as (typeof plan)[number];
    const g = game(p.key);
    const gi = pick(p.groups);
    const gid = groupIds[gi];
    const pool = shuffle(membersOf(gid));
    // spread across 92 days, evenings 7pm–midnight Kuwait time
    const day = Math.floor((i / TOTAL) * 92) + Math.floor(rand() * 2);
    const d = new Date(Date.now() - (92 - day) * 864e5);
    d.setUTCHours(16 + Math.floor(rand() * 5), Math.floor(rand() * 60), 0, 0);
    if (d.getTime() > Date.now() - 36e5) d.setTime(Date.now() - 3 * 36e5);
    const startedAt = d.toISOString();

    if (g.engine === "chess") {
      if (pool.length < 2) continue;
      const [white, black] = pool;
      const r = createSession(db, {
        gameId: g.id,
        groupId: gid,
        mode: "individual",
        settings: g.settings,
        players: [white, black],
        chess: { white, black },
        startedAt,
      });
      db = r.db;
      const sw = skill.get(white)! * 1.08, sb = skill.get(black)!;
      const x = rand() * (sw + sb + 0.35);
      const result = x < sw ? "white" : x < sw + sb ? "black" : "draw";
      db = completeSession(db, r.id, { chess: result });
      setDone(r.id, startedAt, 25 + rand() * 30);
      newIds.add(r.id);
      continue;
    }

    const s = roundsSettings(g.settings);
    const teams = s.defaultMode === "teams" && pool.length >= 4;
    const count = teams ? (p.key === "koot" && pool.length >= 6 ? 6 : 4) : Math.min(pool.length, 2 + Math.floor(rand() * 3));
    if (count < 2) continue;
    const chosen = pool.slice(0, count);
    const settings = p.key.startsWith("hand")
      ? { ...s, end: "rounds" as const, rounds: 5 + Math.floor(rand() * 3), direction: "low" as const }
      : p.key === "koot"
        ? { ...s, end: "target" as const, target: 31, allowNegative: false }
        : s;
    const r = createSession(db, {
      gameId: g.id,
      groupId: gid,
      mode: teams ? "teams" : "individual",
      settings,
      players: chosen,
      teams: teams
        ? [
            { name: lang === "ar" ? "الفريق الأول" : "Team 1", playerIds: chosen.filter((_, k) => k % 2 === 0) },
            { name: lang === "ar" ? "الفريق الثاني" : "Team 2", playerIds: chosen.filter((_, k) => k % 2 === 1) },
          ]
        : undefined,
      startedAt,
    });
    db = r.db;
    const session = db.sessions.find((x) => x.id === r.id)!;
    const entrants = teams
      ? db.teams.filter((t) => t.session_id === r.id).map((t) => ({
          id: t.id,
          w: db.session_players.filter((sp) => sp.team_id === t.id).reduce((a, sp) => a + skill.get(sp.player_id)!, 0),
        }))
      : chosen.map((pid) => ({ id: pid, w: skill.get(pid)! }));

    const totals: Record<ID, number> = Object.fromEntries(entrants.map((e) => [e.id, 0]));
    const unfinished = i === TOTAL;
    for (let round = 1; round <= 40; round++) {
      const pts: Record<ID, number> = {};
      if (p.key === "dominoes") {
        // one side takes the round, scoring in fives
        const tot = entrants.reduce((a, e) => a + e.w, 0);
        let x = rand() * tot;
        const winner = entrants.find((e) => (x -= e.w) < 0) ?? entrants[0];
        for (const e of entrants) pts[e.id] = e.id === winner.id ? 5 * (2 + Math.floor(rand() * 6)) : 0;
      } else if (p.key === "koot") {
        const tot = entrants.reduce((a, e) => a + e.w, 0);
        let x = rand() * tot;
        const winner = entrants.find((e) => (x -= e.w) < 0) ?? entrants[0];
        for (const e of entrants) pts[e.id] = e.id === winner.id ? pick([2, 3, 4, 5, 6]) : 0;
      } else {
        // penalty points: weaker hands collect more
        for (const e of entrants) pts[e.id] = Math.round((rand() * 60) / e.w / 5) * 5;
        pts[pick(entrants).id] = 0;
      }
      db = addRound(db, r.id, session.mode, pts);
      for (const k in pts) totals[k] += pts[k];
      const done =
        settings.end === "target"
          ? Object.values(totals).some((v) => v >= (settings.target ?? 100))
          : round >= (settings.rounds ?? 6);
      if (unfinished && round >= 2) break;
      if (done) break;
    }
    if (!unfinished) {
      db = completeSession(db, r.id);
      setDone(r.id, startedAt, 20 + rand() * 50);
    } else {
      // keep the draft from "earlier today"
      const st = new Date(Date.now() - 2 * 36e5).toISOString();
      db.sessions = db.sessions.map((x) => (x.id === r.id ? { ...x, started_at: st } : x));
    }
    newIds.add(r.id);
  }

  function setDone(id: ID, startedAt: string, minutes: number) {
    const end = new Date(new Date(startedAt).getTime() + minutes * 6e4).toISOString();
    db.sessions = db.sessions.map((x) => (x.id === id ? { ...x, completed_at: end } : x));
  }

  // flag every row we created as demo
  const flag = <T extends { is_demo: boolean }>(rows: T[], pred: (r: T) => boolean) =>
    rows.map((r) => (pred(r) ? { ...r, is_demo: true } : r));
  const demoGroup = new Set(groupIds);
  const demoPlayer = new Set(db.players.filter((p) => p.is_demo).map((p) => p.id));
  db = {
    ...db,
    group_members: flag(db.group_members, (m) => demoGroup.has(m.group_id) && demoPlayer.has(m.player_id)),
    sessions: flag(db.sessions, (s) => newIds.has(s.id)),
    teams: flag(db.teams, (t) => newIds.has(t.session_id)),
    session_players: flag(db.session_players, (sp) => newIds.has(sp.session_id)),
    rounds: flag(db.rounds, (r) => newIds.has(r.session_id)),
    round_scores: flag(db.round_scores, (r) => newIds.has(r.session_id)),
  };
  for (const id of newIds) db = finalizeSession(db, id);
  return db;
}
