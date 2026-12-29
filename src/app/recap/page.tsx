"use client";

import { ChevronLeft, ChevronRight, Clock, Crown, Dices, Flame, Image as ImageIcon, Zap } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { GameEmblem } from "@/components/bits";
import { ShareCard } from "@/components/share-card";
import { Avatar, Button, Card, EmptyState, IconButton, Loader, PageHeader, RankBadge, SectionTitle, Segmented, cx } from "@/components/ui";
import { gameName } from "@/lib/games";
import { useLookups } from "@/lib/hooks";
import { nights, personal, recap, years, type Recap } from "@/lib/recap";
import type { CardSpec } from "@/lib/share-card";
import { pct } from "@/lib/stats";
import { supabase } from "@/lib/store/adapters";
import { usePrefs } from "@/lib/store/prefs";
import { useStore } from "@/lib/store/store";
import type { ID } from "@/lib/types";

export default function RecapPage() {
  return (
    <Suspense fallback={<Loader />}>
      <RecapView />
    </Suspense>
  );
}

function RecapView() {
  const wanted = useSearchParams().get("night"); // from search
  const { db } = useStore();
  const { t } = usePrefs();
  const [view, setView] = useState<"night" | "year">("night");
  const [at, setAt] = useState(() => Math.max(0, wanted ? nights(db).indexOf(wanted) : 0));
  const list = useMemo(() => (view === "night" ? nights(db) : years(db)), [db, view]);
  const period = list[Math.min(at, list.length - 1)];
  const data = useMemo(() => (period ? recap(db, period) : null), [db, period]);
  if (!data) return <EmptyState title={t("noRecap")} body={t("noRecapBody")} action={<Button variant="primary" href="/play/new">{t("quickStart")}</Button>} />;
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <PageHeader title={t("navRecap")} sub={t("recapSub")} />
      <Segmented
        className="self-start"
        value={view}
        onChange={(v) => {
          setView(v);
          setAt(0);
        }}
        options={[
          { value: "night", label: t("nightRecap") },
          { value: "year", label: t("yearRecap") },
        ]}
      />
      <Period period={period} older={at < list.length - 1 ? () => setAt(at + 1) : null} newer={at > 0 ? () => setAt(at - 1) : null} />
      {view === "night" ? <Night key={period} night={period} data={data} /> : <Year key={period} year={period} data={data} />}
    </div>
  );
}

/** Night keys are plain dates; noon keeps them on the same day in every timezone. */
const noon = (night: string) => new Date(`${night}T12:00:00`).toISOString();

function Period({ period, older, newer }: { period: string; older: (() => void) | null; newer: (() => void) | null }) {
  const { t, fmtDate } = usePrefs();
  return (
    <div className="flex items-center justify-between gap-2">
      <IconButton label={t("older")} disabled={!older} className={cx(!older && "invisible")} onClick={() => older?.()}>
        <ChevronLeft className="size-6 rtl:rotate-180" />
      </IconButton>
      <h2 className="text-center t-h2">
        {period.length === 4 ? period : fmtDate(noon(period), { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
      </h2>
      <IconButton label={t("newer")} disabled={!newer} className={cx(!newer && "invisible")} onClick={() => newer?.()}>
        <ChevronRight className="size-6 rtl:rotate-180" />
      </IconButton>
    </div>
  );
}

function useNames() {
  const { players, games } = useLookups();
  const { lang, t, fmtNum } = usePrefs();
  return {
    players,
    games,
    name: (id: ID) => players.get(id)?.nickname || players.get(id)?.name || "?",
    game: (id: ID | undefined) => (id && games.get(id) ? gameName(games.get(id)!, lang) : ""),
    time: (m: number) => (m < 60 ? t("minutes", { n: m }) : t("hoursMinutes", { h: fmtNum(Math.floor(m / 60)), m: m % 60 })),
    people: (ids: ID[]) => ids.flatMap((id) => (players.get(id) ? [{ name: players.get(id)!.name, avatar: players.get(id)!.avatar }] : [])),
  };
}

function Night({ night, data }: { night: string; data: Recap }) {
  const { backend } = useStore();
  const { t, rtl, fmtNum, fmtDate } = usePrefs();
  const { players, games, name, game, time, people } = useNames();
  const [card, setCard] = useState(false);
  const [photos, setPhotos] = useState<{ session_id: string; photo: string }[]>([]);
  const ids = data.sessions.map((s) => s.id).join();
  useEffect(() => {
    if (backend !== "supabase") return;
    let alive = true;
    supabase()
      .from("session_photos")
      .select("session_id,photo")
      .in("session_id", ids.split(","))
      .then(({ data: rows }) => alive && setPhotos(rows ?? []));
    return () => {
      alive = false;
    };
  }, [backend, ids]);

  const facts = [
    data.biggest && { icon: Zap, label: t("biggestWin"), value: data.biggest.name, sub: `${t("byPoints", { n: fmtNum(data.biggest.margin) })} · ${game(data.biggest.session.game_id)}`, id: data.biggest.session.id },
    data.longest && { icon: Clock, label: t("longestGame"), value: time(data.longest.minutes), sub: game(data.longest.session.game_id), id: data.longest.session.id },
  ].filter((f) => !!f);
  const top = data.top;
  const spec: CardSpec = {
    kicker: fmtDate(noon(night), { weekday: "long", day: "numeric", month: "long", year: "numeric" }),
    title: top ? top.playerIds.map(name).join(" · ") : t("nightRecap"),
    sub: top ? `${t("starOfNight")} · ${t("winsCount", { n: top.wins })}` : undefined,
    people: top ? people(top.playerIds) : [],
    crown: !!top,
    rows: [
      { label: t("gamesPlayed"), value: fmtNum(data.sessions.length) },
      ...facts.map((f) => ({ label: f.label, value: f.id === data.biggest?.session.id && f.icon === Zap ? `${f.value} (+${fmtNum(data.biggest.margin)})` : f.value })),
      ...(data.games[0] ? [{ label: t("mostPlayed"), value: game(data.games[0].gameId) }] : []),
    ],
    footer: "Game Night · قيم نايت",
    rtl,
  };
  return (
    <>
      <section className="relative overflow-hidden rounded-lg bg-brand-deep px-5 py-8 text-center text-on-brand-deep shadow-raised">
        <div className="hero-glow" />
        <div className="relative flex flex-col items-center gap-3">
          {top ? (
            <>
              <Crown className="size-10 fill-accent text-accent" />
              <div className="flex -space-x-3 rtl:space-x-reverse">
                {top.playerIds.slice(0, 4).map((p) => (
                  <Avatar key={p} player={players.get(p)} size={80} ring />
                ))}
              </div>
              <h3 className="t-display [overflow-wrap:anywhere]">{top.playerIds.map(name).join(" · ")}</h3>
              <p>
                {t("starOfNight")} · {t("winsCount", { n: top.wins })}
              </p>
            </>
          ) : (
            <h3 className="t-h1">{t("noWinnerNight")}</h3>
          )}
          <Button variant="accent" icon={<ImageIcon className="size-4" />} onClick={() => setCard(true)}>
            {t("shareRecap")}
          </Button>
        </div>
      </section>
      {facts.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {facts.map((f) => (
            <Link key={f.label} href={`/history/${f.id}`} className="flex items-center gap-4 rounded-lg bg-surface-200 p-4 shadow-card">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-md bg-brand-soft text-brand">
                <f.icon className="size-5" />
              </span>
              <span className="min-w-0">
                <span className="block t-caption text-ink-muted">{f.label}</span>
                <span className="block truncate t-h2">{f.value}</span>
                <span className="block truncate t-caption text-ink-muted">{f.sub}</span>
              </span>
            </Link>
          ))}
        </div>
      )}
      <Card>
        <SectionTitle>{t("gamesPlayed")}</SectionTitle>
        <div className="flex flex-wrap gap-4">
          {data.games.map((g) => (
            <div key={g.gameId} className="flex items-center gap-3">
              <GameEmblem game={games.get(g.gameId)} size="sm" />
              <span className="t-label">
                {game(g.gameId)} <bdi className="num text-ink-muted">×{g.count}</bdi>
              </span>
            </div>
          ))}
        </div>
      </Card>
      <Ranking data={data} />
      {photos.length > 0 && (
        <section>
          <SectionTitle>{t("nightPhoto")}</SectionTitle>
          <div className="grid gap-3 sm:grid-cols-2">
            {photos.map((p) => (
              // eslint-disable-next-line @next/next/no-img-element -- stored as data, nothing to optimise
              <img key={p.session_id} src={p.photo} alt={t("nightPhoto")} className="w-full rounded-lg object-cover" />
            ))}
          </div>
        </section>
      )}
      {card && <ShareCard spec={spec} title={t("nightRecap")} fileName={`game-night-${night}.png`} onClose={() => setCard(false)} />}
    </>
  );
}

function Ranking({ data }: { data: Recap }) {
  const { t } = usePrefs();
  const { players, name } = useNames();
  return (
    <Card>
      <SectionTitle>{t("winsTable")}</SectionTitle>
      <ol className="flex flex-col gap-2">
        {data.ranking.slice(0, 10).map((r) => (
          <li key={r.playerId} className="flex items-center gap-3">
            <RankBadge rank={1 + data.ranking.filter((x) => x.wins > r.wins).length} size={28} />
            <Avatar player={players.get(r.playerId)} size={32} />
            <span className="min-w-0 flex-1 truncate t-label">{name(r.playerId)}</span>
            <span className="t-caption text-ink-muted">{t("winsOfGames", { w: r.wins, g: r.games })}</span>
          </li>
        ))}
      </ol>
    </Card>
  );
}

function Year({ year, data }: { year: string; data: Recap }) {
  const { db, userId } = useStore();
  const { t, rtl, fmtNum } = usePrefs();
  const { players, games, name, game, time, people } = useNames();
  const [at, setAt] = useState(0);
  const [card, setCard] = useState(false);
  const me = userId ? db.players.find((p) => p.account_id === userId) : undefined;
  const mine = useMemo(() => (me ? personal(db, year, me.id) : null), [db, year, me]);
  const fav = data.games[0];
  const top = data.top;

  const slides: { kicker: string; art: React.ReactNode; big: string; sub: string }[] = [
    { kicker: t("yearIntro", { y: year }), art: <Dices className="size-16 text-accent" />, big: fmtNum(data.sessions.length), sub: t("yearGames", { n: fmtNum(data.nights) }) },
  ];
  if (fav) slides.push({ kicker: t("yearFavourite"), art: <GameEmblem game={games.get(fav.gameId)} size="xl" />, big: game(fav.gameId), sub: t("timesPlayed", { n: fmtNum(fav.count) }) });
  if (data.minutes) slides.push({ kicker: t("yearTime"), art: <Clock className="size-16 text-accent" />, big: time(data.minutes), sub: t("yearTimeSub") });
  if (me && mine?.games) {
    slides.push({
      kicker: t("yearYou"),
      art: <Avatar player={me} size={96} ring />,
      big: t("winsCount", { n: mine.wins }),
      sub: t("yearYouSub", { g: mine.games, p: pct((mine.wins / mine.games) * 100) }),
    });
    if (mine.streak > 1) slides.push({ kicker: t("yearStreak"), art: <Flame className="size-16 text-accent" />, big: fmtNum(mine.streak), sub: t("yearStreakSub") });
    if (mine.partner) slides.push({ kicker: t("yearPartner"), art: <Avatar player={players.get(mine.partner.playerId)} size={96} ring />, big: name(mine.partner.playerId), sub: t("yearPartnerSub", { n: mine.partner.games }) });
    if (mine.rival) slides.push({ kicker: t("yearRival"), art: <Avatar player={players.get(mine.rival.playerId)} size={96} ring />, big: name(mine.rival.playerId), sub: t("yearRivalSub", { n: mine.rival.losses }) });
  }
  if (top)
    slides.push({
      kicker: t("yearChampion"),
      art: (
        <span className="flex -space-x-3 rtl:space-x-reverse">
          {top.playerIds.slice(0, 4).map((p) => (
            <Avatar key={p} player={players.get(p)} size={96} ring />
          ))}
        </span>
      ),
      big: top.playerIds.map(name).join(" · "),
      sub: t("winsCount", { n: top.wins }),
    });
  const s = slides[at];
  const lastOne = at === slides.length - 1;
  const spec: CardSpec = {
    kicker: t("yearIntro", { y: year }),
    title: me && mine?.games ? me.name : top ? top.playerIds.map(name).join(" · ") : year,
    sub: me && mine?.games ? `${t("winsCount", { n: mine.wins })} ` + t("yearYouSub", { g: mine.games, p: pct((mine.wins / mine.games) * 100) }) : t("yearChampion"),
    people: me && mine?.games ? people([me.id]) : top ? people(top.playerIds) : [],
    rows: [
      { label: t("gamesPlayed"), value: fmtNum(data.sessions.length) },
      ...(data.minutes ? [{ label: t("yearTime"), value: time(data.minutes) }] : []),
      ...(fav ? [{ label: t("yearFavourite"), value: game(fav.gameId) }] : []),
      ...(mine && mine.streak > 1 ? [{ label: t("yearStreak"), value: fmtNum(mine.streak) }] : []),
      ...(mine?.partner ? [{ label: t("yearPartner"), value: name(mine.partner.playerId) }] : []),
      ...(mine?.rival ? [{ label: t("yearRival"), value: name(mine.rival.playerId) }] : []),
      ...(top ? [{ label: t("yearChampion"), value: top.playerIds.map(name).join(" · ") }] : []),
    ],
    footer: "Game Night · قيم نايت",
    rtl,
  };
  return (
    <>
      <section className="relative flex min-h-[460px] flex-col overflow-hidden rounded-lg bg-brand-deep p-5 text-center text-on-brand-deep shadow-raised">
        <div className="hero-glow" />
        <div className="relative flex gap-1.5" aria-label={`${at + 1} / ${slides.length}`} role="img">
          {slides.map((_, i) => (
            <span key={i} className={cx("h-1 flex-1 rounded-full transition-colors", i <= at ? "bg-accent" : "bg-white/20")} />
          ))}
        </div>
        <div key={at} aria-live="polite" className="relative flex flex-1 flex-col items-center justify-center gap-5 py-8 anim-rise">
          <p className="text-lg opacity-90">{s.kicker}</p>
          {s.art}
          <p className="text-[clamp(40px,9vw,76px)] font-semibold leading-tight [overflow-wrap:anywhere]">{s.big}</p>
          <p className="opacity-90">{s.sub}</p>
        </div>
        <div className="relative flex items-center justify-between gap-2">
          <Button disabled={!at} className={cx(!at && "invisible")} onClick={() => setAt(at - 1)}>
            {t("back")}
          </Button>
          {lastOne ? (
            <Button variant="accent" icon={<ImageIcon className="size-4" />} onClick={() => setCard(true)}>
              {t("shareRecap")}
            </Button>
          ) : (
            <Button variant="accent" onClick={() => setAt(at + 1)}>
              {t("next")}
            </Button>
          )}
        </div>
      </section>
      <p className="text-center t-caption text-ink-muted">{t("recapScope")}</p>
      <Ranking data={data} />
      {card && <ShareCard spec={spec} title={t("yearRecap")} fileName={`game-night-${year}.png`} onClose={() => setCard(false)} />}
    </>
  );
}
