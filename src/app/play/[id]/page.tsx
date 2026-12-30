"use client";

import { ArrowLeft } from "lucide-react";
import { useParams } from "next/navigation";
import { GameEmblem, GameTitle } from "@/components/bits";
import { AgreedForfeit } from "@/components/forfeit";
import { forfeitAbout } from "@/lib/ai-forfeits";
import { ChessPlay } from "@/components/play/chess-play";
import { LiveShare } from "@/components/live";
import { PlayTools } from "@/components/play/tools";
import { RoundsPlay } from "@/components/play/rounds-play";
import { Button, EmptyState } from "@/components/ui";
import { updateSession } from "@/lib/actions";
import { roundsSettings } from "@/lib/games";
import { entrantsFor } from "@/lib/scoring";
import { usePrefs } from "@/lib/store/prefs";
import { useStore } from "@/lib/store/store";

export default function PlayPage() {
  const { id } = useParams<{ id: string }>();
  const { db, commit, backend } = useStore();
  const { t, fmtDate } = usePrefs();
  const session = db.sessions.find((s) => s.id === id);
  const game = session && db.games.find((g) => g.id === session.game_id);
  if (!session || !game)
    return <EmptyState title={t("sessionNotFound")} action={<Button href="/history">{t("navHistory")}</Button>} />;

  const group = db.groups.find((g) => g.id === session.group_id);
  const r = game.engine === "rounds" ? roundsSettings(session.settings) : null;
  const done = session.status === "completed";

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="ghost"
          size="sm"
          href={done ? `/history/${session.id}` : "/"}
          icon={<ArrowLeft className="size-4 rtl:rotate-180" />}
        >
          {t("back")}
        </Button>
      </div>
      <header className="flex items-center gap-4">
        <GameEmblem game={game} size="lg" />
        <div className="min-w-0">
          <h1 className="t-h1">
            <GameTitle game={game} />
          </h1>
          <p className="t-caption text-ink-muted">
            {fmtDate(session.started_at, { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" })}
            {group && ` · ${group.name}`}
            {r &&
              ` · ${r.direction === "high" ? t("highestWins") : t("lowestWins")} · ${
                r.end === "target" ? t("firstTo", { n: r.target ?? "—" }) : r.end === "rounds" ? t("afterRounds", { n: r.rounds ?? "—" }) : t("endManual")
              }`}
          </p>
        </div>
      </header>
      {!done && (
        <PlayTools entrants={entrantsFor(db, session)} chess={game.engine === "chess"}>
          {backend === "supabase" && <LiveShare session={session} />}
        </PlayTools>
      )}
      {!done && (
        <AgreedForfeit
          value={session.result.forfeit}
          team={session.mode === "teams"}
          about={forfeitAbout(game)}
          onChange={(forfeit) =>
            commit((d) => updateSession(d, session.id, { result: { ...d.sessions.find((s) => s.id === session.id)?.result, forfeit } }))
          }
        />
      )}
      {done && game.engine === "rounds" && (
        <p className="rounded-md bg-brand-soft px-4 py-3 t-label">{t("reopenBody")}</p>
      )}
      {game.engine === "chess" ? <ChessPlay session={session} /> : <RoundsPlay session={session} />}
    </div>
  );
}
