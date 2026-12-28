"use client";

import { ChevronRight, Crown, Play } from "lucide-react";
import Link from "next/link";
import { useLookups } from "@/lib/hooks";
import { usePrefs } from "@/lib/store/prefs";
import type { Session } from "@/lib/types";
import { GameName, GameTile3D } from "./bits";
import { Avatar, DemoTag, cx } from "./ui";

export function SessionCard({ session, compact }: { session: Session; compact?: boolean }) {
  const { t, fmtDate, fmtNum, lang } = usePrefs();
  const { games, groups, players, summaries } = useLookups();
  const game = games.get(session.game_id);
  const group = session.group_id ? groups.get(session.group_id) : undefined;
  const sum = summaries.get(session.id);
  if (!sum) return null;
  const chess = game?.engine === "chess";
  const done = session.status === "completed";
  const ranked = [...sum.entrants].sort((a, b) => (sum.placements[a.id] ?? 9) - (sum.placements[b.id] ?? 9));
  const href = done ? `/history/${session.id}` : `/play/${session.id}`;
  const isDraw = done && sum.winners.length > 1;

  return (
    <Link
      href={href}
      className="group block rounded-lg bg-surface-200 p-4 shadow-card transition-transform hover:-translate-y-0.5 sm:p-5"
    >
      <div className="flex items-start gap-3">
        <GameTile3D icon={game?.icon ?? "dice"} size="sm" tone="soft" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <GameName game={game} className="t-label" />
            {!done && (
              <span className="inline-flex items-center gap-1 rounded-sm bg-brand px-2 py-px text-[11px] font-medium text-on-brand">
                <Play className="size-3" /> {t("inProgress")}
              </span>
            )}
            {session.is_demo && <DemoTag />}
          </div>
          <div className="t-caption text-ink-muted mt-0.5">
            {fmtDate(session.started_at, { weekday: "short", day: "numeric", month: "short" })}
            {" · "}
            {fmtDate(session.started_at, { hour: "numeric", minute: "2-digit" })}
            {group && ` · ${group.name}`}
            {!chess && sum.roundCount > 0 && ` · ${sum.roundCount} ${t("rounds")}`}
          </div>
        </div>
        <ChevronRight className="size-5 text-ink-muted rtl:rotate-180 transition-transform group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5" />
      </div>

      {!compact && (
        <ul className="mt-4 flex flex-col gap-1.5">
          {ranked.map((e) => {
            const won = done && sum.winners.includes(e.id) && !isDraw;
            const label =
              e.kind === "team" ? `${e.name}` : players.get(e.id)?.nickname || players.get(e.id)?.name || e.name;
            return (
              <li
                key={e.id}
                className={cx(
                  "flex min-h-10 items-center gap-2.5 rounded-md px-2.5",
                  won ? "bg-brand-soft" : "bg-transparent",
                )}
              >
                {won ? (
                  <span className="flex size-6 items-center justify-center rounded-full bg-accent text-accent-ink">
                    <Crown className="size-3.5" />
                  </span>
                ) : (
                  <span className="size-6" />
                )}
                <span className="flex -space-x-1.5 rtl:space-x-reverse">
                  {e.playerIds.slice(0, 3).map((pid) => (
                    <Avatar key={pid} player={players.get(pid)} size={24} className="ring-2 ring-surface-200" />
                  ))}
                </span>
                <span className="min-w-0 flex-1 truncate t-label">
                  {label}
                  {e.kind === "team" && (
                    <span className="text-ink-muted font-normal">
                      {" · "}
                      {e.playerIds.map((pid) => players.get(pid)?.nickname || players.get(pid)?.name).join(lang === "ar" ? "، " : ", ")}
                    </span>
                  )}
                </span>
                {chess ? (
                  done && (
                    <span className="t-caption text-ink-muted">
                      {isDraw ? t("draw") : won ? t("win") : t("loss")}
                    </span>
                  )
                ) : (
                  <span className={cx("num text-[17px]", won ? "text-ink font-semibold" : "text-ink-muted")}>
                    {fmtNum(sum.totals[e.id] ?? 0)}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Link>
  );
}
