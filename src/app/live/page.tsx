"use client";

import { Crown, Languages, Maximize } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { GameEmblem, GameTitle } from "@/components/bits";
import { celebrate } from "@/components/celebration";
import { EMOJI, Flying, useLiveChannel } from "@/components/live";
import { Avatar, Button, EmptyState, IconButton, Loader, cx } from "@/components/ui";
import { rpc } from "@/lib/store/account";
import { usePrefs } from "@/lib/store/prefs";
import { supabaseConfigured } from "@/lib/store/store";
import type { Game, Outcome } from "@/lib/types";

interface Live {
  status: "in_progress" | "completed";
  direction: "high" | "low" | null;
  end: string | null;
  target: number | null;
  game: Game;
  rounds: number;
  last: Record<string, number> | null;
  entrants: { id: string; name: string; score: number; outcome: Outcome | null; players: { name: string; avatar: string | null }[] }[];
}

export default function LivePage() {
  return (
    <Suspense fallback={<Loader />}>
      <Board />
    </Suspense>
  );
}

function Board() {
  const code = useSearchParams().get("code");
  const { t, fmtNum, lang, setLang } = usePrefs();
  const [live, setLive] = useState<Live | null | "ended">(null);
  const [weak, setWeak] = useState(false);
  const status = useRef<string | null>(null);
  const cooling = useRef(0);

  const load = useCallback(async () => {
    if (!code || !supabaseConfigured) return setLive("ended");
    try {
      const l = await rpc<Live | null>("live_game", { live_code: code });
      setWeak(false);
      setLive(l ?? "ended");
      if (!l) return;
      const winners = l.entrants.filter((e) => e.outcome === "win");
      // only when it finishes in front of you, not when opening an old link
      if (status.current === "in_progress" && l.status === "completed" && winners.length === 1) celebrate(winners[0]);
      status.current = l.status;
    } catch {
      setWeak(true);
    }
  }, [code]);
  const { flying, send } = useLiveChannel(code, load);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- first load of outside data
    void load();
    const id = setInterval(() => document.visibilityState === "visible" && void load(), 6000);
    return () => clearInterval(id);
  }, [load]);

  if (live === null) return weak ? <EmptyState title={t("loadFailedTitle")} body={t("loadFailedBody")} /> : <Loader />;
  if (live === "ended") return <EmptyState title={t("liveEnded")} body={t("liveEndedBody")} action={<Button href="/">Game Night</Button>} />;

  const chess = live.game.engine === "chess";
  const done = live.status === "completed";
  const scores = live.entrants.map((e) => Number(e.score));
  const best = live.direction === "low" ? Math.min(...scores) : Math.max(...scores);
  const n = live.entrants.length;
  return (
    <main className="relative mx-auto flex min-h-dvh max-w-[1600px] flex-col gap-6 px-4 pb-28 pt-6 sm:px-8">
      <header className="flex items-center gap-4">
        <GameEmblem game={live.game} size="lg" />
        <div className="min-w-0 flex-1">
          <h1 className="t-h1">
            <GameTitle game={live.game} />
          </h1>
          <p className="flex items-center gap-2 text-ink-muted" role="status">
            {!done && <span className={cx("size-2.5 rounded-full", weak ? "bg-ink-muted" : "bg-negative pip-pulse")} />}
            {weak ? t("reconnecting") : done ? t("finished") : t("liveNow")}
            {!chess && live.rounds > 0 && ` · ${t("roundN", { n: live.rounds })}`}
            {live.end === "target" && live.target != null && ` · ${t("firstTo", { n: live.target })}`}
          </p>
        </div>
        <IconButton label={t("language")} onClick={() => setLang(lang === "ar" ? "en" : "ar")}>
          <Languages className="size-6" />
        </IconButton>
        <IconButton label={t("fullScreen")} className="hidden sm:flex" onClick={() => void document.documentElement.requestFullscreen?.().catch(() => {})}>
          <Maximize className="size-6" />
        </IconButton>
      </header>

      <section className={cx("grid flex-1 content-center gap-4", n <= 2 ? "grid-cols-2" : n === 3 ? "sm:grid-cols-3" : n <= 4 ? "grid-cols-2 lg:grid-cols-4" : "grid-cols-2 md:grid-cols-3 xl:grid-cols-5")}>
        {live.entrants.map((e) => {
          const crowned = done ? e.outcome === "win" : !chess && live.rounds > 0 && Number(e.score) === best;
          const last = Number(live.last?.[e.id] ?? 0);
          return (
            <div
              key={e.id}
              className={cx("relative flex min-w-0 flex-col items-center gap-3 rounded-lg bg-surface-200 p-5 text-center shadow-card sm:p-8", crowned && "shadow-glow ring-2 ring-accent")}
            >
              {crowned && <Crown className="absolute end-3 top-3 size-7 fill-accent text-accent" />}
              <div className="flex -space-x-3 rtl:space-x-reverse">
                {e.players.slice(0, 4).map((p, i) => (
                  <Avatar key={i} player={{ ...p, nickname: null }} size={e.players.length > 1 ? 56 : 88} className="ring-2 ring-surface-200" />
                ))}
              </div>
              <div className="max-w-full truncate text-[clamp(20px,2.4vw,40px)] font-semibold leading-tight">{e.name}</div>
              {chess ? (
                done && <div className="t-h2">{t(e.outcome === "win" ? "winner" : e.outcome === "draw" ? "draw" : "loss")}</div>
              ) : (
                <>
                  <div key={e.score} className="num text-[clamp(56px,9vw,150px)] font-semibold leading-none anim-pop">
                    {fmtNum(Number(e.score))}
                  </div>
                  <bdi dir="ltr" className={cx("h-7 num text-xl", last > 0 ? "text-positive" : "text-negative")}>
                    {last ? `${last > 0 ? "+" : "−"}${fmtNum(Math.abs(last))}` : ""}
                  </bdi>
                </>
              )}
            </div>
          );
        })}
      </section>

      <Flying items={flying} />
      <div className="fixed inset-x-0 bottom-[max(16px,env(safe-area-inset-bottom))] z-30 mx-auto flex w-fit gap-1 rounded-full border border-divider bg-surface-200/95 p-1.5 shadow-raised">
        {EMOJI.map((e) => (
          <button
            key={e}
            type="button"
            aria-label={t("sendReaction", { e })}
            className="flex size-12 items-center justify-center rounded-full text-2xl transition-transform hover:bg-surface-300 active:scale-75"
            onClick={() => {
              if (Date.now() - cooling.current < 250) return; // no flooding
              cooling.current = Date.now();
              send("react", { emoji: e });
            }}
          >
            {e}
          </button>
        ))}
      </div>
    </main>
  );
}
