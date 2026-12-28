"use client";

import { Plus, Trophy } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { GameEmblem } from "@/components/bits";
import { Avatar, Button, EmptyState, Field, Input, Modal, PageHeader, Segmented, Select, Switch, cx } from "@/components/ui";
import { gameName } from "@/lib/games";
import { useLookups, usePlus } from "@/lib/hooks";
import { playerLabel } from "@/lib/scoring";
import { usePrefs } from "@/lib/store/prefs";
import { useStore } from "@/lib/store/store";
import { championsOf, createTournament, matchesOf, shuffled } from "@/lib/tournament";
import type { ID, Tournament } from "@/lib/types";

export default function TournamentsPage() {
  const { db } = useStore();
  const { t, lang } = usePrefs();
  const { games } = useLookups();
  const [adding, setAdding] = useState(false);
  const list = [...db.tournaments].sort((a, b) => b.created_at.localeCompare(a.created_at));
  const create = (
    <Button variant="primary" icon={<Plus className="size-4" />} onClick={() => setAdding(true)}>
      {t("newTournament")}
    </Button>
  );
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("navTournaments")} sub={t("tournamentsSub")} actions={list.length ? create : undefined} />
      {list.length === 0 && <EmptyState title={t("noTournaments")} body={t("noTournamentsBody")} action={create} />}
      <div className="grid gap-3 md:grid-cols-2">
        {list.map((x) => {
          const matches = matchesOf(x, db);
          const real = matches.filter((m) => !m.bye);
          const champs = championsOf(x, matches);
          const game = games.get(x.game_id ?? "");
          return (
            <Link key={x.id} href={`/tournaments/${x.id}`} className="flex items-center gap-4 rounded-lg bg-surface-200 p-4 shadow-card transition-transform hover:-translate-y-0.5">
              <GameEmblem game={game} size="md" />
              <span className="min-w-0 flex-1">
                <span className="block truncate t-label">{x.name}</span>
                <span className="block truncate t-caption text-ink-muted">
                  {game ? `${gameName(game, lang)} · ` : ""}
                  {t(x.format)} · {t("matchesPlayed", { a: real.filter((m) => m.winner).length, b: real.length })}
                </span>
                {champs.length > 0 && (
                  <span className="mt-1 flex items-center gap-1.5 t-label">
                    <Trophy className="size-4 shrink-0 text-accent" /> <span className="truncate">{champs.map((c) => c.name).join(" · ")}</span>
                  </span>
                )}
              </span>
            </Link>
          );
        })}
      </div>
      {adding && <NewTournament onClose={() => setAdding(false)} />}
    </div>
  );
}

function NewTournament({ onClose }: { onClose: () => void }) {
  const { db, commit } = useStore();
  const { t, lang } = usePrefs();
  const router = useRouter();
  const plus = usePlus();
  const games = db.games.filter((g) => !g.archived_at).sort((a, b) => a.sort - b.sort);
  const players = db.players.filter((p) => !p.archived_at);
  const groups = db.groups.filter((g) => !g.archived_at);
  const [name, setName] = useState("");
  const [gameId, setGameId] = useState<ID>(games.find((g) => !plus.isLocked(g))?.id ?? "");
  const [groupId, setGroupId] = useState<ID>("");
  const [format, setFormat] = useState<Tournament["format"]>("knockout");
  const [size, setSize] = useState<"1" | "2">("1");
  const [random, setRandom] = useState(true);
  const [picked, setPicked] = useState<ID[]>([]);
  const [error, setError] = useState<string | null>(null);
  const game = games.find((g) => g.id === gameId);
  const pairs = size === "2" && game?.engine !== "chess";
  const per = pairs ? 2 : 1;
  const max = (format === "league" ? 12 : 32) * per;

  const submit = () => {
    if (plus.isLocked(game)) return router.push("/plus");
    if (!game) return;
    if (picked.length < 2 * per) return setError(t("needPlayers", { n: 2 * per }));
    if (picked.length > max) return setError(t("tooManyPlayers", { n: max }));
    if (picked.length % per) return setError(t("evenPlayers"));
    const order = pairs && !random ? picked : shuffled(picked);
    const entries = Array.from({ length: order.length / per }, (_, i) => {
      const ids = order.slice(i * per, (i + 1) * per);
      return { name: ids.map((id) => playerLabel(db, id)).join(" + "), playerIds: ids };
    });
    let id = "";
    commit((d) => {
      const r = createTournament(d, {
        name: name.trim() || `${t("tournament")} ${gameName(game, lang)}`.slice(0, 80),
        gameId: game.id,
        groupId: groupId || null,
        format,
        entries: shuffled(entries),
      });
      id = r.id;
      return r.db;
    });
    router.push(`/tournaments/${id}`);
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={t("newTournament")}
      footer={
        <Button variant="primary" onClick={submit}>
          {t("drawAndStart")}
        </Button>
      }
    >
      <div className="flex flex-col gap-5">
        <Field label={t("name")}>
          {(id) => <Input id={id} value={name} maxLength={60} placeholder={t("tournamentNameHint")} onChange={(e) => setName(e.target.value)} />}
        </Field>
        <Field label={t("game")}>
          {(id) => (
            <Select id={id} value={gameId} onChange={(e) => setGameId(e.target.value)}>
              {games.map((g) => (
                <option key={g.id} value={g.id}>
                  {gameName(g, lang)}
                  {plus.isLocked(g) ? " — Plus" : ""}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <div>
          <Segmented
            value={format}
            onChange={setFormat}
            options={[
              { value: "knockout", label: t("knockout") },
              { value: "league", label: t("league") },
            ]}
          />
          <p className="mt-2 t-caption text-ink-muted">{t(format === "knockout" ? "knockoutSub" : "leagueSub")}</p>
        </div>
        {game?.engine !== "chess" && (
          <div>
            <Segmented
              value={size}
              onChange={setSize}
              options={[
                { value: "1", label: t("singles") },
                { value: "2", label: t("pairs") },
              ]}
            />
            {pairs && <Switch checked={random} onChange={setRandom} label={t("randomPairs")} />}
            {pairs && !random && <p className="t-caption text-ink-muted">{t("pairsInOrder")}</p>}
          </div>
        )}
        {groups.length > 0 && (
          <Field label={t("group")}>
            {(id) => (
              <Select
                id={id}
                value={groupId}
                onChange={(e) => {
                  setGroupId(e.target.value);
                  const members = db.group_members.filter((m) => m.group_id === e.target.value).map((m) => m.player_id);
                  if (e.target.value) setPicked(players.filter((p) => members.includes(p.id)).map((p) => p.id));
                }}
              >
                <option value="">{t("noGroup")}</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        )}
        <div>
          <div className="mb-2 flex justify-between t-label">
            {t("players")} <span className="num text-ink-muted">{picked.length}</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {players.map((p) => {
              const at = picked.indexOf(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={at >= 0}
                  onClick={() => {
                    setError(null);
                    setPicked(at >= 0 ? picked.filter((x) => x !== p.id) : [...picked, p.id]);
                  }}
                  className={cx("flex min-h-12 items-center gap-2 rounded-md border-2 px-2 text-start", at >= 0 ? "border-brand bg-brand-soft" : "border-divider")}
                >
                  <Avatar player={p} size={32} />
                  <span className="min-w-0 flex-1 truncate t-label">{p.nickname || p.name}</span>
                  {at >= 0 && pairs && !random && <span className="num t-caption">{Math.floor(at / 2) + 1}</span>}
                </button>
              );
            })}
          </div>
          {players.length < 2 && (
            <Button className="mt-3" size="sm" href="/players">
              {t("addPlayer")}
            </Button>
          )}
        </div>
        {error && (
          <p role="alert" className="text-negative">
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}
