"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { GroupBadge } from "@/components/bits";
import { GroupForm } from "@/components/group-form";
import { Avatar, Button, DemoTag, EmptyState, PageHeader } from "@/components/ui";
import { usePrefs } from "@/lib/store/prefs";
import { useStore } from "@/lib/store/store";
import { leaderboard } from "@/lib/stats";

export default function GroupsPage() {
  const { db } = useStore();
  const { t } = usePrefs();
  const [adding, setAdding] = useState(false);

  const cards = useMemo(
    () =>
      db.groups.map((g) => {
        const memberIds = db.group_members.filter((m) => m.group_id === g.id).map((m) => m.player_id);
        const games = db.sessions.filter((s) => s.group_id === g.id && s.status === "completed").length;
        const top = leaderboard(db, { groupId: g.id })[0];
        return { g, members: memberIds.map((id) => db.players.find((p) => p.id === id)), games, top };
      }),
    [db],
  );

  return (
    <>
      <PageHeader
        title={t("navGroups")}
        actions={
          <Button variant="primary" icon={<Plus className="size-5" />} onClick={() => setAdding(true)}>
            {t("addGroup")}
          </Button>
        }
      />
      {cards.length === 0 ? (
        <EmptyState
          title={t("noGroups")}
          body={t("noGroupsBody")}
          action={<Button variant="primary" onClick={() => setAdding(true)}>{t("addGroup")}</Button>}
        />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {cards.map(({ g, members, games, top }, i) => {
            const champ = top ? db.players.find((p) => p.id === top.playerId) : undefined;
            return (
              <li key={g.id} className="anim-rise" style={{ animationDelay: `${i * 40}ms` }}>
                <Link
                  href={`/groups/${g.id}`}
                  className="flex h-full flex-col gap-4 rounded-lg bg-surface-200 p-5 shadow-card transition-transform hover:-translate-y-0.5"
                >
                  <div className="flex items-start gap-3">
                    <GroupBadge color={g.color} icon={g.icon} size={48} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate t-h2 text-[19px]">{g.name}</span>
                        {g.is_demo && <DemoTag />}
                      </div>
                      {g.description && <p className="truncate t-caption text-ink-muted">{g.description}</p>}
                    </div>
                  </div>
                  <div className="flex items-center">
                    {members.slice(0, 6).map((p, k) => (
                      <Avatar key={p?.id ?? k} player={p} size={32} className={k ? "-ms-2 ring-2 ring-surface-200" : "ring-2 ring-surface-200"} />
                    ))}
                    {members.length > 6 && <span className="ms-2 t-caption text-ink-muted">+{members.length - 6}</span>}
                  </div>
                  <div className="mt-auto flex items-end justify-between gap-3 border-t border-divider pt-3">
                    <div className="t-caption text-ink-muted">
                      <span className="num text-ink">{members.length}</span> {t("membersCount")} ·{" "}
                      <span className="num text-ink">{games}</span> {t("games").toLowerCase()}
                    </div>
                    {champ && (
                      <div className="flex items-center gap-1.5 rounded-full bg-accent py-0.5 ps-0.5 pe-2.5 text-accent-ink">
                        <Avatar player={champ} size={22} />
                        <span className="t-caption font-medium">{champ.nickname || champ.name}</span>
                      </div>
                    )}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {adding && <GroupForm open onClose={() => setAdding(false)} />}
    </>
  );
}
