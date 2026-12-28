"use client";

import { Archive, ArchiveRestore, ArrowLeft, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { GameIcon, GameName } from "@/components/bits";
import { PlayerForm } from "@/components/player-form";
import { SessionCard } from "@/components/session-card";
import {
  Avatar,
  Button,
  Card,
  DemoTag,
  EmptyState,
  FormDots,
  SectionTitle,
  Segmented,
  Select,
  Stat,
  WL,
  useConfirm,
} from "@/components/ui";
import { archivePlayer, deletePlayer, playerHasGames } from "@/lib/actions";
import { useLookups } from "@/lib/hooks";
import { usePrefs } from "@/lib/store/prefs";
import { useStore } from "@/lib/store/store";
import { computeStats, headToHead, pct, relations, sessionDate, type Tally } from "@/lib/stats";

export default function PlayerPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { db, commit, toast } = useStore();
  const { t, fmtDate } = usePrefs();
  const { players } = useLookups();
  const confirm = useConfirm();
  const [editing, setEditing] = useState(false);
  const [gameId, setGameId] = useState<string>("all");
  const [compareWith, setCompareWith] = useState<string>("");

  const p = players.get(id);
  const filter = useMemo(() => ({ gameId: gameId === "all" ? null : gameId }), [gameId]);
  const st = useMemo(() => computeStats(db, filter).get(id), [db, filter, id]);
  const overall = useMemo(() => computeStats(db).get(id), [db, id]);
  const rel = useMemo(() => relations(db, id, filter), [db, id, filter]);
  const h2h = useMemo(() => (compareWith ? headToHead(db, id, compareWith, filter) : null), [db, id, compareWith, filter]);
  const sessions = useMemo(() => {
    const mine = new Set(db.session_players.filter((sp) => sp.player_id === id).map((sp) => sp.session_id));
    return db.sessions
      .filter((s) => mine.has(s.id) && (gameId === "all" || s.game_id === gameId))
      .sort((a, b) => sessionDate(b).localeCompare(sessionDate(a)));
  }, [db, id, gameId]);

  if (!p) return <EmptyState title={t("unknown")} action={<Button href="/players">{t("back")}</Button>} />;

  const playedGames = db.games.filter((g) => overall?.byGame[g.id]);
  const groups = db.group_members
    .filter((m) => m.player_id === id)
    .map((m) => db.groups.find((g) => g.id === m.group_id))
    .filter(Boolean);

  const onArchive = async () => {
    if (p.archived_at) {
      commit((d) => archivePlayer(d, id, false));
      return;
    }
    if (await confirm({ title: t("archivePlayerQ"), body: t("archivePlayerBody"), confirmLabel: t("archive") })) {
      commit((d) => archivePlayer(d, id, true));
      toast(t("saved"));
    }
  };
  const onDelete = async () => {
    if (playerHasGames(db, id)) return toast(t("cantDeletePlayed"), "error");
    if (await confirm({ title: t("deletePlayerQ"), body: t("deletePlayerBody"), confirmLabel: t("delete"), danger: true })) {
      commit((d) => deletePlayer(d, id));
      router.push("/players");
    }
  };

  const tallyRow = (x: Tally) => <WL w={x.wins} l={x.losses} d={x.draws} />;

  return (
    <div className="flex flex-col gap-8">
      <div>
        <Button variant="ghost" size="sm" href="/players" icon={<ArrowLeft className="size-4 rtl:rotate-180" />}>
          {t("navPlayers")}
        </Button>
      </div>

      <section className="relative overflow-hidden rounded-lg bg-surface-200 p-5 shadow-card sm:p-8 anim-rise">
        <div className="hero-glow" />
        <div className="relative flex flex-wrap items-center gap-5">
          <Avatar player={p} size={96} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="t-h1">{p.name}</h1>
              {p.is_demo && <DemoTag />}
              {p.archived_at && <span className="rounded-sm bg-surface-300 px-2 py-0.5 t-caption">{t("archived")}</span>}
            </div>
            {p.nickname && <p className="text-ink-muted">“{p.nickname}”</p>}
            <p className="t-caption text-ink-muted mt-1">
              {groups.map((g) => g!.name).join(" · ") || t("noGroup")} · {t("dateAdded")} {fmtDate(p.created_at)}
            </p>
            {st && st.form.length > 0 && (
              <div className="mt-3">
                <FormDots form={st.form} />
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button icon={<Pencil className="size-4" />} onClick={() => setEditing(true)}>
              {t("edit")}
            </Button>
            <Button icon={p.archived_at ? <ArchiveRestore className="size-4" /> : <Archive className="size-4" />} onClick={onArchive}>
              {p.archived_at ? t("restore") : t("archive")}
            </Button>
            {!playerHasGames(db, id) && (
              <Button variant="danger" icon={<Trash2 className="size-4" />} onClick={onDelete}>
                {t("delete")}
              </Button>
            )}
          </div>
        </div>
      </section>

      <Segmented
        value={gameId}
        onChange={setGameId}
        options={[
          { value: "all", label: t("overall") },
          ...playedGames.map((g) => ({ value: g.id, label: <GameName game={g} /> })),
        ]}
      />

      {!st ? (
        <EmptyState title={t("noGamesForPlayer")} action={<Button variant="primary" href="/play/new">{t("quickStart")}</Button>} />
      ) : (
        <>
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label={t("winRate")} value={pct(st.winPct)} accent sub={`${t("rating")} ${Math.round(st.rating)}`} />
            <Stat label={t("played")} value={st.games} />
            <Stat label={t("wins")} value={st.wins} sub={`${st.losses} ${t("losses").toLowerCase()} · ${st.draws} ${t("draws").toLowerCase()}`} />
            <Stat label={t("currentStreak")} value={st.currentStreak} sub={`${t("longestStreak")}: ${st.longestStreak}`} />
          </section>

          <div className="grid gap-8 lg:grid-cols-2">
            {gameId === "all" && (
              <Card>
                <SectionTitle>{t("performanceByGame")}</SectionTitle>
                <ul className="flex flex-col gap-3">
                  {playedGames.map((g) => {
                    const x = overall!.byGame[g.id];
                    const rate = (x.wins / x.games) * 100;
                    return (
                      <li key={g.id}>
                        <div className="flex items-center gap-3">
                          <GameIcon icon={g.icon} className="size-5 text-ink-muted" />
                          <GameName game={g} className="flex-1 t-label" />
                          <span className="t-caption text-ink-muted num">
                            {x.games} · {tallyRow(x)}
                          </span>
                          <span className="w-12 text-end num font-medium">{pct(rate)}</span>
                        </div>
                        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-300">
                          <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${rate}%` }} />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </Card>
            )}

            <Card>
              <SectionTitle>{t("frequentOpponents")}</SectionTitle>
              {rel.opponents.length === 0 ? (
                <p className="text-ink-muted">—</p>
              ) : (
                <ul className="flex flex-col gap-1">
                  {rel.opponents.slice(0, 6).map((r) => {
                    const o = players.get(r.playerId);
                    return (
                      <li key={r.playerId}>
                        <Link href={`/players/${r.playerId}`} className="flex min-h-12 items-center gap-3 rounded-md px-2 hover:bg-surface-300">
                          <Avatar player={o} size={32} />
                          <span className="flex-1 truncate t-label">{o?.nickname || o?.name}</span>
                          <span className="t-caption text-ink-muted">
                            {r.games} {t("games").toLowerCase()}
                          </span>
                          <span className="w-20 text-end">
                            <WL w={r.wins} l={r.losses} d={r.draws} />
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>

            {rel.teammates.length > 0 && (
              <Card>
                <SectionTitle>{t("bestPartners")}</SectionTitle>
                <ul className="flex flex-col gap-1">
                  {[...rel.teammates]
                    .sort((a, b) => b.wins / b.games - a.wins / a.games || b.games - a.games)
                    .slice(0, 5)
                    .map((r) => {
                      const o = players.get(r.playerId);
                      return (
                        <li key={r.playerId} className="flex min-h-12 items-center gap-3 px-2">
                          <Avatar player={o} size={32} />
                          <span className="flex-1 truncate t-label">{o?.nickname || o?.name}</span>
                          <span className="t-caption text-ink-muted num">{tallyRow(r)}</span>
                          <span className="w-12 text-end num font-medium">{pct((r.wins / r.games) * 100)}</span>
                        </li>
                      );
                    })}
                </ul>
              </Card>
            )}

            <Card>
              <SectionTitle>{t("headToHead")}</SectionTitle>
              <Select value={compareWith} onChange={(e) => setCompareWith(e.target.value)} aria-label={t("comparePlayers")}>
                <option value="">{t("comparePlayers")}…</option>
                {db.players
                  .filter((o) => o.id !== id)
                  .map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                      {o.nickname ? ` (${o.nickname})` : ""}
                    </option>
                  ))}
              </Select>
              {h2h && (
                <div className="mt-5 grid grid-cols-[1fr_auto_1fr] items-center gap-3 text-center">
                  <div className="flex flex-col items-center gap-2">
                    <Avatar player={p} size={52} />
                    <span className="t-label">{p.nickname || p.name}</span>
                    <span className="t-score">{h2h.wins}</span>
                  </div>
                  <div className="flex flex-col items-center">
                    <span className="t-caption text-ink-muted">{t("draws")}</span>
                    <span className="num text-lg">{h2h.draws}</span>
                    <span className="t-caption text-ink-muted mt-1">
                      {h2h.games} {t("games").toLowerCase()}
                    </span>
                  </div>
                  <div className="flex flex-col items-center gap-2">
                    <Avatar player={players.get(compareWith)} size={52} />
                    <span className="t-label">{players.get(compareWith)?.nickname || players.get(compareWith)?.name}</span>
                    <span className="t-score">{h2h.losses}</span>
                  </div>
                </div>
              )}
            </Card>
          </div>
        </>
      )}

      <section>
        <SectionTitle>{t("recentForm")}</SectionTitle>
        {sessions.length ? (
          <div className="grid gap-3 md:grid-cols-2">
            {sessions.slice(0, 12).map((s) => (
              <SessionCard key={s.id} session={s} />
            ))}
          </div>
        ) : (
          <p className="text-ink-muted">{t("noGamesForPlayer")}</p>
        )}
        {sessions.length > 12 && (
          <div className="mt-4">
            <Button href={`/history?player=${id}`}>{t("viewAll")}</Button>
          </div>
        )}
      </section>

      {editing && <PlayerForm open player={p} onClose={() => setEditing(false)} />}
    </div>
  );
}
