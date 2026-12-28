"use client";

import { Search, UserPlus } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { AddFriend, FriendRequests } from "@/components/friends";
import { PlayerForm } from "@/components/player-form";
import { Avatar, Button, Chip, DemoTag, EmptyState, Input, PageHeader, Switch, WL, cx } from "@/components/ui";
import { usePrefs } from "@/lib/store/prefs";
import { useStore } from "@/lib/store/store";
import { computeStats, leaderboard, pct } from "@/lib/stats";
import type { ID } from "@/lib/types";

export default function PlayersPage() {
  const { db, backend } = useStore();
  const { t, fmtDate } = usePrefs();
  const [q, setQ] = useState("");
  const [group, setGroup] = useState<ID | "">("");
  const [archived, setArchived] = useState(false);
  const [adding, setAdding] = useState(false);

  const stats = useMemo(() => computeStats(db), [db]);
  const ranks = useMemo(() => new Map(leaderboard(db).map((s, i) => [s.playerId, i + 1])), [db]);

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const inGroup = group ? new Set(db.group_members.filter((m) => m.group_id === group).map((m) => m.player_id)) : null;
    return db.players
      .filter((p) => (archived ? true : !p.archived_at))
      .filter((p) => !needle || `${p.name} ${p.nickname ?? ""}`.toLowerCase().includes(needle))
      .filter((p) => !inGroup || inGroup.has(p.id))
      .sort((a, b) => (ranks.get(a.id) ?? 999) - (ranks.get(b.id) ?? 999) || a.name.localeCompare(b.name));
  }, [db, q, group, archived, ranks]);

  const groupsOf = (pid: ID) =>
    db.group_members
      .filter((m) => m.player_id === pid)
      .map((m) => db.groups.find((g) => g.id === m.group_id)?.name)
      .filter(Boolean);

  return (
    <>
      <PageHeader
        title={t("navPlayers")}
        sub={`${db.players.filter((p) => !p.archived_at).length} ${t("players").toLowerCase()}`}
        actions={
          <Button variant="primary" icon={<UserPlus className="size-5" />} onClick={() => setAdding(true)}>
            {t("addPlayer")}
          </Button>
        }
      />
      <div className="mb-6 empty:hidden">
        <FriendRequests />
      </div>
      <div className="mb-6 flex flex-col gap-3">
        <div className="relative">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-5 -translate-y-1/2 text-ink-muted" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("searchPlayers")} className="ps-10" aria-label={t("search")} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Chip active={!group} onClick={() => setGroup("")}>
            {t("all")}
          </Chip>
          {db.groups.map((g) => (
            <Chip key={g.id} active={group === g.id} onClick={() => setGroup(group === g.id ? "" : g.id)}>
              {g.name}
            </Chip>
          ))}
          <div className="ms-auto w-48">
            <Switch checked={archived} onChange={setArchived} label={t("showArchived")} />
          </div>
        </div>
      </div>

      {list.length === 0 ? (
        <EmptyState
          title={t("noPlayers")}
          body={t("noPlayersBody")}
          action={<Button variant="primary" onClick={() => setAdding(true)}>{t("addPlayer")}</Button>}
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((p, i) => {
            const s = stats.get(p.id);
            const rank = ranks.get(p.id);
            return (
              <li key={p.id} className="anim-rise" style={{ animationDelay: `${Math.min(i, 12) * 25}ms` }}>
                <Link
                  href={`/players/${p.id}`}
                  className={cx(
                    "flex items-center gap-4 rounded-lg bg-surface-200 p-4 shadow-card transition-transform hover:-translate-y-0.5",
                    p.archived_at && "opacity-60",
                  )}
                >
                  <Avatar player={p} size={56} ring={rank === 1} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate t-label text-[16px]">{p.name}</span>
                      {p.is_demo && <DemoTag />}
                      {p.archived_at && <span className="t-caption text-ink-muted">· {t("archived")}</span>}
                    </div>
                    {p.nickname && <div className="truncate t-caption text-ink-muted">“{p.nickname}”</div>}
                    <div className="mt-1 truncate t-caption text-ink-muted">
                      {groupsOf(p.id).join(" · ") || t("noGroup")}
                    </div>
                    <div className="t-caption text-ink-muted">
                      {t("dateAdded")} {fmtDate(p.created_at)}
                    </div>
                  </div>
                  <div className="text-end">
                    {rank && <div className="t-caption text-ink-muted">#{rank}</div>}
                    <div className="t-score text-[22px]">{s ? pct(s.winPct) : "—"}</div>
                    <div className="t-caption text-ink-muted num">
                      {s ? <WL w={s.wins} l={s.losses} d={s.draws} /> : `0 ${t("games").toLowerCase()}`}
                    </div>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {adding && backend === "supabase" && <AddFriend onClose={() => setAdding(false)} />}
      {adding && backend === "local" && <PlayerForm open onClose={() => setAdding(false)} defaultGroups={group ? [group] : []} />}
    </>
  );
}
