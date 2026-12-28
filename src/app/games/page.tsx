"use client";

import { Eye, EyeOff, Plus, SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { GAME_ICONS, GameTile3D } from "@/components/bits";
import { RulesEditor } from "@/components/rules-editor";
import { Button, Field, Input, Modal, PageHeader, cx } from "@/components/ui";
import { saveGame } from "@/lib/actions";
import { DEFAULT_ROUNDS, gameName, isRounds, roundsSettings } from "@/lib/games";
import { usePrefs } from "@/lib/store/prefs";
import { useStore } from "@/lib/store/store";
import type { ChessSettings, Game, RoundsSettings } from "@/lib/types";

export default function GamesPage() {
  const { db, commit } = useStore();
  const { t, lang } = usePrefs();
  const [editing, setEditing] = useState<Game | "new" | null>(null);
  const games = [...db.games].sort((a, b) => a.sort - b.sort);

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
      <ul className="grid gap-4 md:grid-cols-2">
        {games.map((g, i) => {
          const played = db.sessions.filter((s) => s.game_id === g.id && s.status === "completed").length;
          const r = isRounds(g.settings) ? roundsSettings(g.settings) : null;
          return (
            <li key={g.id} className={cx("anim-rise", g.archived_at && "opacity-60")} style={{ animationDelay: `${i * 40}ms` }}>
              <div className="flex h-full flex-col gap-4 rounded-lg bg-surface-200 p-5 shadow-card">
                <div className="flex items-start gap-4">
                  <GameTile3D icon={g.icon} size="lg" />
                  <div className="min-w-0 flex-1">
                    <div className="t-h2">{gameName(g, lang)}</div>
                    <div className="t-caption text-ink-muted" lang={lang === "ar" ? "en" : "ar"}>
                      {lang === "ar" ? g.name_en : g.name_ar} · {g.is_builtin ? t("builtIn") : t("custom")}
                    </div>
                  </div>
                  <div className="text-end">
                    <div className="t-score text-[22px]">{played}</div>
                    <div className="t-caption text-ink-muted">{t("gamesPlayed")}</div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5 t-caption">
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
                {r?.rulesNote && <p className="t-caption text-ink-muted">{r.rulesNote}</p>}
                <div className="mt-auto flex flex-wrap gap-2">
                  <Button size="sm" icon={<SlidersHorizontal className="size-4" />} onClick={() => setEditing(g)}>
                    {t("editRules")}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={g.archived_at ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
                    onClick={() =>
                      commit((d) => saveGame(d, { id: g.id, archived_at: g.archived_at ? null : new Date().toISOString() }))
                    }
                  >
                    {g.archived_at ? t("restoreGame") : t("archiveGame")}
                  </Button>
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
  const { commit, toast } = useStore();
  const [nameEn, setNameEn] = useState(game?.name_en ?? "");
  const [nameAr, setNameAr] = useState(game?.name_ar ?? "");
  const [icon, setIcon] = useState(game?.icon ?? "cards");
  const [rules, setRules] = useState<RoundsSettings>(game ? roundsSettings(game.settings) : { ...DEFAULT_ROUNDS });
  const [chess, setChess] = useState<ChessSettings>(
    game?.engine === "chess" ? (game.settings as ChessSettings) : { timeControl: "" },
  );
  const [err, setErr] = useState<string | null>(null);
  const isChess = game?.engine === "chess";

  const save = () => {
    if (!nameEn.trim() && !nameAr.trim()) return setErr(t("nameRequired"));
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
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("nameEn")} error={err}>
            {(id) => <Input id={id} value={nameEn} onChange={(e) => setNameEn(e.target.value)} dir="ltr" />}
          </Field>
          <Field label={t("nameAr")}>
            {(id) => <Input id={id} value={nameAr} onChange={(e) => setNameAr(e.target.value)} dir="rtl" lang="ar" />}
          </Field>
        </div>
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
                <GameTile3D icon={k} size="sm" tone={icon === k ? "deep" : "muted"} />
              </button>
            ))}
          </div>
        </div>
        <div className="border-t border-divider pt-5">
          <div className="t-label mb-1">{t("scoringEngine")}</div>
          <p className="t-caption text-ink-muted mb-4">{isChess ? t("engineChess") : t("engineRounds")}</p>
          {isChess ? (
            <Field label={t("timeControl")}>
              {(id) => <Input id={id} value={chess.timeControl} placeholder="10+0" onChange={(e) => setChess({ timeControl: e.target.value })} />}
            </Field>
          ) : (
            <RulesEditor value={rules} onChange={setRules} />
          )}
        </div>
      </div>
    </Modal>
  );
}
