"use client";

import { ArrowUpRight, CalendarDays, Check, Crown, Flame, Play, Plus, Sparkles, Trophy } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { GameEmblem, GameName, GameTile3D, PlusTag } from "@/components/bits";
import { FriendRequests } from "@/components/friends";
import { EVENT_TIME } from "@/components/invites";
import { LeaderboardList } from "@/components/leaderboard";
import { SessionCard } from "@/components/session-card";
import { Avatar, Button, Card, SectionTitle, cx } from "@/components/ui";
import { SearchBar } from "@/components/search-bar";
import { gameKind, gameName } from "@/lib/games";
import { useLookups, usePlus } from "@/lib/hooks";
import { usePrefs } from "@/lib/store/prefs";
import { useStore } from "@/lib/store/store";
import { leaderboard, pct, sessionDate } from "@/lib/stats";

export default function Dashboard() {
  const { db } = useStore();
  const { t, lang, fmtNum, fmtDate } = usePrefs();
  const plus = usePlus();
  const { players, games, summaries } = useLookups();
  const [nowMs] = useState(() => Date.now());

  const data = useMemo(() => {
    const completed = db.sessions
      .filter((s) => s.status === "completed")
      .sort((a, b) => sessionDate(b).localeCompare(sessionDate(a)));
    const unfinished = db.sessions
      .filter((s) => s.status === "in_progress")
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
    const weekAgo = new Date(nowMs - 7 * 864e5).toISOString();
    const activeGames = db.games.filter((g) => !g.archived_at).sort((a, b) => a.sort - b.sort);
    const champions = activeGames.map((g) => ({ game: g, top: leaderboard(db, { gameId: g.id })[0] })).filter((c) => c.top);
    const lastPlayed = new Map<string, string>();
    for (const s of db.sessions) if (s.started_at > (lastPlayed.get(s.game_id) ?? "")) lastPlayed.set(s.game_id, s.started_at);
    const shelf = [...activeGames].sort((a, b) => (lastPlayed.get(b.id) ?? "").localeCompare(lastPlayed.get(a.id) ?? ""));
    const overall = leaderboard(db);
    const streaks = overall.filter((s) => s.currentStreak >= 2).sort((a, b) => b.currentStreak - a.currentStreak);
    const latestWinners = completed
      .map((s) => {
        const sum = summaries.get(s.id);
        if (!sum || sum.winners.length !== 1) return null;
        const e = sum.entrants.find((x) => x.id === sum.winners[0]);
        return e ? { session: s, entrant: e } : null;
      })
      .filter(Boolean)
      .slice(0, 6) as { session: (typeof completed)[number]; entrant: { id: string; name: string; playerIds: string[]; kind: string } }[];
    return {
      completed,
      unfinished,
      thisWeek: completed.filter((s) => sessionDate(s) >= weekAgo).length,
      champions,
      shelf,
      overall,
      streaks,
      latestWinners,
      activePlayers: db.players.filter((p) => !p.archived_at).length,
      groups: db.groups.filter((g) => !g.archived_at).length,
    };
  }, [db, summaries, nowMs]);

  const fresh = data.completed.length === 0;
  const leader = data.overall[0];
  const nextEvent = db.events
    .filter((e) => Date.parse(e.starts_at) > nowMs - 12 * 3_600_000)
    .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at))[0];
  const leaderP = leader ? players.get(leader.playerId) : undefined;

  return (
    <div className="flex flex-col gap-10">
      <SearchBar />
      {/* Hero: one lit object — the overall champion */}
      <section className="relative overflow-hidden rounded-lg bg-surface-200 px-5 py-8 shadow-card sm:px-10 sm:py-12 anim-rise">
        <div className="hero-glow" />
        <div className="relative grid items-center gap-8 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <p className="t-label text-brand">{t("welcomeBack")}</p>
            <h1 className="t-display mt-2">{t(fresh ? "heroStart" : "heroLine")}</h1>
            <p className="mt-3 max-w-md text-ink-muted">{t(fresh ? "heroStartSub" : "tagline")}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button variant="primary" size="lg" href="/play/new" icon={<Plus className="size-5" />}>
                {t("quickStart")}
              </Button>
              {!fresh && (
                <Button variant="secondary" size="lg" href="/leaderboards">
                  {t("navLeaderboards")}
                </Button>
              )}
            </div>
          </div>
          {leader && leaderP ? (
            <Link
              href={`/players/${leader.playerId}`}
              className="glass relative mx-auto flex w-full max-w-sm flex-col items-center rounded-lg p-6 text-center shadow-glow"
            >
              <span className="absolute end-4 top-4 inline-flex items-center gap-1 rounded-full bg-accent px-2.5 py-1 t-caption font-semibold text-accent-ink">
                <Crown className="size-3.5" /> #1
              </span>
              <Avatar player={leaderP} size={84} ring />
              <div className="t-h2 mt-3">{leaderP.nickname || leaderP.name}</div>
              <div className="t-caption text-ink-muted">{t("overall")}</div>
              <div className="t-score-xl mt-3">{pct(leader.winPct)}</div>
              <div className="t-caption text-ink-muted">{t("winRate")}</div>
              <div className="mt-4 grid w-full grid-cols-3 gap-2 text-center">
                <MiniStat label={t("played")} value={leader.games} />
                <MiniStat label={t("wins")} value={leader.wins} />
                <MiniStat label={t("longestStreak")} value={leader.longestStreak} />
              </div>
            </Link>
          ) : (
            <div className="hidden justify-center gap-5 lg:flex" aria-hidden>
              <GameTile3D icon="cards" size="xl" className="-rotate-12 translate-y-4" />
              <GameTile3D icon="question" size="xl" className="-translate-y-4" />
              <GameTile3D icon="party" size="xl" className="rotate-12 translate-y-4" />
            </div>
          )}
        </div>
        {!fresh && <div className="relative mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: t("registeredPlayers"), value: data.activePlayers, href: "/players" },
            { label: t("gamesPlayed"), value: data.completed.length, href: "/history" },
            { label: t("thisWeek"), value: data.thisWeek, href: "/history" },
            { label: t("activeGroups"), value: data.groups, href: "/groups" },
          ].map((k) => (
            <Link key={k.label} href={k.href} className="glass relative rounded-lg p-4 transition-colors hover:bg-surface-300/40">
              <ArrowUpRight className="absolute end-3 top-3 size-4 text-ink-muted rtl:-scale-x-100" />
              <div className="t-score">{fmtNum(k.value)}</div>
              <div className="t-caption text-ink-muted mt-1">{k.label}</div>
            </Link>
          ))}
        </div>}
      </section>

      <FriendRequests />

      {fresh && data.unfinished.length === 0 && (
        <section>
          <SectionTitle>{t("startSteps")}</SectionTitle>
          <ol className="grid gap-3 sm:grid-cols-3">
            {[
              { label: t("startStep1"), href: "/players", done: data.activePlayers >= 2 },
              { label: t("startStep2"), href: "/play/new", done: false },
              { label: t("startStep3"), href: "/play/new", done: false },
            ].map((s, i) => (
              <li key={s.label}>
                <Link
                  href={s.href}
                  className="flex h-full min-h-16 items-center gap-3 rounded-lg bg-surface-200 p-4 shadow-card transition-transform hover:-translate-y-0.5"
                >
                  <span
                    className={cx(
                      "num flex size-9 shrink-0 items-center justify-center rounded-full font-semibold",
                      s.done ? "bg-accent text-accent-ink" : "bg-brand-soft text-brand",
                    )}
                  >
                    {s.done ? <Check className="size-5" /> : i + 1}
                  </span>
                  <span className="t-label">{s.label}</span>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      )}

      {data.unfinished.length > 0 && (
        <section className="anim-rise">
          <SectionTitle>{t("unfinishedGames")}</SectionTitle>
          <div className="grid gap-3 md:grid-cols-2">
            {data.unfinished.slice(0, 4).map((s) => (
              <Link
                key={s.id}
                href={`/play/${s.id}`}
                className="flex items-center gap-4 rounded-lg border border-brand/50 bg-brand-soft p-4 transition-colors hover:border-brand"
              >
                <GameEmblem game={games.get(s.game_id)} size="md" />
                <span className="min-w-0 flex-1">
                  <GameName game={games.get(s.game_id)} className="block t-label" />
                  <span className="block truncate t-caption text-ink-muted">
                    {summaries
                      .get(s.id)
                      ?.entrants.map((e) => e.name)
                      .join(" · ")}
                  </span>
                  <span className="block t-caption text-ink-muted">
                    {fmtDate(s.started_at, { weekday: "short", hour: "numeric", minute: "2-digit" })}
                  </span>
                </span>
                <span className="inline-flex min-h-11 items-center gap-1.5 rounded-md bg-brand px-4 t-label text-on-brand">
                  <Play className="size-4" /> {t("resume")}
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {nextEvent && (
        <Link href="/invites" className="flex items-center gap-4 rounded-lg bg-surface-200 p-4 shadow-card transition-transform hover:-translate-y-0.5">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-md bg-accent text-accent-ink">
            <CalendarDays className="size-6" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate t-label">{nextEvent.title}</span>
            <span className="block t-caption text-ink-muted">{fmtDate(nextEvent.starts_at, EVENT_TIME)}</span>
          </span>
          <span className="shrink-0 t-label text-brand">{t("nComing", { n: db.event_replies.filter((r) => r.event_id === nextEvent.id && r.answer === "yes").length })}</span>
        </Link>
      )}

      {/* Pick a game and go */}
      <section>
        <SectionTitle sub={t("playSub")} action={<Button size="sm" variant="ghost" href="/games">{t("viewAll")}</Button>}>
          {t("playTitle")}
        </SectionTitle>
        <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-3 pt-1 scrollbar-none sm:mx-0 sm:px-0">
          {data.shelf.map((g) => (
            <Link
              key={g.id}
              href={`/play/new?game=${g.id}`}
              className="flex w-32 shrink-0 snap-start flex-col items-center gap-3 rounded-lg bg-surface-200 px-3 py-5 text-center shadow-card transition-transform hover:-translate-y-0.5"
            >
              <GameEmblem game={g} size="lg" />
              <span className="w-full">
                <span className="line-clamp-2 t-label [overflow-wrap:anywhere]">{gameName(g, lang)}</span>
                <span className="block t-caption text-ink-muted">{t(`kind_${gameKind(g)}`)}</span>
              </span>
              {plus.showTag(g) && <PlusTag className="" />}
            </Link>
          ))}
          <Link
            href="/play/new?add=1"
            className="flex w-32 shrink-0 snap-start flex-col items-center gap-3 rounded-lg border-2 border-dashed border-border/60 px-3 py-5 text-center transition-colors hover:border-brand"
          >
            <span className="flex size-14 items-center justify-center rounded-md bg-brand-soft text-brand">
              <Plus className="size-7" />
            </span>
            <span>
              <span className="block t-label">{t("anotherGame")}</span>
              <span className="block t-caption text-ink-muted">{t("anotherGameSub")}</span>
            </span>
          </Link>
        </div>
      </section>

      {data.latestWinners.length > 0 && (
        <section className="grid gap-3 sm:grid-cols-2">
          {([
            ["/recap", Sparkles, "navRecap", "recapSub"],
            ["/tournaments", Trophy, "navTournaments", "tournamentsSub"],
          ] as const).map(([href, Icon, title, sub]) => (
            <Link key={href} href={href} className="flex items-center gap-4 rounded-lg bg-surface-200 p-4 shadow-card transition-transform hover:-translate-y-0.5">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-md bg-brand-deep text-accent">
                <Icon className="size-6" />
              </span>
              <span className="min-w-0">
                <span className="block t-label">{t(title)}</span>
                <span className="block t-caption text-ink-muted">{t(sub)}</span>
              </span>
            </Link>
          ))}
        </section>
      )}

      {/* Who's the champion? */}
      {data.champions.length > 0 && <section>
        <SectionTitle sub={t("championsSub")}>{t("championsTitle")}</SectionTitle>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {data.champions.map(({ game, top }, i) => {
            const p = top ? players.get(top.playerId) : undefined;
            return (
              <Link
                key={game.id}
                href={`/leaderboards?game=${game.id}`}
                className="anim-rise flex flex-col rounded-lg bg-surface-200 p-4 shadow-card transition-transform hover:-translate-y-0.5"
                style={{ animationDelay: `${i * 40}ms` }}
              >
                <div className="flex items-center gap-3 text-ink-muted">
                  <GameEmblem game={game} size="sm" />
                  <GameName game={game} className="t-label text-ink" />
                </div>
                {top && p ? (
                  <div className="mt-4 flex items-center gap-3">
                    <Avatar player={p} size={44} ring />
                    <div className="min-w-0">
                      <div className="truncate t-label">{p.nickname || p.name}</div>
                      <div className="t-caption text-ink-muted">
                        {top.wins} {t("wins").toLowerCase()} · {pct(top.winPct)}
                      </div>
                    </div>
                    <Crown className="ms-auto size-5 shrink-0 text-accent" />
                  </div>
                ) : (
                  <div className="mt-4 t-caption text-ink-muted">{t("noChampion")}</div>
                )}
              </Link>
            );
          })}
        </div>
      </section>}

      {data.latestWinners.length > 0 && (
        <section>
          <SectionTitle>{t("latestWinners")}</SectionTitle>
          <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 scrollbar-none sm:mx-0 sm:px-0">
            {data.latestWinners.map(({ session, entrant }) => (
              <Link
                key={session.id}
                href={`/history/${session.id}`}
                className="flex min-w-[220px] snap-start items-center gap-3 rounded-lg bg-surface-200 p-3 shadow-card"
              >
                <span className="flex -space-x-2 rtl:space-x-reverse">
                  {entrant.playerIds.slice(0, 3).map((pid) => (
                    <Avatar key={pid} player={players.get(pid)} size={36} className="ring-2 ring-surface-200" />
                  ))}
                </span>
                <span className="min-w-0">
                  <span className="block truncate t-label">
                    {entrant.kind === "team"
                      ? entrant.playerIds.map((pid) => players.get(pid)?.nickname || players.get(pid)?.name).join(" & ")
                      : entrant.name}
                  </span>
                  <span className="block truncate t-caption text-ink-muted">
                    <GameName game={games.get(session.game_id)} /> · {fmtDate(sessionDate(session), { day: "numeric", month: "short" })}
                  </span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {!fresh && <div className="grid gap-10 lg:grid-cols-[1.25fr_1fr]">
        <section>
          <SectionTitle action={<Button size="sm" variant="ghost" href="/history">{t("viewAll")}</Button>}>{t("recentGames")}</SectionTitle>
          <div className="flex flex-col gap-3">
            {data.completed.slice(0, 5).map((s) => (
              <SessionCard key={s.id} session={s} />
            ))}
          </div>
        </section>
        <div className="flex flex-col gap-10">
          <section>
            <SectionTitle action={<Button size="sm" variant="ghost" href="/leaderboards">{t("viewAll")}</Button>}>{t("topPlayers")}</SectionTitle>
            <Card className="p-2 sm:p-3">
              <LeaderboardList rows={data.overall} limit={5} />
            </Card>
          </section>
          <section>
            <SectionTitle>{t("hotStreaks")}</SectionTitle>
            {data.streaks.length ? (
              <div className="flex flex-col gap-2">
                {data.streaks.slice(0, 4).map((s) => {
                  const p = players.get(s.playerId);
                  return (
                    <Link
                      key={s.playerId}
                      href={`/players/${s.playerId}`}
                      className="flex min-h-14 items-center gap-3 rounded-md bg-surface-200 px-3 py-2 shadow-card"
                    >
                      <Avatar player={p} size={36} />
                      <span className="flex-1 truncate t-label">{p?.nickname || p?.name}</span>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1 text-accent-ink">
                        <Flame className="size-4" />
                        <span className="num font-semibold">{s.currentStreak}</span>
                        <span className="t-caption">{t("inARow")}</span>
                      </span>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <p className="text-ink-muted">{t("noStreaks")}</p>
            )}
          </section>
        </div>
      </div>}
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-md bg-surface-300/50 px-2 py-2">
      <div className="num text-lg font-medium">{value}</div>
      <div className="truncate text-[11px] leading-4 text-ink-muted">{label}</div>
    </div>
  );
}
