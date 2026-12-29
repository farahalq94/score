"use client";

import { ArrowLeft, Crown, Image as ImageIcon, Loader2, Pencil, Play, Repeat, Share2, Trash2, Trophy } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { GameEmblem, GameTitle } from "@/components/bits";
import { ForfeitWheel } from "@/components/forfeit";
import { NightPhoto } from "@/components/night-photo";
import { ShareCard } from "@/components/share-card";
import { Avatar, Button, Card, DemoTag, EmptyState, Field, Input, OutcomeBadge, RankBadge, SectionTitle, Textarea, cx, useConfirm } from "@/components/ui";
import { deleteSession, rematch, renameTeam, updateSession } from "@/lib/actions";
import { gameName, roundsSettings } from "@/lib/games";
import { roundRows, summarize } from "@/lib/scoring";
import { usePlus } from "@/lib/hooks";
import { usePrefs } from "@/lib/store/prefs";
import { sharePdf } from "@/lib/share-pdf";
import { useStore } from "@/lib/store/store";

const toLocalInput = (iso: string) => {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
};

export default function HistoryDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const plus = usePlus();
  const { db, commit, toast, backend } = useStore();
  const { t, fmtDate, fmtNum, lang, rtl } = usePrefs();
  const confirm = useConfirm();
  const session = db.sessions.find((s) => s.id === id);
  const game = session && db.games.find((g) => g.id === session.game_id);
  const sum = useMemo(() => (session ? summarize(db, session) : null), [db, session]);
  const rows = useMemo(() => (session && sum ? roundRows(db, session, sum.entrants) : []), [db, session, sum]);
  const [notes, setNotes] = useState(session?.notes ?? "");
  const [editingDate, setEditingDate] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [card, setCard] = useState(false);
  const [wheel, setWheel] = useState(false);
  const pageRef = useRef<HTMLDivElement>(null);

  if (!session || !game || !sum)
    return <EmptyState title={t("sessionNotFound")} action={<Button href="/history">{t("navHistory")}</Button>} />;

  const players = new Map(db.players.map((p) => [p.id, p]));
  const sps = db.session_players.filter((sp) => sp.session_id === id);
  const group = db.groups.find((g) => g.id === session.group_id);
  const chess = game.engine === "chess";
  const done = session.status === "completed";
  const isDraw = sum.winners.length > 1 || (chess && session.result.chess === "draw");
  const winners = sum.entrants.filter((e) => sum.winners.includes(e.id));
  const ranked = [...sum.entrants].sort((a, b) => (sum.placements[a.id] ?? 9) - (sum.placements[b.id] ?? 9));
  const minutes =
    session.completed_at && Math.round((new Date(session.completed_at).getTime() - new Date(session.started_at).getTime()) / 6e4);
  const r = !chess ? roundsSettings(session.settings) : null;

  const onDelete = async () => {
    if (await confirm({ title: t("deleteGameQ"), body: t("deleteGameBody"), confirmLabel: t("delete"), danger: true })) {
      commit((d) => deleteSession(d, id));
      router.push("/history");
    }
  };
  const onSharePdf = async () => {
    if (!pageRef.current || sharing) return;
    setSharing(true);
    try {
      const day = session.started_at.slice(0, 10);
      const res = await sharePdf(pageRef.current, `${game.key}-${day}.pdf`, `${gameName(game, lang)} · ${fmtDate(session.started_at)}`, t("preparingPdf"));
      if (res === "downloaded") toast(t("pdfDownloaded"));
    } catch (e) {
      console.error(e);
      toast(t("pdfFailed"), "error");
    } finally {
      setSharing(false);
    }
  };
  const onRematch = () => {
    if (plus.isLocked(db.games.find((g) => g.id === db.sessions.find((s) => s.id === id)?.game_id))) return router.push("/plus");
    let nid = "";
    commit((d) => {
      const res = rematch(d, id);
      if (!res) return d;
      nid = res.id;
      return res.db;
    });
    if (nid) router.push(`/play/${nid}`);
  };

  const cup = db.tournaments.find((x) => Object.values(x.data.results).some((y) => y.sessionId === id));
  // whoever came last; everyone who didn't win when places aren't clear
  const lost = done && !isDraw ? ranked.filter((e) => !sum.winners.includes(e.id)) : [];
  const worst = Math.max(...lost.map((e) => sum.placements[e.id] ?? 0));
  const losers = lost.filter((e) => (sum.placements[e.id] ?? 0) === worst).map((e) => e.name);

  const outcomeOf = (pid: string) => sps.find((sp) => sp.player_id === pid)?.outcome ?? null;

  return (
    <div ref={pageRef} className="mx-auto flex max-w-4xl flex-col gap-6">
      <div className="no-print">
        <Button variant="ghost" size="sm" href="/history" icon={<ArrowLeft className="size-4 rtl:rotate-180" />}>
          {t("navHistory")}
        </Button>
      </div>

      {/* Winner hero */}
      <section className="relative overflow-hidden rounded-lg bg-brand-deep px-5 py-8 text-center text-on-brand-deep shadow-raised sm:py-12 anim-rise">
        <div className="hero-glow" />
        <div className="relative flex flex-col items-center gap-2">
          <GameEmblem game={game} size="xl" className="mb-2" />
          <span className="flex items-center gap-2 t-label opacity-90">
            <GameTitle game={game} />
            {session.is_demo && <DemoTag />}
          </span>
          {!done ? (
            <>
              <h1 className="t-display mt-2">{t("inProgress")}</h1>
              <Button variant="accent" size="lg" href={`/play/${id}`} icon={<Play className="size-5" />} className="mt-4">
                {t("resume")}
              </Button>
            </>
          ) : isDraw ? (
            <>
              <h1 className="t-display mt-2">{t("itsADraw")}</h1>
              <p className="opacity-85">{t("closeOne")}</p>
            </>
          ) : (
            <>
              <div className="mt-4 flex -space-x-3 rtl:space-x-reverse">
                {winners[0]?.playerIds.map((pid) => (
                  <Avatar key={pid} player={players.get(pid)} size={72} ring className="ring-offset-brand-deep" />
                ))}
              </div>
              <h1 className="t-display mt-3">{winners[0]?.name}</h1>
              {winners[0]?.kind === "team" && (
                <p className="opacity-85">{winners[0].playerIds.map((pid) => players.get(pid)?.nickname || players.get(pid)?.name).join(" · ")}</p>
              )}
              <p className="flex items-center gap-1.5 opacity-90">
                <Crown className="size-4 text-accent" /> {t("winsTheGame")}
              </p>
              {!chess && <div className="t-score-xl mt-2">{fmtNum(sum.totals[winners[0]?.id] ?? 0)}</div>}
            </>
          )}
        </div>
      </section>

      {done && (
        <div className="no-print flex flex-wrap gap-2">
          <Button variant="primary" icon={<ImageIcon className="size-4" />} onClick={() => setCard(true)}>
            {t("winnerCard")}
          </Button>
          {losers.length > 0 && <Button onClick={() => setWheel(true)}>🎡 {t("forfeit")}</Button>}
          {cup && (
            <Button icon={<Trophy className="size-4" />} href={`/tournaments/${cup.id}`}>
              {cup.name}
            </Button>
          )}
        </div>
      )}
      {done && session.result.forfeit && losers.length > 0 && (
        <p className="rounded-md bg-brand-soft px-4 py-3 t-label">
          🎡 {losers.join(" · ")}: {session.result.forfeit}
        </p>
      )}

      {/* Meta */}
      <Card className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Meta label={t("date")}>
          {editingDate ? (
            <Input maxLength={80}
              type="datetime-local"
              defaultValue={toLocalInput(session.started_at)}
              onBlur={(e) => {
                if (e.target.value) commit((d) => updateSession(d, id, { started_at: new Date(e.target.value).toISOString() }));
                setEditingDate(false);
              }}
              autoFocus
            />
          ) : (
            <button type="button" className="text-start underline decoration-divider underline-offset-4" onClick={() => setEditingDate(true)}>
              {fmtDate(session.started_at, { day: "numeric", month: "short", year: "numeric" })}
              <span className="block t-caption text-ink-muted">{fmtDate(session.started_at, { weekday: "long", hour: "numeric", minute: "2-digit" })}</span>
            </button>
          )}
        </Meta>
        <Meta label={t("group")}>{group ? <Link href={`/groups/${group.id}`} className="text-brand">{group.name}</Link> : t("noGroup")}</Meta>
        <Meta label={chess ? t("game") : t("rounds")}>
          {chess ? t("engineChess") : sum.roundCount}
          {r && (
            <span className="block t-caption text-ink-muted">
              {r.direction === "high" ? t("highestWins") : t("lowestWins")}
              {r.end === "target" ? ` · ${t("firstTo", { n: r.target ?? "—" })}` : ""}
            </span>
          )}
        </Meta>
        <Meta label={t("duration")}>{minutes && minutes > 0 ? t("minutes", { n: minutes }) : "—"}</Meta>
      </Card>

      {/* Standings */}
      <Card>
        <SectionTitle>{t("finalStandings")}</SectionTitle>
        <ol className="flex flex-col gap-2">
          {ranked.map((e) => {
            const place = sum.placements[e.id] ?? 0;
            const won = done && sum.winners.includes(e.id);
            const side = chess ? sps.find((sp) => sp.player_id === e.id)?.side : null;
            return (
              <li key={e.id} className={cx("flex min-h-16 items-center gap-3 rounded-md px-3 py-2", won && !isDraw ? "bg-brand-soft" : "bg-surface-300/40")}>
                {done && <RankBadge rank={won && !isDraw ? 1 : place} />}
                <div className="flex -space-x-2 rtl:space-x-reverse">
                  {e.playerIds.map((pid) => (
                    <Avatar key={pid} player={players.get(pid)} size={36} className="ring-2 ring-surface-200" />
                  ))}
                </div>
                <div className="min-w-0 flex-1">
                  {e.kind === "team" ? (
                    <input
                      defaultValue={e.name}
                      aria-label={t("teamName")}
                      onBlur={(ev) => ev.target.value.trim() && ev.target.value !== e.name && commit((d) => renameTeam(d, e.id, ev.target.value.trim()))}
                      className="w-full bg-transparent t-label text-[16px] outline-none focus:underline"
                    />
                  ) : (
                    <Link href={`/players/${e.id}`} className="t-label text-[16px] hover:underline">
                      {e.name}
                    </Link>
                  )}
                  <div className="t-caption text-ink-muted">
                    {e.kind === "team" &&
                      e.playerIds.map((pid, i) => (
                        <span key={pid}>
                          {i > 0 && " · "}
                          <Link href={`/players/${pid}`} className="hover:underline">
                            {players.get(pid)?.nickname || players.get(pid)?.name}
                          </Link>
                        </span>
                      ))}
                    {side && (side === "white" ? `♔ ${t("whitePlayer")}` : `♚ ${t("blackPlayer")}`)}
                  </div>
                </div>
                {done && <OutcomeBadge outcome={outcomeOf(e.playerIds[0])} />}
                {!chess && <span className="w-16 text-end t-score text-[24px]">{fmtNum(sum.totals[e.id] ?? 0)}</span>}
              </li>
            );
          })}
        </ol>
      </Card>

      {/* Round by round */}
      {!chess && rows.length > 0 && (
        <Card className="overflow-x-auto p-0 sm:p-0">
          <div className="px-4 pt-4 sm:px-6 sm:pt-6">
            <SectionTitle sub={t("runningTotal")}>{t("roundByRound")}</SectionTitle>
          </div>
          <table className="w-full min-w-[420px] border-collapse">
            <thead>
              <tr className="t-caption text-ink-muted">
                <th className="px-4 py-2 text-start font-normal sm:ps-6">{t("round")}</th>
                {sum.entrants.map((e) => (
                  <th key={e.id} className="px-3 py-2 text-end font-normal sm:pe-6">
                    {e.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <tr key={row.round.id} className={cx("border-t border-divider", i % 2 === 1 && "bg-surface-300/30")}>
                  <td className="px-4 py-2 num text-ink-muted sm:ps-6">{row.round.number}</td>
                  {sum.entrants.map((e) => (
                    <td key={e.id} className="px-3 py-2 text-end sm:pe-6">
                      <bdi dir="ltr" className={cx("block num text-[16px]", row.points[e.id] ? "text-ink" : "text-ink-muted")}>
                        {row.points[e.id] > 0 ? "+" : ""}
                        {fmtNum(row.points[e.id])}
                      </bdi>
                      <span className="block t-caption text-ink-muted num">{fmtNum(row.running[e.id])}</span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-divider">
                <td className="px-4 py-3 t-label sm:ps-6">{t("total")}</td>
                {sum.entrants.map((e) => (
                  <td key={e.id} className="px-3 py-3 text-end t-score text-[22px] sm:pe-6">
                    {fmtNum(sum.totals[e.id] ?? 0)}
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
        </Card>
      )}

      {backend === "supabase" && <NightPhoto sessionId={id} />}

      <Card className={notes.trim() ? undefined : "no-print"}>
        <Field label={t("notes")}>
          {(fid) => (
            <Textarea
              id={fid}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              onBlur={() => notes !== (session.notes ?? "") && commit((d) => updateSession(d, id, { notes: notes || null }))}
            />
          )}
        </Field>
      </Card>

      <div className="no-print flex flex-wrap gap-2">
        <Button variant="primary" icon={<Repeat className="size-4" />} onClick={onRematch}>
          {t("rematch")}
        </Button>
        <Button icon={<Pencil className="size-4" />} href={`/play/${id}`}>
          {t("reopen")}
        </Button>
        <Button
          icon={sharing ? <Loader2 className="size-4 animate-spin" /> : <Share2 className="size-4" />}
          onClick={onSharePdf}
          disabled={sharing}
        >
          {sharing ? t("preparingPdf") : t("sharePdf")}
        </Button>
        <Button variant="danger" icon={<Trash2 className="size-4" />} onClick={onDelete} className="ms-auto">
          {t("delete")}
        </Button>
      </div>
      {wheel && (
        <ForfeitWheel
          loser={losers.join(" · ")}
          team={losers.length > 1 || sum.entrants.some((e) => e.kind === "team")}
          onClose={() => setWheel(false)}
          onResult={(forfeit) => commit((d) => updateSession(d, id, { result: { ...session.result, forfeit } }))}
        />
      )}
      {card && (
        <ShareCard
          title={t("winnerCard")}
          fileName={`game-night-${session.started_at.slice(0, 10)}.png`}
          onClose={() => setCard(false)}
          spec={{
            kicker: gameName(game, lang),
            title: isDraw ? t("itsADraw") : winners.map((w) => w.name).join(" · "),
            sub: isDraw ? winners.map((w) => w.name).join(" · ") : t("winsTheGame"),
            big: chess || isDraw ? undefined : fmtNum(sum.totals[winners[0]?.id] ?? 0),
            people: winners.flatMap((w) => w.playerIds.map((p) => ({ name: players.get(p)?.name ?? "", avatar: players.get(p)?.avatar ?? null }))),
            crown: !isDraw,
            rows: chess ? [] : ranked.filter((e) => isDraw || !sum.winners.includes(e.id)).map((e) => ({ label: `${sum.placements[e.id]}. ${e.name}`, value: fmtNum(sum.totals[e.id] ?? 0) })),
            footer: `${fmtDate(session.started_at)} · Game Night`,
            rtl,
          }}
        />
      )}
    </div>
  );
}

function Meta({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="t-caption text-ink-muted">{label}</div>
      <div className="mt-0.5 t-label text-[15px]">{children}</div>
    </div>
  );
}
