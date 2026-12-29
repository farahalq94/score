"use client";

import { Search, SlidersHorizontal, X } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { SessionCard } from "@/components/session-card";
import { Button, EmptyState, Field, Input, Loader, PageHeader, Segmented, Select } from "@/components/ui";
import { gameName, nameKey } from "@/lib/games";
import { useLookups } from "@/lib/hooks";
import { usePrefs } from "@/lib/store/prefs";
import { useStore } from "@/lib/store/store";
import { nightOf } from "@/lib/recap";
import { dayHas, searchTerms } from "@/lib/search";
import { sessionDate } from "@/lib/stats";

export default function HistoryPage() {
  return (
    <Suspense fallback={<Loader />}>
      <History />
    </Suspense>
  );
}

function History() {
  const { db } = useStore();
  const { t, lang, fmtDate } = usePrefs();
  const { summaries, players } = useLookups();
  const params = useSearchParams();
  const [q, setQ] = useState("");
  const [game, setGame] = useState(params.get("game") ?? "");
  const [player, setPlayer] = useState(params.get("player") ?? "");
  const [group, setGroup] = useState(params.get("group") ?? "");
  const [winner, setWinner] = useState("");
  const [status, setStatus] = useState<"all" | "completed" | "in_progress">("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [showFilters, setShowFilters] = useState(Boolean(params.get("player") || params.get("group") || params.get("game")));

  const index = useMemo(() => {
    // searchable text per session: game names, group, players, nicknames, teams, notes
    const m = new Map<string, string>();
    for (const s of db.sessions) {
      const g = db.games.find((x) => x.id === s.game_id);
      const sum = summaries.get(s.id);
      const parts = [g?.name_en, g?.name_ar, db.groups.find((x) => x.id === s.group_id)?.name, s.notes];
      for (const e of sum?.entrants ?? []) {
        parts.push(e.name);
        for (const pid of e.playerIds) parts.push(players.get(pid)?.name, players.get(pid)?.nickname ?? "");
      }
      m.set(s.id, nameKey(parts.filter(Boolean).join(" ")));
    }
    return m;
  }, [db, summaries, players]);

  const results = useMemo(() => {
    const terms = searchTerms(q);
    return db.sessions
      .filter((s) => {
        if (status !== "all" && s.status !== status) return false;
        if (game && s.game_id !== game) return false;
        if (group && s.group_id !== group) return false;
        const d = nightOf(s);
        if (from && d < from) return false;
        if (to && d > to) return false;
        const sum = summaries.get(s.id);
        if (player && !sum?.entrants.some((e) => e.playerIds.includes(player))) return false;
        if (winner) {
          if (s.status !== "completed" || !sum) return false;
          const w = sum.entrants.filter((e) => sum.winners.includes(e.id));
          if (sum.winners.length !== 1 || !w.some((e) => e.playerIds.includes(winner))) return false;
        }
        if (terms.length) {
          const text = index.get(s.id) ?? "";
          if (!terms.every((tm) => text.includes(tm) || dayHas(d, tm))) return false;
        }
        return true;
      })
      .sort((a, b) => sessionDate(b).localeCompare(sessionDate(a)));
  }, [db.sessions, q, game, player, group, winner, status, from, to, summaries, index]);

  const grouped = useMemo(() => {
    const out: { key: string; label: string; items: typeof results }[] = [];
    for (const s of results) {
      const key = sessionDate(s).slice(0, 7);
      let g = out.at(-1);
      if (!g || g.key !== key) {
        g = { key, label: fmtDate(sessionDate(s), { month: "long", year: "numeric" }), items: [] };
        out.push(g);
      }
      g.items.push(s);
    }
    return out;
  }, [results, fmtDate]);

  const active = [game, player, group, winner, from, to].filter(Boolean).length + (status !== "all" ? 1 : 0);
  const clear = () => {
    setGame("");
    setPlayer("");
    setGroup("");
    setWinner("");
    setFrom("");
    setTo("");
    setStatus("all");
    setQ("");
  };
  const sortedPlayers = [...db.players].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <>
      <PageHeader title={t("historyTitle")} sub={t("historySub")} />
      <div className="mb-6 flex flex-col gap-3">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute start-3 top-1/2 size-5 -translate-y-1/2 text-ink-muted" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("searchHistory")} className="ps-10" aria-label={t("search")} />
          </div>
          <Button icon={<SlidersHorizontal className="size-4" />} onClick={() => setShowFilters((v) => !v)} aria-expanded={showFilters}>
            <span className="hidden sm:inline">{t("filterStatus")}</span>
            {active > 0 && <span className="rounded-full bg-brand px-1.5 text-[11px] text-on-brand num">{active}</span>}
          </Button>
        </div>
        {showFilters && (
          <div className="anim-rise grid grid-cols-1 gap-3 rounded-lg bg-surface-200 p-4 shadow-card sm:grid-cols-2 lg:grid-cols-4">
            <Field label={t("filterGame")}>
              {(id) => (
                <Select id={id} value={game} onChange={(e) => setGame(e.target.value)}>
                  <option value="">{t("all")}</option>
                  {db.games.map((g) => (
                    <option key={g.id} value={g.id}>
                      {gameName(g, lang)}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label={t("filterPlayer")}>
              {(id) => (
                <Select id={id} value={player} onChange={(e) => setPlayer(e.target.value)}>
                  <option value="">{t("anyone")}</option>
                  {sortedPlayers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                      {p.nickname ? ` (${p.nickname})` : ""}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label={t("filterGroup")}>
              {(id) => (
                <Select id={id} value={group} onChange={(e) => setGroup(e.target.value)}>
                  <option value="">{t("all")}</option>
                  {db.groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label={t("filterWinner")}>
              {(id) => (
                <Select id={id} value={winner} onChange={(e) => setWinner(e.target.value)}>
                  <option value="">{t("anyone")}</option>
                  {sortedPlayers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label={t("from")}>{(id) => <Input id={id} type="date" value={from} onChange={(e) => setFrom(e.target.value)} />}</Field>
            <Field label={t("to")}>{(id) => <Input id={id} type="date" value={to} onChange={(e) => setTo(e.target.value)} />}</Field>
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <span className="t-label">{t("filterStatus")}</span>
              <Segmented
                value={status}
                onChange={setStatus}
                options={[
                  { value: "all", label: t("all") },
                  { value: "completed", label: t("completed") },
                  { value: "in_progress", label: t("inProgress") },
                ]}
              />
            </div>
          </div>
        )}
        <div className="flex items-center justify-between">
          <span className="t-caption text-ink-muted num">{t("results", { n: results.length })}</span>
          {(active > 0 || q) && (
            <Button size="sm" variant="ghost" icon={<X className="size-4" />} onClick={clear}>
              {t("clearFilters")}
            </Button>
          )}
        </div>
      </div>

      {results.length === 0 ? (
        <EmptyState title={t("noResults")} />
      ) : (
        <div className="flex flex-col gap-8">
          {grouped.map((g) => (
            <section key={g.key}>
              <h2 className="t-label mb-3 text-ink-muted">{g.label}</h2>
              <div className="grid gap-3 md:grid-cols-2">
                {g.items.map((s) => (
                  <SessionCard key={s.id} session={s} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
