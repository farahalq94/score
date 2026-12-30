"use client";

import { ArrowLeft, ArrowRight, Check, Crown, Plus, Search, Shuffle, Users, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { AgreedForfeit } from "@/components/forfeit";
import { forfeitAbout } from "@/lib/ai-forfeits";
import { Suspense, useEffect, useRef, useState } from "react";
import { GameEmblem, GroupBadge, KindPicker, PlusTag } from "@/components/bits";
import { AddFriend } from "@/components/friends";
import { RulesEditor } from "@/components/rules-editor";
import { Avatar, Button, Card, Field, Input, Loader, PageHeader, Segmented, Switch, cx } from "@/components/ui";
import { addNamedGame, createSession, findDuplicatePlayer, saveGroup, savePlayer, setPlayerGroups } from "@/lib/actions";
import { findGameByName, gameKind, gameName, nameKey, noteText, roundsSettings } from "@/lib/games";
import { usePlus } from "@/lib/hooks";
import type { Key } from "@/lib/i18n";
import { usePrefs } from "@/lib/store/prefs";
import { useStore } from "@/lib/store/store";
import type { Game, GameKind, ID, Mode, RoundsSettings } from "@/lib/types";

type Step = "game" | "group" | "players" | "teams" | "colors" | "rules" | "review";
const STEP_LABEL: Record<Step, Key> = {
  game: "stepGame",
  group: "stepGroup",
  players: "stepPlayers",
  teams: "stepTeams",
  colors: "stepTeams",
  rules: "stepRules",
  review: "stepReview",
};

/** datetime-local value in the device's timezone */
const localInput = (d = new Date()) => {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 6e4);
  return z.toISOString().slice(0, 16);
};

export default function NewGamePage() {
  return (
    <Suspense fallback={<Loader />}>
      <Wizard />
    </Suspense>
  );
}

function Wizard() {
  const { db, commit, toast } = useStore();
  const { t, lang } = usePrefs();
  const router = useRouter();
  const params = useSearchParams();

  const games = db.games.filter((g) => !g.archived_at).sort((a, b) => a.sort - b.sort);
  const [gameId, setGameId] = useState<ID>(params.get("game") ?? "");
  const [groupId, setGroupId] = useState<ID>(params.get("group") ?? "");
  const [selected, setSelected] = useState<ID[]>([]);
  const [mode, setMode] = useState<Mode>("individual");
  const [teams, setTeams] = useState<{ name: string; playerIds: ID[] }[]>([]);
  const [rules, setRules] = useState<RoundsSettings | null>(null);
  const [colors, setColors] = useState<{ white: ID; black: ID } | null>(null);
  const [startedAt, setStartedAt] = useState(localInput());
  const [step, setStep] = useState<Step>(params.get("game") ? "group" : "game");
  const [forfeit, setForfeit] = useState<string>();
  const [error, setError] = useState<string | null>(null);

  const plus = usePlus();
  const game = games.find((g) => g.id === gameId);
  const needsPlus = Boolean(game) && plus.isLocked(game);

  // a link straight to a paid game leads to Game Night Plus instead
  useEffect(() => {
    if (needsPlus) router.replace("/plus");
  }, [needsPlus, router]);
  const isChess = game?.engine === "chess";

  // pick defaults when the game changes
  useEffect(() => {
    if (!game) return;
    if (game.engine === "chess") {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- derived defaults for the chosen game
      setRules(null);
      setMode("individual");
    } else {
      const r = roundsSettings(game.settings);
      setRules(r);
      setMode(r.defaultMode);
    }
  }, [game]);

  // rebuild teams when players or team count change
  const teamCount = rules?.teamCount ?? 2;
  useEffect(() => {
    if (mode !== "teams") return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- keep teams in sync with the player selection
    setTeams((prev) => {
      const names = Array.from({ length: teamCount }, (_, i) => prev[i]?.name || `${t("team")} ${i + 1}`);
      const keep = names.map((name, i) => ({ name, playerIds: (prev[i]?.playerIds ?? []).filter((p) => selected.includes(p)) }));
      const placed = new Set(keep.flatMap((x) => x.playerIds));
      for (const p of selected) {
        if (placed.has(p)) continue;
        const smallest = keep.reduce((m, x, i) => (x.playerIds.length < keep[m].playerIds.length ? i : m), 0);
        keep[smallest].playerIds.push(p);
      }
      return keep;
    });
  }, [selected, mode, teamCount, t]);

  useEffect(() => {
    if (!isChess) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- keep colours in sync with the selection
    setColors(selected.length === 2 ? { white: selected[0], black: selected[1] } : null);
  }, [isChess, selected]);

  const steps: Step[] = (() => {
    if (!game) return ["game", "group", "players", "teams", "rules", "review"];
    if (isChess) return ["game", "group", "players", "colors", "review"];
    const r = roundsSettings(game.settings);
    return ["game", "group", "players", ...(r.modes.length > 1 || r.modes[0] === "teams" ? (["teams"] as Step[]) : []), "rules", "review"];
  })();
  const idx = steps.indexOf(step);

  const minP = isChess ? 2 : (rules?.minPlayers ?? 2);
  const maxP = isChess ? 2 : (rules?.maxPlayers ?? 8);

  const validate = (s: Step): string | null => {
    if (s === "game" && !game) return t("chooseGame");
    if (s === "players") {
      if (selected.length < minP) return t("needPlayers", { n: minP });
      if (selected.length > maxP) return t("tooManyPlayers", { n: maxP });
    }
    if (s === "teams" && mode === "teams" && teams.some((x) => x.playerIds.length === 0)) return t("emptyTeam");
    return null;
  };
  const go = (dir: 1 | -1) => {
    if (dir === 1) {
      const e = validate(step);
      if (e) return setError(e);
    }
    setError(null);
    const next = steps[idx + dir];
    if (next) {
      setStep(next);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const start = () => {
    for (const s of steps) {
      const e = validate(s);
      if (e) {
        setStep(s);
        return setError(e);
      }
    }
    if (!game) return;
    let id = "";
    commit((d) => {
      const r = createSession(d, {
        gameId: game.id,
        groupId: groupId || null,
        mode: isChess ? "individual" : mode,
        settings: isChess ? game.settings : { ...rules!, defaultMode: mode },
        players: selected,
        teams: mode === "teams" && !isChess ? teams : undefined,
        chess: isChess && colors ? colors : undefined,
        startedAt: new Date(startedAt).toISOString(),
        forfeit,
      });
      id = r.id;
      return r.db;
    });
    router.push(`/play/${id}`);
  };

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={t("newGameTitle")} />
      {/* stepper */}
      <div className="mb-8">
        <div className="mb-2 flex items-baseline justify-between gap-3">
          <span className="t-label">{t(STEP_LABEL[step])}</span>
          <span className="t-caption text-ink-muted">{t("stepOf", { n: idx + 1, m: steps.length })}</span>
        </div>
        <ol className="flex gap-1.5">
          {steps.map((s, i) => (
            <li key={s} className="flex-1">
              <button
                type="button"
                disabled={i >= idx}
                onClick={() => setStep(s)}
                aria-current={s === step ? "step" : undefined}
                aria-label={t(STEP_LABEL[s])}
                className="group block w-full py-2"
              >
                <span
                  className={cx(
                    "block h-1.5 rounded-full transition-colors",
                    i === idx ? "bg-brand" : i < idx ? "bg-brand/55 group-hover:bg-brand" : "bg-surface-300",
                  )}
                />
              </button>
            </li>
          ))}
        </ol>
      </div>

      <div key={step} className="anim-rise">
        {step === "game" && (
          <GameStep
            games={games}
            gameId={gameId}
            autoFocus={params.get("add") === "1"}
            onPick={(id) => {
              setGameId(id);
              setError(null);
              setStep("group");
              window.scrollTo({ top: 0 });
            }}
          />
        )}

        {step === "group" && <GroupStep groupId={groupId} setGroupId={setGroupId} onPick={() => go(1)} />}

        {step === "players" && (
          <PlayersStep
            groupId={groupId}
            selected={selected}
            setSelected={setSelected}
            max={maxP}
            onQuickAdd={(name) => {
              const dup = findDuplicatePlayer(db, name, null);
              if (dup) {
                if (!selected.includes(dup.id)) setSelected((s) => [...s, dup.id]);
                if (groupId) commit((d) => setPlayerGroups(d, dup.id, [...new Set([...d.group_members.filter((m) => m.player_id === dup.id).map((m) => m.group_id), groupId])]));
                return;
              }
              let nid = "";
              commit((d) => {
                const r = savePlayer(d, { name, groupIds: groupId ? [groupId] : [] });
                nid = r.id;
                return r.db;
              });
              setSelected((s) => [...s, nid]);
              toast(t("saved"));
            }}
          />
        )}

        {step === "teams" && rules && (
          <section className="flex flex-col gap-5">
            <h2 className="t-h2">{t(rules.modes.length > 1 ? "allowedModes" : "teamsMode")}</h2>
            {rules.modes.length > 1 && (
              <Segmented
                value={mode}
                onChange={setMode}
                options={rules.modes.map((m) => ({ value: m, label: m === "teams" ? t("teamsMode") : t("individual") }))}
              />
            )}
            {mode === "teams" && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="t-label">{t("teamCount")}</span>
                    <Segmented
                      value={String(teamCount)}
                      onChange={(v) => setRules({ ...rules, teamCount: Number(v) })}
                      options={[2, 3, 4].filter((n) => n <= Math.max(2, selected.length)).map((n) => ({ value: String(n), label: n }))}
                    />
                  </div>
                  <Button
                    size="sm"
                    icon={<Shuffle className="size-4" />}
                    onClick={() => {
                      const sh = [...selected].sort(() => Math.random() - 0.5);
                      setTeams((prev) => prev.map((tm, i) => ({ ...tm, playerIds: sh.filter((_, k) => k % prev.length === i) })));
                    }}
                  >
                    {t("shuffleTeams")}
                  </Button>
                </div>
                <p className="t-caption text-ink-muted">{t("tapToMove")}</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {teams.map((tm, i) => (
                    <Card key={i} className="p-4">
                      <Input maxLength={80}
                        aria-label={t("teamName")}
                        value={tm.name}
                        onChange={(e) => setTeams((prev) => prev.map((x, k) => (k === i ? { ...x, name: e.target.value } : x)))}
                        className="mb-3 font-medium"
                      />
                      <div className="flex min-h-12 flex-wrap gap-2">
                        {tm.playerIds.map((pid) => {
                          const p = db.players.find((x) => x.id === pid);
                          return (
                            <button
                              key={pid}
                              type="button"
                              onClick={() =>
                                setTeams((prev) =>
                                  prev.map((x, k) =>
                                    k === i
                                      ? { ...x, playerIds: x.playerIds.filter((y) => y !== pid) }
                                      : k === (i + 1) % prev.length
                                        ? { ...x, playerIds: [...x.playerIds, pid] }
                                        : x,
                                  ),
                                )
                              }
                              className="flex min-h-11 items-center gap-2 rounded-full bg-surface-300 py-1 ps-1 pe-3 t-label hover:bg-brand-soft"
                            >
                              <Avatar player={p} size={32} />
                              {p?.nickname || p?.name}
                              <ArrowRight className="size-3.5 text-ink-muted rtl:rotate-180" />
                            </button>
                          );
                        })}
                        {tm.playerIds.length === 0 && <span className="t-caption text-ink-muted">—</span>}
                      </div>
                    </Card>
                  ))}
                </div>
              </>
            )}
          </section>
        )}

        {step === "colors" && colors && (
          <section className="flex flex-col gap-5">
            <h2 className="t-h2">{t("stepTeams")}</h2>
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
              {(["white", "black"] as const).map((side, i) => {
                const p = db.players.find((x) => x.id === colors[side]);
                const card = (
                  <div
                    key={side}
                    className={cx(
                      "flex flex-col items-center gap-3 rounded-lg p-6 text-center shadow-card",
                      side === "white" ? "bg-[#f4f0e8] text-[#15111f]" : "bg-[#15111f] text-[#f4f0e8] border border-divider",
                    )}
                  >
                    <Avatar player={p} size={64} />
                    <span className="t-h2">{p?.nickname || p?.name}</span>
                    <span className="t-caption opacity-75">{side === "white" ? t("whitePlayer") : t("blackPlayer")}</span>
                  </div>
                );
                return i === 0 ? (
                  card
                ) : (
                  <div key="wrap" className="contents">
                    <Button
                      variant="secondary"
                      onClick={() => setColors({ white: colors.black, black: colors.white })}
                      icon={<Shuffle className="size-4" />}
                      aria-label={t("swapColors")}
                    >
                      <span className="hidden sm:inline">{t("swapColors")}</span>
                    </Button>
                    {card}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {step === "rules" && rules && (
          <section className="flex flex-col gap-4">
            <div>
              <h2 className="t-h2">{t("rulesForGame")}</h2>
              <p className="t-caption text-ink-muted">{t("rulesOnlyThis")}</p>
            </div>
            {rules.rulesNote && <p className="rounded-md bg-brand-soft px-4 py-3 t-caption">{noteText(rules.rulesNote, lang)}</p>}
            <Card>
              <RulesEditor value={rules} onChange={setRules} showModes={false} compact />
            </Card>
          </section>
        )}

        {step === "review" && game && (
          <section className="flex flex-col gap-5">
            <h2 className="t-h2">{t("review")}</h2>
            <Card className="relative overflow-hidden">
              <div className="hero-glow opacity-60" />
              <div className="relative flex flex-col gap-5">
                <div className="flex items-center gap-4">
                  <GameEmblem game={game} size="lg" />
                  <div>
                    <div className="t-h2">{gameName(game, lang)}</div>
                    <div className="t-caption text-ink-muted">
                      {db.groups.find((g) => g.id === groupId)?.name ?? t("noGroup")}
                      {rules &&
                        ` · ${rules.direction === "high" ? t("highestWins") : t("lowestWins")} · ${
                          rules.end === "target"
                            ? t("firstTo", { n: rules.target ?? "—" })
                            : rules.end === "rounds"
                              ? t("afterRounds", { n: rules.rounds ?? "—" })
                              : t("endManual")
                        }`}
                    </div>
                  </div>
                </div>
                {isChess && colors ? (
                  <div className="flex items-center justify-center gap-4 t-h2">
                    <span>♔ {db.players.find((p) => p.id === colors.white)?.name}</span>
                    <span className="text-ink-muted t-label">{t("vs")}</span>
                    <span>♚ {db.players.find((p) => p.id === colors.black)?.name}</span>
                  </div>
                ) : mode === "teams" ? (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {teams.map((tm, i) => (
                      <div key={i} className="rounded-md bg-surface-300/60 p-3">
                        <div className="t-label mb-2">{tm.name}</div>
                        <div className="flex flex-wrap gap-2">
                          {tm.playerIds.map((pid) => {
                            const p = db.players.find((x) => x.id === pid);
                            return (
                              <span key={pid} className="flex items-center gap-1.5 t-caption">
                                <Avatar player={p} size={26} /> {p?.nickname || p?.name}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-3">
                    {selected.map((pid) => {
                      const p = db.players.find((x) => x.id === pid);
                      return (
                        <span key={pid} className="flex items-center gap-2 rounded-full bg-surface-300/60 py-1 ps-1 pe-3 t-label">
                          <Avatar player={p} size={30} /> {p?.nickname || p?.name}
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            </Card>
            {/* no link away from here: it would lose the choices made so far */}
            <AgreedForfeit value={forfeit} team={!isChess && mode === "teams"} about={game && forfeitAbout(game)} canEdit={false} onChange={setForfeit} />
            <Field label={`${t("date")} · ${t("time")}`}>
              {(id) => <Input id={id} type="datetime-local" value={startedAt} onChange={(e) => setStartedAt(e.target.value)} />}
            </Field>
          </section>
        )}
      </div>

      {error && (
        <p className="mt-5 rounded-md border border-negative/50 px-4 py-3 t-label text-negative" role="alert">
          {error}
        </p>
      )}

      <div className={cx("sticky bottom-24 z-20 mt-8 flex items-center justify-between gap-3 rounded-lg bg-surface-200/90 p-3 shadow-raised backdrop-blur-lg lg:bottom-4", step === "game" && "hidden")}>
        <Button variant="ghost" onClick={() => (idx > 0 ? go(-1) : router.back())} icon={<ArrowLeft className="size-4 rtl:rotate-180" />}>
          {t("back")}
        </Button>
        {step === "players" && (
          <span className="t-caption text-ink-muted num">
            {selected.length} / {maxP}
          </span>
        )}
        {step === "review" ? (
          <Button variant="primary" size="lg" onClick={start} icon={<Crown className="size-5" />}>
            {t("startGame")}
          </Button>
        ) : step !== "game" ? (
          <Button variant="primary" onClick={() => go(1)}>
            {t("next")} <ArrowRight className="size-4 rtl:rotate-180" />
          </Button>
        ) : (
          <span />
        )}
      </div>
    </div>
  );
}

function GameStep({ games, gameId, autoFocus, onPick }: { games: Game[]; gameId: ID; autoFocus: boolean; onPick: (id: ID) => void }) {
  const { commit, toast } = useStore();
  const { t, lang } = usePrefs();
  const plus = usePlus();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<GameKind | null>(null);
  const [err, setErr] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const name = q.trim();
  const key = nameKey(q);
  const shown = games.filter((g) => !key || nameKey(`${g.name_en} ${g.name_ar}`).includes(key));
  const isNew = Boolean(key) && !findGameByName(games, name);

  return (
    <section className="flex flex-col gap-5">
      <h2 className="t-h2">{t("chooseGame")}</h2>
      <div className="relative">
        <Search className="pointer-events-none absolute start-4 top-1/2 size-5 -translate-y-1/2 text-ink-muted" />
        <Input
          ref={inputRef}
          value={q}
          maxLength={40}
          autoFocus={autoFocus}
          autoComplete="off"
          enterKeyHint="done"
          aria-label={t("gameSearchPh")}
          placeholder={t("gameSearchPh")}
          onChange={(e) => {
            setQ(e.target.value);
            setErr(false);
          }}
          className="min-h-13 rounded-md ps-12"
        />
      </div>

      {shown.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {shown.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => onPick(g.id)}
              className={cx(
                "relative flex min-h-36 flex-col items-center justify-center gap-3 rounded-lg bg-surface-200 p-4 text-center shadow-card transition-transform hover:-translate-y-0.5 active:scale-[0.98]",
                gameId === g.id && "ring-2 ring-brand",
              )}
            >
              <GameEmblem game={g} size="lg" />
              {plus.showTag(g) && <PlusTag />}
              <span className="w-full min-w-0">
                <span className="line-clamp-2 font-medium [overflow-wrap:anywhere]">{gameName(g, lang)}</span>
                <span className="block t-caption text-ink-muted">{t(`kind_${gameKind(g)}`)}</span>
              </span>
            </button>
          ))}
          {!key && (
            <button
              type="button"
              onClick={() => inputRef.current?.focus()}
              className="flex min-h-36 flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed border-border/60 p-4 text-center transition-colors hover:border-brand"
            >
              <span className="flex size-14 items-center justify-center rounded-md bg-brand-soft text-brand">
                <Plus className="size-7" />
              </span>
              <span>
                <span className="block font-medium">{t("anotherGame")}</span>
                <span className="block t-caption text-ink-muted">{t("anotherGameSub")}</span>
              </span>
            </button>
          )}
        </div>
      )}

      {isNew && (
        <form
          className="anim-rise flex flex-col gap-4 rounded-lg bg-surface-200 p-4 shadow-card sm:p-6"
          onSubmit={(e) => {
            e.preventDefault();
            if (plus.locked) return router.push("/plus");
            if (!kind) return setErr(true);
            let id = "";
            commit((d) => {
              const r = addNamedGame(d, name, kind);
              id = r.id;
              return r.db;
            });
            toast(t("saved"));
            onPick(id);
          }}
        >
          <div>
            <h3 className="t-h2 [overflow-wrap:anywhere]">{t("addNamed", { n: name })}</h3>
            <p className="t-caption text-ink-muted">{t("addNamedSub")}</p>
          </div>
          <div>
            <div className="mb-2 t-label">{t("gameTypeQ")}</div>
            <KindPicker
              value={kind}
              onChange={(k) => {
                setKind(k);
                setErr(false);
              }}
            />
            {err && (
              <p role="alert" className="mt-2 t-caption text-negative">
                {t("pickType")}
              </p>
            )}
          </div>
          <Button type="submit" variant="primary" size="lg" icon={<Plus className="size-5" />}>
            {t("addContinue")}
          </Button>
        </form>
      )}
    </section>
  );
}

function GroupStep({ groupId, setGroupId, onPick }: { groupId: ID; setGroupId: (g: ID) => void; onPick: () => void }) {
  const { db, commit } = useStore();
  const { t } = usePrefs();
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const groups = db.groups.filter((g) => !g.archived_at);
  const count = (gid: ID) => db.group_members.filter((m) => m.group_id === gid).length;

  return (
    <section>
      <h2 className="t-h2 mb-4">{t("chooseGroup")}</h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {groups.map((g) => (
          <button
            key={g.id}
            type="button"
            onClick={() => {
              setGroupId(g.id);
              onPick();
            }}
            className={cx(
              "flex min-h-18 items-center gap-3 rounded-lg p-4 text-start transition-all",
              groupId === g.id ? "bg-brand-soft ring-2 ring-brand" : "bg-surface-200 shadow-card hover:-translate-y-0.5",
            )}
          >
            <GroupBadge color={g.color} icon={g.icon} size={44} />
            <span className="min-w-0 flex-1">
              <span className="block truncate t-label text-[16px]">{g.name}</span>
              <span className="block t-caption text-ink-muted">
                {count(g.id)} {t("membersCount")}
              </span>
            </span>
            {groupId === g.id && <Check className="size-5 text-brand" />}
          </button>
        ))}
        <button
          type="button"
          onClick={() => {
            setGroupId("");
            onPick();
          }}
          className={cx(
            "flex min-h-18 items-center gap-3 rounded-lg border border-dashed p-4 text-start",
            groupId === "" ? "border-brand bg-brand-soft" : "border-divider hover:border-border",
          )}
        >
          <span className="flex size-11 items-center justify-center rounded-md bg-surface-300">
            <Users className="size-5 text-ink-muted" />
          </span>
          <span className="t-label">{t("noGroup")}</span>
        </button>
      </div>
      <div className="mt-4">
        {creating ? (
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!name.trim()) return;
              let id = "";
              commit((d) => {
                const r = saveGroup(d, { name });
                id = r.id;
                return r.db;
              });
              setGroupId(id);
              setCreating(false);
              setName("");
              onPick();
            }}
          >
            <Input maxLength={80} autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder={t("groupName")} />
            <Button type="submit" variant="primary">
              {t("add")}
            </Button>
          </form>
        ) : (
          <Button variant="ghost" icon={<Plus className="size-4" />} onClick={() => setCreating(true)}>
            {t("createGroupInline")}
          </Button>
        )}
      </div>
    </section>
  );
}

function PlayersStep({
  groupId,
  selected,
  setSelected,
  max,
  onQuickAdd,
}: {
  groupId: ID;
  selected: ID[];
  setSelected: React.Dispatch<React.SetStateAction<ID[]>>;
  max: number;
  onQuickAdd: (name: string) => void;
}) {
  const { db, backend } = useStore();
  const { t } = usePrefs();
  const [inviting, setInviting] = useState(false);
  const [q, setQ] = useState("");
  const [showAll, setShowAll] = useState(!groupId);
  const [newName, setNewName] = useState("");
  const members = new Set(db.group_members.filter((m) => m.group_id === groupId).map((m) => m.player_id));
  const list = db.players
    .filter((p) => !p.archived_at)
    .filter((p) => showAll || !groupId || members.has(p.id))
    .filter((p) => !q || `${p.name} ${p.nickname ?? ""}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => Number(members.has(b.id)) - Number(members.has(a.id)) || a.name.localeCompare(b.name));
  const toggle = (id: ID) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  return (
    <section className="flex flex-col gap-4">
      <h2 className="t-h2">{t("choosePlayers")}</h2>
      {/* selected strip */}
      <div className="min-h-14 rounded-lg bg-surface-200 p-3 shadow-card">
        <div className="t-caption text-ink-muted mb-2">
          {t("selectedPlayers")} <span className="num">({selected.length})</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {selected.map((id) => {
            const p = db.players.find((x) => x.id === id);
            return (
              <button
                key={id}
                type="button"
                onClick={() => toggle(id)}
                className="anim-pop flex min-h-10 items-center gap-2 rounded-full bg-brand-soft py-1 ps-1 pe-2.5 t-label"
                aria-label={`${t("delete")} ${p?.name}`}
              >
                <Avatar player={p} size={30} />
                {p?.nickname || p?.name}
                <X className="size-4 text-ink-muted" />
              </button>
            );
          })}
          {selected.length === 0 && <span className="t-caption text-ink-muted">—</span>}
        </div>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("searchPlayers")} className="ps-9" />
        </div>
        {groupId && (
          <div className="rounded-md bg-surface-300/50 px-3 sm:w-60">
            <Switch checked={showAll} onChange={setShowAll} label={t("showAllPlayers")} />
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {list.map((p) => {
          const on = selected.includes(p.id);
          const full = !on && selected.length >= max;
          return (
            <button
              key={p.id}
              type="button"
              disabled={full}
              aria-pressed={on}
              onClick={() => toggle(p.id)}
              className={cx(
                "relative flex min-h-16 items-center gap-3 rounded-md p-2.5 text-start transition-all disabled:opacity-40",
                on ? "bg-brand-soft ring-2 ring-brand" : "bg-surface-200 shadow-card hover:bg-surface-300",
              )}
            >
              <Avatar player={p} size={40} />
              <span className="min-w-0">
                <span className="block truncate t-label">{p.name}</span>
                {p.nickname && <span className="block truncate t-caption text-ink-muted">{p.nickname}</span>}
              </span>
              {on && (
                <span className="absolute end-2 top-2 flex size-5 items-center justify-center rounded-full bg-brand text-on-brand">
                  <Check className="size-3.5" />
                </span>
              )}
            </button>
          );
        })}
      </div>

      {backend === "supabase" ? (
        <>
          <Button size="lg" icon={<Plus className="size-5" />} onClick={() => setInviting(true)}>
            {t("addPlayer")}
          </Button>
          <p className="t-caption text-ink-muted">{t("playersNeedAccounts")}</p>
          {inviting && <AddFriend onClose={() => setInviting(false)} />}
        </>
      ) : (
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!newName.trim()) return;
            onQuickAdd(newName.trim());
            setNewName("");
          }}
        >
          <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder={t("quickAddPlaceholder")} aria-label={t("quickAddPlayer")} />
          <Button type="submit" icon={<Plus className="size-4" />}>
            {t("quickAddPlayer")}
          </Button>
        </form>
      )}
    </section>
  );
}
