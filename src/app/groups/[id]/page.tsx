"use client";

import { ArrowLeft, Pencil, Play, Trash2 } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { GameName, GroupBadge } from "@/components/bits";
import { GroupForm } from "@/components/group-form";
import { LeaderboardList } from "@/components/leaderboard";
import { SessionCard } from "@/components/session-card";
import { Avatar, Button, Card, DemoTag, EmptyState, SectionTitle, Segmented, Stat, useConfirm } from "@/components/ui";
import { deleteGroup } from "@/lib/actions";
import { usePrefs } from "@/lib/store/prefs";
import { useStore } from "@/lib/store/store";
import { leaderboard, sessionDate } from "@/lib/stats";

export default function GroupPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { db, commit } = useStore();
  const { t } = usePrefs();
  const confirm = useConfirm();
  const [editing, setEditing] = useState(false);
  const [gameId, setGameId] = useState("all");

  const g = db.groups.find((x) => x.id === id);
  const members = useMemo(
    () =>
      db.group_members
        .filter((m) => m.group_id === id)
        .map((m) => db.players.find((p) => p.id === m.player_id))
        .filter((p): p is NonNullable<typeof p> => !!p),
    [db, id],
  );
  const sessions = useMemo(
    () => db.sessions.filter((s) => s.group_id === id).sort((a, b) => sessionDate(b).localeCompare(sessionDate(a))),
    [db, id],
  );
  const board = useMemo(
    () => leaderboard(db, { groupId: id, gameId: gameId === "all" ? null : gameId }),
    [db, id, gameId],
  );
  const gamesPlayed = db.games.filter((gm) => sessions.some((s) => s.game_id === gm.id));

  if (!g) return <EmptyState title={t("unknown")} action={<Button href="/groups">{t("back")}</Button>} />;

  const completed = sessions.filter((s) => s.status === "completed");

  const onDelete = async () => {
    if (await confirm({ title: t("deleteGroupQ"), body: t("deleteGroupBody"), confirmLabel: t("delete"), danger: true })) {
      commit((d) => deleteGroup(d, id));
      router.push("/groups");
    }
  };

  return (
    <div className="flex flex-col gap-8">
      <div>
        <Button variant="ghost" size="sm" href="/groups" icon={<ArrowLeft className="size-4 rtl:rotate-180" />}>
          {t("navGroups")}
        </Button>
      </div>
      <section className="relative overflow-hidden rounded-lg bg-surface-200 p-5 shadow-card sm:p-8 anim-rise">
        <div className="hero-glow" />
        <div className="relative flex flex-wrap items-center gap-5">
          <GroupBadge color={g.color} icon={g.icon} size={72} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h1 className="t-h1">{g.name}</h1>
              {g.is_demo && <DemoTag />}
            </div>
            {g.description && <p className="text-ink-muted">{g.description}</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" href={`/play/new?group=${g.id}`} icon={<Play className="size-4" />}>
              {t("quickStart")}
            </Button>
            <Button icon={<Pencil className="size-4" />} onClick={() => setEditing(true)}>
              {t("edit")}
            </Button>
            <Button variant="danger" icon={<Trash2 className="size-4" />} onClick={onDelete}>
              {t("delete")}
            </Button>
          </div>
        </div>
        <div className="relative mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label={t("members")} value={members.length} />
          <Stat label={t("gamesPlayed")} value={completed.length} />
          <Stat label={t("games")} value={gamesPlayed.length} />
          <Stat label={t("inProgress")} value={sessions.length - completed.length} />
        </div>
      </section>

      <div className="grid gap-8 lg:grid-cols-[1.3fr_1fr]">
        <section>
          <SectionTitle>{t("groupLeaderboard")}</SectionTitle>
          <Segmented
            className="mb-4"
            value={gameId}
            onChange={setGameId}
            options={[{ value: "all", label: t("overall") }, ...gamesPlayed.map((gm) => ({ value: gm.id, label: <GameName game={gm} /> }))]}
          />
          <Card className="p-2 sm:p-3">
            <LeaderboardList rows={board} />
          </Card>
        </section>
        <section>
          <SectionTitle>{t("members")}</SectionTitle>
          <Card className="p-2 sm:p-3">
            {members.length === 0 ? (
              <p className="p-3 text-ink-muted">—</p>
            ) : (
              <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2 lg:grid-cols-1">
                {members.map((p) => (
                  <li key={p.id}>
                    <Link href={`/players/${p.id}`} className="flex min-h-12 items-center gap-3 rounded-md px-2 hover:bg-surface-300">
                      <Avatar player={p} size={34} />
                      <span className="truncate t-label">{p.name}</span>
                      {p.nickname && <span className="truncate t-caption text-ink-muted">{p.nickname}</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </section>
      </div>

      <section>
        <SectionTitle action={<Button size="sm" variant="ghost" href={`/history?group=${id}`}>{t("viewAll")}</Button>}>
          {t("groupHistory")}
        </SectionTitle>
        {sessions.length ? (
          <div className="grid gap-3 md:grid-cols-2">
            {sessions.slice(0, 8).map((s) => (
              <SessionCard key={s.id} session={s} />
            ))}
          </div>
        ) : (
          <p className="text-ink-muted">{t("nothingYet")}</p>
        )}
      </section>
      {editing && <GroupForm open group={g} onClose={() => setEditing(false)} />}
    </div>
  );
}
