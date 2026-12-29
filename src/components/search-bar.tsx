"use client";

import { CalendarDays, Play, Search, X } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { gameName, nameKey } from "@/lib/games";
import { nightOf } from "@/lib/recap";
import { dayHas, searchTerms } from "@/lib/search";
import { usePrefs } from "@/lib/store/prefs";
import { useStore } from "@/lib/store/store";
import type { Game, Session } from "@/lib/types";
import { GameEmblem } from "./bits";
import { SessionCard } from "./session-card";
import { Button, IconButton, Input } from "./ui";

const MAX_NIGHTS = 8;
const localDay = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** Finds a game to play, and the nights it was played or that match a date. */
export function SearchBar() {
  const { db } = useStore();
  const { t, lang, fmtDate } = usePrefs();
  const [q, setQ] = useState("");
  const [date, setDate] = useState("");
  const terms = useMemo(() => searchTerms(q), [q]);
  const active = terms.length > 0 || Boolean(date);

  const found = useMemo(() => {
    if (!terms.length && !date) return null;
    const words = (...names: string[]) => nameKey(names.join(" ")).split(" ");
    const hits = (day: string, names: string[]) =>
      (!date || day === date) && terms.every((term) => dayHas(day, term) || names.some((w) => w.startsWith(term)));
    const named = new Map(db.games.map((g) => [g.id, words(g.name_en, g.name_ar)]));
    const games = terms.length && !date
      ? db.games.filter((g) => !g.archived_at && terms.every((term) => named.get(g.id)!.some((w) => w.startsWith(term)))).sort((a, b) => a.sort - b.sort)
      : [];
    const nights = new Map<string, Session[]>();
    for (const s of db.sessions) {
      const night = nightOf(s);
      if (hits(night, named.get(s.game_id) ?? [])) nights.set(night, [...(nights.get(night) ?? []), s]);
    }
    return {
      games: games as Game[],
      nights: [...nights].sort((a, b) => b[0].localeCompare(a[0])),
      events: db.events.filter((e) => hits(localDay(e.starts_at), words(e.title))),
    };
  }, [db, terms, date]);
  const empty = found && !found.games.length && !found.nights.length && !found.events.length;

  return (
    <search className="flex flex-col gap-4">
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute start-4 top-1/2 size-5 -translate-y-1/2 text-ink-muted" />
          <Input value={q} maxLength={60} autoComplete="off" enterKeyHint="search" aria-label={t("searchAll")} placeholder={t("searchAll")} onChange={(e) => setQ(e.target.value)} className="min-h-12 ps-12" />
        </div>
        {/* the browser's own date picker, behind a calendar button */}
        <label className="relative flex size-12 shrink-0 items-center justify-center rounded-md border border-border bg-surface-200 focus-within:ring-2 focus-within:ring-brand">
          <CalendarDays className={date ? "size-5 text-brand" : "size-5"} />
          <input
            type="date"
            value={date}
            aria-label={t("pickDate")}
            onChange={(e) => setDate(e.target.value)}
            onClick={(e) => {
              try {
                e.currentTarget.showPicker();
              } catch {}
            }}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
          />
        </label>
        {active && (
          <IconButton
            label={t("clearSearch")}
            className="size-12"
            onClick={() => {
              setQ("");
              setDate("");
            }}
          >
            <X className="size-5" />
          </IconButton>
        )}
      </div>
      {found && (
        <div aria-live="polite" className="anim-rise flex flex-col gap-6 rounded-lg bg-surface-100 p-4 shadow-card">
          {date && <p className="t-label">{fmtDate(`${date}T12:00:00`, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p>}
          {empty && <p className="text-ink-muted">{t(date ? "nothingThatDay" : "nothingFound")}</p>}
          {found.games.length > 0 && (
            <ul className="flex flex-col gap-2" aria-label={t("navGames")}>
              {found.games.map((g) => (
                <li key={g.id} className="flex items-center gap-3 rounded-md bg-surface-200 p-3">
                  <GameEmblem game={g} size="sm" />
                  <span className="min-w-0 flex-1 t-label [overflow-wrap:anywhere]">{gameName(g, lang)}</span>
                  <Button size="sm" variant="primary" href={`/play/new?game=${g.id}`} icon={<Play className="size-4" />}>
                    {t("navPlay")}
                  </Button>
                </li>
              ))}
            </ul>
          )}
          {found.events.length > 0 && (
            <ul className="flex flex-col gap-2" aria-label={t("navInvites")}>
              {found.events.map((e) => (
                <li key={e.id}>
                  <Link href="/invites" className="flex items-center gap-3 rounded-md bg-surface-200 p-3">
                    <CalendarDays className="size-5 shrink-0 text-brand" />
                    <span className="min-w-0 flex-1">
                      <span className="block t-label [overflow-wrap:anywhere]">{e.title}</span>
                      <span className="block t-caption text-ink-muted">{fmtDate(e.starts_at, { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" })}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {found.nights.slice(0, MAX_NIGHTS).map(([night, sessions]) => (
            <section key={night} className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="t-label">{fmtDate(`${night}T12:00:00`, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</h2>
                {sessions.some((s) => s.status === "completed") && (
                  <Button size="sm" variant="ghost" href={`/recap?night=${night}`}>
                    {t("nightRecap")}
                  </Button>
                )}
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                {sessions.map((s) => (
                  <SessionCard key={s.id} session={s} compact />
                ))}
              </div>
            </section>
          ))}
          {found.nights.length > MAX_NIGHTS && (
            <Button size="sm" variant="ghost" className="self-start" href="/history">
              {t("viewAll")}
            </Button>
          )}
        </div>
      )}
    </search>
  );
}
