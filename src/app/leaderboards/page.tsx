"use client";

import { Crown } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { GameIcon, GameName } from "@/components/bits";
import { LeaderboardList } from "@/components/leaderboard";
import { Avatar, Card, Loader, PageHeader, Segmented, Select, WL } from "@/components/ui";
import { usePrefs } from "@/lib/store/prefs";
import { useStore } from "@/lib/store/store";
import { leaderboard, pct } from "@/lib/stats";

export default function LeaderboardsPage() {
  return (
    <Suspense fallback={<Loader />}>
      <Boards />
    </Suspense>
  );
}

function Boards() {
  const { db } = useStore();
  const { t } = usePrefs();
  const params = useSearchParams();
  const [gameId, setGameId] = useState(params.get("game") ?? "all");
  const [groupId, setGroupId] = useState(params.get("group") ?? "");
  const [period, setPeriod] = useState<"all" | "month" | "year">("all");

  const since = useMemo(() => {
    const d = new Date();
    if (period === "month") return new Date(d.getFullYear(), d.getMonth(), 1).toISOString();
    if (period === "year") return new Date(d.getFullYear(), 0, 1).toISOString();
    return null;
  }, [period]);

  const rows = useMemo(
    () => leaderboard(db, { gameId: gameId === "all" ? null : gameId, groupId: groupId || null, since }),
    [db, gameId, groupId, since],
  );
  const podium = rows.slice(0, 3);
  const games = db.games.filter((g) => !g.archived_at).sort((a, b) => a.sort - b.sort);
  const players = new Map(db.players.map((p) => [p.id, p]));

  return (
    <>
      <PageHeader title={t("leaderboardsTitle")} sub={t("leaderboardsSub")} />
      <div className="mb-6 flex flex-col gap-3">
        <Segmented
          value={gameId}
          onChange={setGameId}
          options={[
            { value: "all", label: t("overall") },
            ...games.map((g) => ({
              value: g.id,
              label: (
                <span className="inline-flex items-center gap-1.5">
                  <GameIcon icon={g.icon} className="size-4" />
                  <GameName game={g} />
                </span>
              ),
            })),
          ]}
        />
        <div className="flex flex-wrap items-center gap-3">
          <Select value={groupId} onChange={(e) => setGroupId(e.target.value)} className="w-auto min-w-48" aria-label={t("group")}>
            <option value="">
              {t("all")} · {t("navGroups")}
            </option>
            {db.groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </Select>
          <Segmented
            value={period}
            onChange={setPeriod}
            options={[
              { value: "all", label: t("allTime") },
              { value: "month", label: t("thisMonth") },
              { value: "year", label: t("thisYear") },
            ]}
          />
        </div>
      </div>

      {podium.length >= 2 && (
        <section className="relative mb-8 overflow-hidden rounded-lg bg-surface-200 px-4 pt-10 shadow-card anim-rise">
          <div className="hero-glow" />
          <div className="relative mx-auto grid max-w-2xl grid-cols-3 items-end gap-2 sm:gap-4">
            {[podium[1], podium[0], podium[2]].map((s, i) => {
              if (!s) return <div key={i} />;
              const p = players.get(s.playerId);
              const place = i === 1 ? 1 : i === 0 ? 2 : 3;
              const h = place === 1 ? "h-36 sm:h-44" : place === 2 ? "h-24 sm:h-32" : "h-16 sm:h-24";
              return (
                <Link key={s.playerId} href={`/players/${s.playerId}`} className="flex flex-col items-center text-center">
                  {place === 1 && <Crown className="mb-1 size-6 text-accent" />}
                  <Avatar player={p} size={place === 1 ? 76 : 56} ring={place === 1} />
                  <div className="mt-2 max-w-full truncate t-label">{p?.nickname || p?.name}</div>
                  <div className="t-caption text-ink-muted num">
                    {pct(s.winPct)} · <WL w={s.wins} l={s.losses} />
                  </div>
                  <div
                    className={`mt-3 flex w-full items-start justify-center rounded-t-md pt-3 ${h} ${
                      place === 1 ? "bg-accent text-accent-ink" : "glass"
                    }`}
                  >
                    <span className="t-score">{place}</span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      <Card className="p-2 sm:p-4">
        <LeaderboardList rows={rows} />
      </Card>
      <p className="mt-3 t-caption text-ink-muted">{t("ratingHelp")}</p>
    </>
  );
}
