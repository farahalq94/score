"use client";

import { Check, Equal, Repeat } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { completeSession, rematch, updateSession } from "@/lib/actions";
import { usePlus } from "@/lib/hooks";
import { usePrefs } from "@/lib/store/prefs";
import { useStore } from "@/lib/store/store";
import { headToHead } from "@/lib/stats";
import type { Session, SessionResult } from "@/lib/types";
import { celebrate } from "../celebration";
import { Avatar, Button, Card, cx } from "../ui";

export function ChessPlay({ session }: { session: Session }) {
  const { db, commit, toast } = useStore();
  const { t } = usePrefs();
  const router = useRouter();
  const plus = usePlus();
  const sps = db.session_players.filter((sp) => sp.session_id === session.id);
  const whiteId = sps.find((sp) => sp.side === "white")?.player_id;
  const blackId = sps.find((sp) => sp.side === "black")?.player_id;
  const white = db.players.find((p) => p.id === whiteId);
  const black = db.players.find((p) => p.id === blackId);
  const result = session.result.chess;
  const done = session.status === "completed";
  const gameFilter = useMemo(() => ({ gameId: session.game_id }), [session.game_id]);
  const h2h = useMemo(
    () => (whiteId && blackId ? headToHead(db, whiteId, blackId, gameFilter) : null),
    [db, whiteId, blackId, gameFilter],
  );

  const record = (r: NonNullable<SessionResult["chess"]>) => {
    commit((d) =>
      done ? updateSession(d, session.id, { result: { ...session.result, chess: r } }) : completeSession(d, session.id, { ...session.result, chess: r }),
    );
    const p = r === "white" ? white : r === "black" ? black : null;
    if (p && !done) celebrate({ name: p.nickname || p.name, players: [p] });
    else toast(t("saved"));
  };

  const side = (who: "white" | "black") => {
    const p = who === "white" ? white : black;
    const won = result === who;
    return (
      <div
        className={cx(
          "relative flex flex-col items-center gap-3 rounded-lg p-6 text-center transition-shadow sm:p-8",
          who === "white" ? "bg-[#f4f0e8] text-[#15111f]" : "bg-[#15111f] text-[#f4f0e8] ring-1 ring-divider",
          won && "shadow-glow ring-2 ring-accent",
        )}
      >
        {won && (
          <span className="absolute end-3 top-3 rounded-full bg-accent px-2.5 py-0.5 t-caption font-semibold text-accent-ink">
            {t("winner")}
          </span>
        )}
        <span className="text-4xl leading-none" aria-hidden>
          {who === "white" ? "♔" : "♚"}
        </span>
        <Avatar player={p} size={72} />
        <span className="t-h2">{p?.nickname || p?.name}</span>
        <span className="t-caption opacity-70">{who === "white" ? t("whitePlayer") : t("blackPlayer")}</span>
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-3">
        {side("white")}
        {side("black")}
      </div>

      <Card>
        <h2 className="t-h2 mb-4">{t("recordResult")}</h2>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {(
            [
              ["white", t("whiteWins"), "♔"],
              ["draw", t("draw"), "="],
              ["black", t("blackWins"), "♚"],
            ] as const
          ).map(([r, label, sym]) => (
            <button
              key={r}
              type="button"
              onClick={() => record(r)}
              aria-pressed={result === r}
              className={cx(
                "flex min-h-16 items-center justify-center gap-3 rounded-md border-2 t-label text-[16px] transition-all active:scale-[0.98]",
                result === r ? "border-brand bg-brand-soft" : "border-divider hover:border-border",
              )}
            >
              {r === "draw" ? <Equal className="size-5" /> : <span className="text-2xl leading-none">{sym}</span>}
              {label}
              {result === r && <Check className="size-5 text-brand" />}
            </button>
          ))}
        </div>
      </Card>

      {h2h && white && black && (
        <Card>
          <h2 className="t-h2 mb-1">{t("h2hRecord")}</h2>
          <p className="t-caption text-ink-muted mb-5">
            {h2h.games} {t("gamesBetween")}
          </p>
          <div className="grid grid-cols-3 items-end text-center">
            <div>
              <div className="t-score-xl">{h2h.wins}</div>
              <div className="t-label mt-1">{white.nickname || white.name}</div>
            </div>
            <div>
              <div className="t-score text-ink-muted">{h2h.draws}</div>
              <div className="t-caption text-ink-muted">{t("draws")}</div>
            </div>
            <div>
              <div className="t-score-xl">{h2h.losses}</div>
              <div className="t-label mt-1">{black.nickname || black.name}</div>
            </div>
          </div>
        </Card>
      )}

      {done && (
        <div className="flex flex-wrap gap-2">
          <Button
            variant="primary"
            size="lg"
            icon={<Repeat className="size-5" />}
            onClick={() => {
              if (plus.locked) return router.push("/plus");
              let id = "";
              commit((d) => {
                const r = rematch(d, session.id);
                if (!r) return d;
                id = r.id;
                return r.db;
              });
              if (id) router.push(`/play/${id}`);
            }}
          >
            {t("rematch")} · {t("swapColors")}
          </Button>
          <Button size="lg" href={`/history/${session.id}`}>
            {t("done")}
          </Button>
        </div>
      )}
    </div>
  );
}
