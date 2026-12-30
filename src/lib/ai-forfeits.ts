import { losersOf, type SessionSummary } from "./scoring";
import { supabase, supabaseConfigured } from "./store/adapters";
import type { Game, Session } from "./types";
import { gameKind } from "./games";

/** What the AI is told about a game. Never names, photos or notes. */
export interface ForfeitAbout {
  game: string;
  kind: string;
  result: "close" | "clear" | "crushing" | null;
}
export interface Idea {
  en: string;
  ar: string;
}

export const aiForfeits = supabaseConfigured;

/** How the game ended: the gap between the winner and whoever came last. */
function resultOf(session: Session, sum: SessionSummary): ForfeitAbout["result"] {
  const loser = losersOf(session, sum)[0];
  // chess has no points, and a winner picked by hand may not match them
  if (!loser || !sum.settings || session.result.manualWinners?.length) return null;
  const a = Math.abs(sum.totals[sum.winners[0]] ?? 0);
  const b = Math.abs(sum.totals[loser.id] ?? 0);
  const gap = Math.abs(a - b);
  const share = gap / Math.max(a, b, 1);
  return gap <= 1 || share <= 0.15 ? "close" : share >= 0.6 ? "crushing" : "clear";
}

export const forfeitAbout = (game: Game, session?: Session, sum?: SessionSummary): ForfeitAbout => ({
  game: game.name_en || game.name_ar,
  kind: gameKind(game),
  result: session && sum ? resultOf(session, sum) : null,
});

/** The last ideas for each situation, so opening the wheel again costs nothing. */
const kept = new Map<string, Idea[]>();
const keyOf = (about: ForfeitAbout | undefined, team: boolean) => JSON.stringify([about?.game, about?.kind, about?.result, team]);
export const keptIdeas = (about: ForfeitAbout | undefined, team: boolean) => kept.get(keyOf(about, team));

/** New ideas from supabase/functions/forfeits. Null when there are none to be had right now. */
export async function askForIdeas(about: ForfeitAbout | undefined, team: boolean, avoid: string[]): Promise<Idea[] | null> {
  try {
    const { data, error } = await supabase().functions.invoke("forfeits", { body: { ...about, team, avoid }, signal: AbortSignal.timeout(28_000) });
    if (error || !data?.forfeits?.length) return null;
    kept.set(keyOf(about, team), data.forfeits);
    return data.forfeits;
  } catch {
    return null;
  }
}
