"use client";

import { Check, ChevronRight, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { GameEmblem, GameTitle } from "@/components/bits";
import { AddForfeit, ForfeitWheel, useForfeits } from "@/components/forfeit";
import { Button, Card, IconButton, PageHeader, Segmented, cx } from "@/components/ui";
import { FORFEIT_KINDS } from "@/lib/forfeits";
import { losersOf, summarize } from "@/lib/scoring";
import { usePrefs } from "@/lib/store/prefs";
import { useStore } from "@/lib/store/store";

/** The latest games that can have a forfeit: still running, or finished with a loser. */
function RecentGames() {
  const { db } = useStore();
  const { t, fmtDate } = usePrefs();
  const recent = [...db.sessions]
    .sort((a, b) => b.started_at.localeCompare(a.started_at))
    .slice(0, 20)
    .flatMap((s) => {
      const game = db.games.find((g) => g.id === s.game_id);
      const losers = losersOf(s, summarize(db, s)).map((e) => e.name).join(" · ");
      return game && (s.status === "in_progress" || losers) ? [{ s, game, losers }] : [];
    })
    .slice(0, 5);
  return (
    <section className="flex flex-col gap-3">
      <div className="flex min-h-11 items-center justify-between gap-2">
        <h2 className="t-h2">{t("forfeitGames")}</h2>
        <Button size="sm" href="/play/new">
          {t("quickStart")}
        </Button>
      </div>
      {!recent.length && <p className="t-caption text-ink-muted">{t("noForfeitGames")}</p>}
      <ul className="flex flex-col gap-2">
        {recent.map(({ s, game, losers }) => (
          <li key={s.id}>
            <Link href={losers ? `/history/${s.id}` : `/play/${s.id}`} className="flex min-h-16 items-center gap-3 rounded-md bg-surface-200 px-4 py-3 shadow-card">
              <GameEmblem game={game} size="sm" />
              <span className="min-w-0 flex-1">
                <span className="block t-label">
                  <GameTitle game={game} />
                </span>
                <span className="block t-caption text-ink-muted">
                  {losers ? fmtDate(s.started_at, { day: "numeric", month: "long" }) : t("inProgress")}
                </span>
                <span className="block t-caption [overflow-wrap:anywhere]">
                  🎡 {losers && `${losers}: `}
                  {s.result.forfeit ?? t("noForfeitYet")}
                </span>
              </span>
              <ChevronRight className="size-5 shrink-0 text-ink-muted rtl:rotate-180" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function ForfeitsPage() {
  const { t } = usePrefs();
  const { list, add, remove, turn, full } = useForfeits();
  const [who, setWho] = useState<"one" | "team">("one");
  const [open, setOpen] = useState(false);
  const sections = (["mine", ...FORFEIT_KINDS] as const).map((kind) => ({ kind, items: list.filter((f) => f.kind === kind) }));
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <PageHeader title={t("navForfeits")} sub={t("forfeitsSub")} />
      <Card className="flex flex-col items-center gap-4 text-center">
        <p className="t-label">{t("whoLost")}</p>
        <Segmented
          value={who}
          onChange={setWho}
          options={[
            { value: "one", label: t("onePlayer") },
            { value: "team", label: t("aTeam") },
          ]}
        />
        <Button variant="primary" size="lg" onClick={() => setOpen(true)}>
          🎡 {t("spinOrChoose")}
        </Button>
        <p className="t-caption text-ink-muted">{t("forfeitTip")}</p>
      </Card>
      <RecentGames />
      {sections.map(({ kind, items }) => {
        const allOn = items.every((f) => f.on);
        return (
          <section key={kind} className="flex flex-col gap-3">
            <div className="flex min-h-11 items-center justify-between gap-2">
              <h2 className="t-h2">{t(`forfeit_${kind}`)}</h2>
              {items.length > 1 && (
                <Button size="sm" variant="ghost" onClick={() => turn(items.map((f) => f.id), !allOn)}>
                  {t(allOn ? "turnAllOff" : "turnAllOn")}
                </Button>
              )}
            </div>
            {kind === "mine" && (full ? <p className="t-caption text-ink-muted">{t("forfeitsFull")}</p> : <AddForfeit onAdd={add} />)}
            {kind === "mine" && !items.length && <p className="t-caption text-ink-muted">{t("noOwnForfeits")}</p>}
            <ul className="grid gap-2 sm:grid-cols-2">
              {items.map((f) => (
                <li key={f.id} className="flex items-center rounded-md bg-surface-200 shadow-card">
                  <button type="button" role="checkbox" aria-checked={f.on} onClick={() => turn([f.id], !f.on)} className="flex min-h-12 min-w-0 flex-1 items-center gap-3 px-4 py-2 text-start">
                    <span className={cx("flex size-6 shrink-0 items-center justify-center rounded-sm border-2", f.on ? "border-brand bg-brand text-on-brand" : "border-border")}>
                      {f.on && <Check className="size-4" strokeWidth={3} />}
                    </span>
                    <span className={cx("min-w-0 [overflow-wrap:anywhere]", !f.on && "text-ink-muted")}>{f.text}</span>
                  </button>
                  {kind === "mine" && (
                    <IconButton label={`${t("delete")}: ${f.text}`} onClick={() => remove(f.text)}>
                      <X className="size-4" />
                    </IconButton>
                  )}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {open && <ForfeitWheel team={who === "team"} onClose={() => setOpen(false)} />}
    </div>
  );
}
