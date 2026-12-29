"use client";

import { ChevronDown, Eye, EyeOff, Play, Plus, SlidersHorizontal, Trash2 } from "lucide-react";
import { useState } from "react";
import { GAME_ICONS, GameEmblem, GameTile3D, KindPicker, PlusTag } from "@/components/bits";
import { RulesEditor } from "@/components/rules-editor";
import { Button, Chip, Field, IconButton, Input, Modal, PageHeader, cx, useConfirm } from "@/components/ui";
import { deleteGame, saveGame } from "@/lib/actions";
import { DEFAULT_ROUNDS, GAME_KINDS, KIND_KEYS, findGameByName, gameKind, gameName, isRounds, kindRules, noteText, roundsSettings } from "@/lib/games";
import { usePlus } from "@/lib/hooks";
import { usePrefs } from "@/lib/store/prefs";
import { useStore } from "@/lib/store/store";
import type { ChessSettings, Game, GameKind, RoundsSettings } from "@/lib/types";

export default function GamesPage() {
  const { db, commit } = useStore();
  const { t, lang } = usePrefs();
  const plus = usePlus();
  const [editing, setEditing] = useState<Game | "new" | null>(null);
  const [filter, setFilter] = useState<GameKind | null>(null);
  const confirm = useConfirm();
  const all = [...db.games].sort((a, b) => Number(!!a.archived_at) - Number(!!b.archived_at) || a.sort - b.sort);
  const kinds = KIND_KEYS.filter((k) => all.some((g) => gameKind(g) === k));
  const shownKind = filter && kinds.includes(filter) ? filter : null;
  const games = all.filter((g) => !shownKind || gameKind(g) === shownKind);

  return (
    <>
      <PageHeader
        title={t("gamesTitle")}
        sub={t("gamesSub")}
        actions={
          <Button variant="primary" icon={<Plus className="size-5" />} onClick={() => setEditing("new")}>
            {t("addGame")}
          </Button>
        }
      />
      {kinds.length > 1 && (
        <div className="mb-6 flex flex-wrap gap-2" aria-label={t("gameType")}>
          <Chip active={!shownKind} onClick={() => setFilter(null)}>
            {t("all")}
          </Chip>
          {kinds.map((k) => (
            <Chip key={k} active={shownKind === k} onClick={() => setFilter(k)}>
              {t(`kind_${k}`)}
            </Chip>
          ))}
        </div>
      )}
      <ul className="grid gap-4 md:grid-cols-2">
        {games.map((g, i) => {
          const played = db.sessions.filter((s) => s.game_id === g.id && s.status === "completed").length;
          const other = lang === "ar" ? g.name_en : g.name_ar;
          const used = db.sessions.some((s) => s.game_id === g.id);
          const r = isRounds(g.settings) ? roundsSettings(g.settings) : null;
          return (
            <li key={g.id} className={cx("anim-rise", g.archived_at && "opacity-60")} style={{ animationDelay: `${i * 40}ms` }}>
              <div className="flex h-full flex-col gap-4 rounded-lg bg-surface-200 p-5 shadow-card">
                <div className="flex items-start gap-4">
                  <GameEmblem game={g} size="lg" />
                  <div className="min-w-0 flex-1">
                    <div className="t-h2 [overflow-wrap:anywhere]">{gameName(g, lang)}</div>
                    <div className="t-caption text-ink-muted">
                      {other !== gameName(g, lang) && <bdi>{other}</bdi>}
                      {other !== gameName(g, lang) && " · "}
                      {t(`kind_${gameKind(g)}`)}
                    </div>
                  </div>
                  <div className="text-end">
                    <div className="t-score text-[22px]">{played}</div>
                    <div className="t-caption text-ink-muted">{t("gamesPlayed")}</div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5 t-caption">
                  {plus.showTag(g) && <PlusTag className="" />}
                  {g.engine === "chess" ? (
                    <Tag>{t("engineChess")}</Tag>
                  ) : (
                    r && (
                      <>
                        <Tag>{r.modes.map((m) => (m === "teams" ? t("teamsMode") : t("individual"))).join(" / ")}</Tag>
                        <Tag>{r.direction === "high" ? t("highestWins") : t("lowestWins")}</Tag>
                        <Tag>
                          {r.end === "target"
                            ? t("firstTo", { n: r.target ?? "—" })
                            : r.end === "rounds"
                              ? t("afterRounds", { n: r.rounds ?? "—" })
                              : t("endManual")}
                        </Tag>
                        <Tag>
                          <bdi dir="ltr">{r.minPlayers}–{r.maxPlayers}</bdi> {t("players").toLowerCase()}
                        </Tag>
                      </>
                    )
                  )}
                </div>
                {r?.rulesNote && <p className="t-caption text-ink-muted">{noteText(r.rulesNote, lang)}</p>}
                <div className="mt-auto flex flex-wrap items-center gap-2">
                  {!g.archived_at && (
                    <Button size="sm" variant="primary" href={`/play/new?game=${g.id}`} icon={<Play className="size-4" />}>
                      {t("navPlay")}
                    </Button>
                  )}
                  <Button size="sm" icon={<SlidersHorizontal className="size-4" />} onClick={() => setEditing(g)}>
                    {t("editRules")}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={g.archived_at ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
                    onClick={async () => {
                      if (!g.archived_at && !(await confirm({ title: t("hideGameQ", { name: gameName(g, lang) }), body: t("hideGameBody"), confirmLabel: t("archiveGame") }))) return;
                      commit((d) => saveGame(d, { id: g.id, archived_at: g.archived_at ? null : new Date().toISOString() }));
                    }}
                  >
                    {g.archived_at ? t("restoreGame") : t("archiveGame")}
                  </Button>
                  {!g.is_builtin && !used && (
                    <IconButton
                      label={t("deleteGame")}
                      tone="danger"
                      className="ms-auto"
                      onClick={async () => {
                        if (await confirm({ title: t("removeGameQ"), body: t("removeGameBody"), confirmLabel: t("delete"), danger: true }))
                          commit((d) => deleteGame(d, g.id));
                      }}
                    >
                      <Trash2 className="size-4" />
                    </IconButton>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      {editing && <GameEditor game={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function Tag({ children }: { children: React.ReactNode }) {
  return <span className="rounded-sm bg-surface-300 px-2 py-1 text-ink">{children}</span>;
}

function GameEditor({ game, onClose }: { game: Game | null; onClose: () => void }) {
  const { t } = usePrefs();
  const { db, commit, toast } = useStore();
  const [nameEn, setNameEn] = useState(game?.name_en ?? "");
  const [kind, setKind] = useState<GameKind | null>(game ? gameKind(game) : null);
  const [touched, setTouched] = useState(false);
  const [presetOf, setPresetOf] = useState<GameKind | null>(null); // remounts the rules form when a preset is applied
  const [kindErr, setKindErr] = useState(false);
  const [nameAr, setNameAr] = useState(game?.name_ar ?? "");
  const [icon, setIcon] = useState(game?.icon ?? "star");
  const [rules, setRules] = useState<RoundsSettings>(game ? roundsSettings(game.settings) : { ...DEFAULT_ROUNDS });
  const [chess, setChess] = useState<ChessSettings>(
    game?.engine === "chess" ? (game.settings as ChessSettings) : { timeControl: "" },
  );
  const [err, setErr] = useState<string | null>(null);
  const isChess = game?.engine === "chess";

  const pickKind = (k: GameKind) => {
    // follow the type's icon and starting rules until the user has chosen their own
    if (!game || icon === GAME_KINDS[gameKind(game)].icon || (kind && icon === GAME_KINDS[kind].icon)) setIcon(GAME_KINDS[k].icon);
    if (!game && !touched) {
      setRules(kindRules(k));
      setPresetOf(k);
    } else setRules({ ...rules, kind: k });
    setKind(k);
    setKindErr(false);
  };

  const save = () => {
    if (!nameEn.trim() && !nameAr.trim()) return setErr(t("nameRequired"));
    if ([nameEn, nameAr].some((n) => findGameByName(db.games, n, game?.id))) return setErr(t("gameExists"));
    if (!kind) return setKindErr(true);
    commit((d) =>
      saveGame(d, {
        id: game?.id,
        name_en: nameEn.trim() || nameAr.trim(),
        name_ar: nameAr.trim() || nameEn.trim(),
        icon,
        settings: isChess ? chess : rules,
      }),
    );
    toast(t("saved"));
    onClose();
  };

  return (
    <Modal
      open
      wide
      onClose={onClose}
      title={game ? t("editRules") : t("addGame")}
      footer={
        <>
          <Button onClick={onClose}>{t("cancel")}</Button>
          <Button variant="primary" onClick={save}>
            {t("save")}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        {game ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("nameEn")} error={err}>
              {(id) => <Input maxLength={80} id={id} value={nameEn} onChange={(e) => setNameEn(e.target.value)} dir="ltr" />}
            </Field>
            <Field label={t("nameAr")}>
              {(id) => <Input maxLength={80} id={id} value={nameAr} onChange={(e) => setNameAr(e.target.value)} dir="rtl" lang="ar" />}
            </Field>
          </div>
        ) : (
          <Field label={t("gameNameLabel")} error={err}>
            {(id) => (
              <Input
                id={id}
                value={nameEn}
                maxLength={40}
                autoComplete="off"
                dir="auto"
                placeholder={t("gameNamePh")}
                onChange={(e) => {
                  setNameEn(e.target.value);
                  setErr(null);
                }}
              />
            )}
          </Field>
        )}
        {!isChess && (
          <div>
            <div className="t-label mb-2">{t("gameType")}</div>
            <KindPicker value={kind} onChange={pickKind} />
            {kindErr && (
              <p role="alert" className="mt-2 t-caption text-negative">
                {t("pickType")}
              </p>
            )}
          </div>
        )}
        <div>
          <div className="t-label mb-2">{t("groupIcon")}</div>
          <div className="flex flex-wrap gap-2">
            {GAME_ICONS.map((k) => (
              <button
                key={k}
                type="button"
                aria-label={k}
                aria-pressed={icon === k}
                onClick={() => setIcon(k)}
                className={cx(
                  "flex size-14 items-center justify-center rounded-lg border-2",
                  icon === k ? "border-brand" : "border-transparent",
                )}
              >
                <GameTile3D icon={k} size="sm" quiet={icon !== k} />
              </button>
            ))}
          </div>
        </div>
        <details open={!!game} className="group border-t border-divider pt-4">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-sm [&::-webkit-details-marker]:hidden">
            <span>
              <span className="block t-label">{game ? t("scoringEngine") : t("scoringOptional")}</span>
              <span className="block t-caption text-ink-muted">
                {isChess ? t("engineChess") : game ? t("engineRounds") : t("scoringOptionalSub")}
              </span>
            </span>
            <ChevronDown className="size-5 shrink-0 text-ink-muted transition-transform group-open:rotate-180" />
          </summary>
          <div className="pt-4">
            {isChess ? (
              <Field label={t("timeControl")}>
                {(id) => <Input maxLength={80} id={id} value={chess.timeControl} placeholder="10+0" onChange={(e) => setChess({ timeControl: e.target.value })} />}
              </Field>
            ) : (
              <RulesEditor
                key={presetOf}
                value={rules}
                onChange={(r) => {
                  setTouched(true);
                  setRules(r);
                }}
              />
            )}
          </div>
        </details>
      </div>
    </Modal>
  );
}
