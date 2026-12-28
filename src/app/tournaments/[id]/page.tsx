"use client";

import { ArrowLeft, Pencil, Play, Trash2, Trophy } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { GameEmblem } from "@/components/bits";
import { ShareCard } from "@/components/share-card";
import { Avatar, Button, Card, EmptyState, IconButton, Modal, RankBadge, SectionTitle, cx, useConfirm } from "@/components/ui";
import { gameName } from "@/lib/games";
import { useLookups, usePlus } from "@/lib/hooks";
import { usePrefs } from "@/lib/store/prefs";
import { useStore } from "@/lib/store/store";
import { championsOf, matchesOf, setResult, startMatch, tableOf, type Match } from "@/lib/tournament";
import type { TournamentEntry } from "@/lib/types";

export default function TournamentPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { db, commit } = useStore();
  const { t, lang, rtl, fmtDate } = usePrefs();
  const { games, players } = useLookups();
  const plus = usePlus();
  const confirm = useConfirm();
  const [setting, setSetting] = useState<Match | null>(null);
  const [card, setCard] = useState(false);
  const x = db.tournaments.find((y) => y.id === id);
  if (!x) return <EmptyState title={t("tournamentNotFound")} action={<Button href="/tournaments">{t("navTournaments")}</Button>} />;

  const game = games.get(x.game_id ?? "");
  const matches = matchesOf(x, db);
  const champs = championsOf(x, matches);
  const last = Math.max(...matches.map((m) => m.round));
  const league = x.format === "league";
  const table = league ? tableOf(x, matches) : [];
  const people = champs.flatMap((c) => c.playerIds.map((p) => players.get(p))).filter((p) => !!p);

  const roundName = (r: number) =>
    league ? t("roundN", { n: r + 1 }) : r === last ? t("final") : r === last - 1 ? t("semiFinal") : r === last - 2 ? t("quarterFinal") : t("roundN", { n: r + 1 });
  const play = (m: Match) => {
    if (m.sessionId && m.playing) return router.push(`/play/${m.sessionId}`);
    if (plus.isLocked(game)) return router.push("/plus");
    let sid = "";
    commit((d) => {
      const r = startMatch(d, x, m);
      if (!r) return d;
      sid = r.id;
      return r.db;
    });
    if (sid) router.push(`/play/${sid}`);
  };
  const decide = (winner: string | null) => {
    const m = setting!;
    commit((d) => setResult(d, x.id, m.key, winner ? { ...(m.sessionId && { sessionId: m.sessionId }), winner } : null));
    setSetting(null);
  };
  const side = (m: Match, e: TournamentEntry | null) => {
    const won = !!e && m.winner === e.id;
    return (
      <div className={cx("flex min-h-11 items-center gap-2 rounded-md px-2", won && "bg-brand-soft", e && m.winner && !won && m.winner !== "draw" && "opacity-55")}>
        {e ? (
          <>
            <span className="flex -space-x-2 rtl:space-x-reverse">
              {e.playerIds.map((p) => (
                <Avatar key={p} player={players.get(p)} size={28} />
              ))}
            </span>
            <span className="min-w-0 flex-1 truncate t-label">{e.name}</span>
            {won && <Trophy className="size-4 shrink-0 text-accent" />}
          </>
        ) : (
          <span className="t-caption text-ink-muted">{m.bye ? t("bye") : t("waiting")}</span>
        )}
      </div>
    );
  };
  const match = (m: Match) => (
    <div key={m.key} className="rounded-lg bg-surface-200 p-2 shadow-card">
      {side(m, m.a)}
      {side(m, m.b)}
      {!m.bye && m.a && m.b && (
        <div className="mt-1 flex items-center gap-1 border-t border-divider pt-1">
          {m.winner ? (
            <span className="flex-1 px-2 t-caption text-ink-muted">
              {m.winner === "draw" ? t(league ? "draw" : "drawDecide") : t("completed")}
            </span>
          ) : null}
          {(!m.winner || (m.winner === "draw" && !league)) && game && (
            <Button size="sm" variant="primary" className="flex-1" icon={<Play className="size-4" />} onClick={() => play(m)}>
              {t(m.playing ? "resume" : m.winner ? "playAgain" : "play")}
            </Button>
          )}
          <IconButton label={t("setResult")} onClick={() => setSetting(m)}>
            <Pencil className="size-4" />
          </IconButton>
        </div>
      )}
    </div>
  );
  const rounds = Array.from({ length: last + 1 }, (_, r) => matches.filter((m) => m.round === r));

  return (
    <div className="flex flex-col gap-6">
      <Button variant="ghost" size="sm" className="self-start" href="/tournaments" icon={<ArrowLeft className="size-4 rtl:rotate-180" />}>
        {t("navTournaments")}
      </Button>
      <header className="flex items-center gap-4">
        <GameEmblem game={game} size="lg" />
        <div className="min-w-0 flex-1">
          <h1 className="t-h1 [overflow-wrap:anywhere]">{x.name}</h1>
          <p className="t-caption text-ink-muted">
            {game && `${gameName(game, lang)} · `}
            {t(x.format)} · {fmtDate(x.created_at)}
          </p>
        </div>
        <IconButton
          label={t("delete")}
          tone="danger"
          onClick={async () => {
            if (!(await confirm({ title: t("deleteTournamentQ"), body: t("deleteTournamentBody"), danger: true, confirmLabel: t("delete") }))) return;
            commit((d) => ({ ...d, tournaments: d.tournaments.filter((y) => y.id !== x.id) }));
            router.push("/tournaments");
          }}
        >
          <Trash2 className="size-5" />
        </IconButton>
      </header>

      {champs.length > 0 && (
        <section className="relative overflow-hidden rounded-lg bg-brand-deep px-5 py-8 text-center text-on-brand-deep shadow-raised anim-rise">
          <div className="hero-glow" />
          <div className="relative flex flex-col items-center gap-3">
            <Trophy className="size-12 text-accent" />
            <div className="flex -space-x-3 rtl:space-x-reverse">
              {people.slice(0, 4).map((p) => (
                <Avatar key={p.id} player={p} size={72} ring />
              ))}
            </div>
            <h2 className="t-display [overflow-wrap:anywhere]">{champs.map((c) => c.name).join(" · ")}</h2>
            <p>{t(champs.length > 1 ? "sharedTitle" : "tournamentChampion")}</p>
            <Button variant="accent" onClick={() => setCard(true)}>
              {t("winnerCard")}
            </Button>
          </div>
        </section>
      )}

      {league && (
        <Card>
          <SectionTitle sub={t("tableSub")}>{t("table")}</SectionTitle>
          <table className="w-full">
            <thead>
              <tr className="t-caption text-ink-muted">
                <th />
                <th />
                {(["shortPlayed", "shortWon", "shortDrawn", "shortLost"] as const).map((k) => (
                  <th key={k} className="w-10 py-1 text-center font-normal">
                    {t(k)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.map((r) => (
                <tr key={r.entry.id} className="border-t border-divider">
                  <td className="w-10 py-2">
                    <RankBadge rank={r.rank} size={28} />
                  </td>
                  <td className="max-w-0 truncate px-2 t-label">{r.entry.name}</td>
                  {[r.played, r.wins, r.draws, r.losses].map((n, i) => (
                    <td key={i} className={cx("text-center num", i === 1 ? "font-semibold" : "text-ink-muted")}>
                      {n}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {league ? (
        rounds.map((ms, r) => (
          <section key={r}>
            <h2 className="mb-3 t-h2">{roundName(r)}</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{ms.map(match)}</div>
          </section>
        ))
      ) : (
        <div className="-mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-4 sm:mx-0 sm:px-0">
          {rounds.map((ms, r) => (
            <section key={r} className="flex w-64 shrink-0 snap-start flex-col">
              <h2 className="mb-3 text-center t-label text-ink-muted">{roundName(r)}</h2>
              <div className="flex flex-1 flex-col justify-around gap-3">{ms.map(match)}</div>
            </section>
          ))}
        </div>
      )}

      {setting && (
        <Modal open onClose={() => setSetting(null)} title={t("setResult")}>
          <div className="flex flex-col gap-2">
            <p className="mb-2 text-ink-muted">{t("setResultSub")}</p>
            {[setting.a!, setting.b!].map((e) => (
              <Button key={e.id} size="lg" variant={setting.winner === e.id ? "primary" : "secondary"} onClick={() => decide(e.id)}>
                {t("wonBy", { n: e.name })}
              </Button>
            ))}
            {league && (
              <Button size="lg" variant={setting.winner === "draw" ? "primary" : "secondary"} onClick={() => decide("draw")}>
                {t("draw")}
              </Button>
            )}
            {setting.winner && (
              <Button variant="ghost" onClick={() => decide(null)}>
                {t("clearResult")}
              </Button>
            )}
          </div>
        </Modal>
      )}
      {card && (
        <ShareCard
          title={t("winnerCard")}
          fileName="game-night-champion.png"
          onClose={() => setCard(false)}
          spec={{
            kicker: x.name,
            title: champs.map((c) => c.name).join(" · "),
            sub: t(champs.length > 1 ? "sharedTitle" : "tournamentChampion"),
            people: people.map((p) => ({ name: p.name, avatar: p.avatar })),
            crown: true,
            rows: league ? table.slice(0, 5).map((r) => ({ label: `${r.rank}. ${r.entry.name}`, value: `${r.wins} ${t("wins")}` })) : [],
            footer: `${game ? `${gameName(game, lang)} · ` : ""}${fmtDate(x.created_at)} · Game Night`,
            rtl,
          }}
        />
      )}
    </div>
  );
}
