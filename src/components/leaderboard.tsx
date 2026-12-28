"use client";

import { Flame } from "lucide-react";
import Link from "next/link";
import { useLookups } from "@/lib/hooks";
import { usePrefs } from "@/lib/store/prefs";
import { pct, type PlayerStats } from "@/lib/stats";
import { Avatar, EmptyState, FormDots, RankBadge, WL, cx } from "./ui";

export function LeaderboardList({
  rows,
  limit,
  highlightFirst = true,
}: {
  rows: PlayerStats[];
  limit?: number;
  highlightFirst?: boolean;
}) {
  const { t, fmtNum } = usePrefs();
  const { players } = useLookups();
  const shown = limit ? rows.slice(0, limit) : rows;
  if (!shown.length) return <EmptyState title={t("noRanking")} />;
  return (
    <ol className="flex flex-col gap-1.5">
      {!limit && (
        <li className="hidden sm:grid grid-cols-[40px_1fr_64px_64px_64px_72px_120px] items-center gap-3 px-3 t-caption text-ink-muted">
          <span>{t("rank")}</span>
          <span>{t("player")}</span>
          <span className="text-end">{t("played")}</span>
          <span className="text-end">{t("wins")}</span>
          <span className="text-end">{t("winRate")}</span>
          <span className="text-end" title={t("ratingHelp")}>
            {t("rating")} ⓘ
          </span>
          <span className="text-end">{t("form")}</span>
        </li>
      )}
      {shown.map((s, i) => {
        const p = players.get(s.playerId);
        const first = highlightFirst && i === 0;
        return (
          <li key={s.playerId} className="anim-rise" style={{ animationDelay: `${Math.min(i, 10) * 30}ms` }}>
            <Link
              href={`/players/${s.playerId}`}
              className={cx(
                "grid min-h-14 items-center gap-3 rounded-md px-3 py-2 transition-colors",
                limit
                  ? "grid-cols-[32px_1fr_auto]"
                  : "grid-cols-[32px_1fr_auto] sm:grid-cols-[40px_1fr_64px_64px_64px_72px_120px]",
                first ? "bg-brand-soft" : i % 2 ? "bg-surface-300/40 hover:bg-surface-300" : "hover:bg-surface-300",
              )}
            >
              <RankBadge rank={i + 1} />
              <span className="flex min-w-0 items-center gap-3">
                <Avatar player={p} size={36} ring={first} />
                <span className="min-w-0">
                  <span className="block truncate t-label">{p?.nickname || p?.name}</span>
                  <span className="block truncate t-caption text-ink-muted">
                    {p?.nickname ? p.name + " · " : ""}
                    <WL w={s.wins} l={s.losses} d={s.draws} />
                    {s.currentStreak >= 2 && (
                      <span className="ms-1.5 inline-flex items-center gap-0.5 text-ink">
                        <Flame className="size-3.5 text-accent" />
                        {s.currentStreak}
                      </span>
                    )}
                  </span>
                </span>
              </span>
              {limit ? (
                <span className="text-end">
                  <span className="block t-score text-[22px]">{pct(s.winPct)}</span>
                  <span className="block t-caption text-ink-muted">
                    {s.games} {t("played").toLowerCase()}
                  </span>
                </span>
              ) : (
                <>
                  <span className="hidden sm:block text-end num">{s.games}</span>
                  <span className="hidden sm:block text-end num">{s.wins}</span>
                  <span className="hidden sm:block text-end num">{pct(s.winPct)}</span>
                  <span className="text-end t-score text-[22px] sm:text-[24px]">{fmtNum(Math.round(s.rating))}</span>
                  <span className="hidden sm:flex justify-end">
                    <FormDots form={s.form} />
                  </span>
                </>
              )}
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
