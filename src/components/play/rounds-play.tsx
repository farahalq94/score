"use client";

import { Check, Crown, Flag, Pencil, PlusCircle, Save, Trash2, Undo2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { completeSession, deleteRound, editRound, undoLastRound, addRound, updateSession } from "@/lib/actions";
import { roundsSettings } from "@/lib/games";
import { endReached, roundRows, summarize, type Entrant } from "@/lib/scoring";
import { usePrefs } from "@/lib/store/prefs";
import { useStore } from "@/lib/store/store";
import type { ID, Session } from "@/lib/types";
import { celebrate } from "../celebration";
import { Avatar, Button, Card, IconButton, Modal, cx, useConfirm } from "../ui";

type Draft = Record<ID, string>;

const parse = (s: string | undefined) => {
  if (!s) return 0;
  const n = Number(s.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(/[−–]/g, "-"));
  return Number.isFinite(n) ? n : 0;
};

export function RoundsPlay({ session }: { session: Session }) {
  const { db, commit, toast } = useStore();
  const { t, fmtNum } = usePrefs();
  const router = useRouter();
  const confirm = useConfirm();
  const settings = roundsSettings(session.settings);
  const sum = useMemo(() => summarize(db, session), [db, session]);
  const rows = useMemo(() => roundRows(db, session, sum.entrants), [db, session, sum.entrants]);
  const players = useMemo(() => new Map(db.players.map((p) => [p.id, p])), [db.players]);
  const [draft, setDraft] = useState<Draft>({});
  const [editing, setEditing] = useState<ID | null>(null);
  const [gameOver, setGameOver] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const firstInput = useRef<HTMLInputElement>(null);
  const done = session.status === "completed";
  const leaders = sum.winners;
  const reached = endReached(settings, sum.totals, sum.roundCount);

  const submitRound = () => {
    const pts: Record<ID, number> = {};
    let any = false;
    for (const e of sum.entrants) {
      let v = parse(draft[e.id]);
      if (!settings.allowNegative && v < 0) v = Math.abs(v);
      pts[e.id] = v;
      if (draft[e.id]?.trim()) any = true;
    }
    if (!any) {
      firstInput.current?.focus();
      return;
    }
    const before = endReached(settings, sum.totals, sum.roundCount);
    let after = false;
    commit((d) => {
      const next = addRound(d, session.id, session.mode, pts);
      const s2 = next.sessions.find((x) => x.id === session.id)!;
      const sm = summarize(next, s2);
      after = endReached(settings, sm.totals, sm.roundCount);
      return next;
    });
    setDraft({});
    if (!done && !before && after) setGameOver(true);
    firstInput.current?.focus();
  };

  const finish = (manualWinners?: ID[]) => {
    commit((d) => completeSession(d, session.id, { ...session.result, manualWinners }));
    const won = sum.entrants.filter((e) => (manualWinners?.length ? manualWinners : leaders).includes(e.id));
    if (won.length === 1 && sum.roundCount)
      celebrate({ name: won[0].name, players: won[0].playerIds.map((id) => ({ name: players.get(id)?.name ?? "", avatar: players.get(id)?.avatar ?? null })) });
    else toast(t("saved"));
    router.push(`/history/${session.id}`);
  };

  const target = settings.end === "target" ? settings.target : null;
  const grid = sum.entrants.length <= 2 ? "grid-cols-2" : sum.entrants.length === 3 ? "grid-cols-3" : "grid-cols-2 lg:grid-cols-4";

  return (
    <div className="flex flex-col gap-6">
      {/* Scoreboard */}
      <section className={cx("grid gap-3", grid)}>
        {sum.entrants.map((e) => {
          const lead = sum.roundCount > 0 && leaders.includes(e.id);
          const total = sum.totals[e.id] ?? 0;
          const last = rows.at(-1)?.points[e.id];
          return (
            <div
              key={e.id}
              className={cx(
                "relative flex flex-col items-center overflow-hidden rounded-lg p-4 text-center transition-shadow sm:p-6",
                lead ? "bg-surface-200 shadow-glow ring-1 ring-brand/40" : "bg-surface-200 shadow-card",
              )}
            >
              {lead && (
                <span className="absolute end-3 top-3 flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 t-caption font-semibold text-accent-ink">
                  <Crown className="size-3.5" />
                  <span className="hidden sm:inline">{done ? t("winner") : t("leading")}</span>
                </span>
              )}
              <div className="flex -space-x-2 rtl:space-x-reverse">
                {e.playerIds.slice(0, 4).map((pid) => (
                  <Avatar key={pid} player={players.get(pid)} size={sum.entrants.length > 3 ? 32 : 40} className="ring-2 ring-surface-200" />
                ))}
              </div>
              <div className="mt-3 max-w-full truncate text-[20px] leading-7 font-semibold text-ink">{e.name}</div>
              {e.kind === "team" && (
                <div className="max-w-full truncate t-caption text-ink-muted">
                  {e.playerIds.map((pid) => players.get(pid)?.nickname || players.get(pid)?.name).join(" · ")}
                </div>
              )}
              <div key={total} className="t-score-xl mt-3 anim-pop">
                {fmtNum(total)}
              </div>
              <div className="h-5 t-delta">
                {last != null && last !== 0 && (
                  <bdi dir="ltr" className={last > 0 ? "text-positive" : "text-negative"}>
                    {last > 0 ? "▲ +" : "▼ −"}
                    {fmtNum(Math.abs(last))}
                  </bdi>
                )}
              </div>
              {target != null && (
                <div className="mt-3 w-full">
                  <div className="h-1.5 overflow-hidden rounded-full bg-surface-300">
                    <div
                      className={cx("h-full rounded-full transition-all duration-500", lead ? "bg-accent" : "bg-brand")}
                      style={{ width: `${Math.min(100, Math.max(0, (total / target) * 100))}%` }}
                    />
                  </div>
                  <div className="mt-1 t-caption text-ink-muted num">
                    <bdi dir="ltr">{fmtNum(total)} / {fmtNum(target)}</bdi>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </section>

      {/* Round entry */}
      <Card as="section" className="no-print">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="t-h2">{t("roundN", { n: sum.roundCount + 1 })}</h2>
          <span className="t-caption text-ink-muted">{t("enterPoints")}</span>
        </div>
        <form
          onSubmit={(ev) => {
            ev.preventDefault();
            submitRound();
          }}
          className="flex flex-col gap-3"
        >
          {sum.entrants.map((e, i) => (
            <EntryRow
              key={e.id}
              entrant={e}
              inputRef={i === 0 ? firstInput : undefined}
              value={draft[e.id] ?? ""}
              quick={settings.quickScores}
              allowNegative={settings.allowNegative}
              onChange={(v) => setDraft((d) => ({ ...d, [e.id]: v }))}
            />
          ))}
          <div className="mt-2 flex flex-wrap gap-2">
            <Button type="submit" variant="primary" size="lg" className="flex-1 sm:flex-none" icon={<PlusCircle className="size-5" />}>
              {t("saveRound")}
            </Button>
            <Button
              size="lg"
              disabled={!sum.roundCount}
              icon={<Undo2 className="size-5" />}
              onClick={() => {
                commit((d) => undoLastRound(d, session.id));
                toast(t("undone"));
              }}
            >
              {t("undoLast")}
            </Button>
          </div>
        </form>
      </Card>

      {/* Round by round */}
      <Card as="section" className="overflow-x-auto p-0 sm:p-0">
        <div className="flex items-center justify-between px-4 pt-4 sm:px-6 sm:pt-6">
          <h2 className="t-h2">{t("roundByRound")}</h2>
        </div>
        {rows.length === 0 ? (
          <p className="px-4 py-6 text-ink-muted sm:px-6">{t("noRoundsYet")}</p>
        ) : (
          <table className="mt-3 w-full min-w-[420px] border-collapse">
            <thead>
              <tr className="t-caption text-ink-muted">
                <th className="px-4 py-2 text-start font-normal sm:ps-6">#</th>
                {sum.entrants.map((e) => (
                  <th key={e.id} className="px-3 py-2 text-end font-normal">
                    <span className="block max-w-28 truncate ms-auto">{e.name}</span>
                  </th>
                ))}
                <th className="w-24 px-3 sm:pe-6" />
              </tr>
            </thead>
            <tbody>
              {[...rows].reverse().map((r) => (
                <tr key={r.round.id} className="border-t border-divider">
                  <td className="px-4 py-2 num text-ink-muted sm:ps-6">{r.round.number}</td>
                  {sum.entrants.map((e) => (
                    <td key={e.id} className="px-3 py-2 text-end">
                      <bdi dir="ltr" className={cx("block num text-[17px]", r.points[e.id] ? "text-ink" : "text-ink-muted")}>
                        {r.points[e.id] > 0 ? "+" : ""}
                        {fmtNum(r.points[e.id])}
                      </bdi>
                      <span className="block t-caption text-ink-muted num">{fmtNum(r.running[e.id])}</span>
                    </td>
                  ))}
                  <td className="px-2 py-1 sm:pe-4">
                    <div className="flex justify-end">
                      <IconButton label={t("editRound")} onClick={() => setEditing(r.round.id)}>
                        <Pencil className="size-4" />
                      </IconButton>
                      <IconButton
                        label={t("delete")}
                        tone="danger"
                        onClick={async () => {
                          if (await confirm({ title: t("deleteRoundQ"), body: t("deleteRoundBody"), danger: true, confirmLabel: t("delete") }))
                            commit((d) => deleteRound(d, session.id, r.round.id));
                        }}
                      >
                        <Trash2 className="size-4" />
                      </IconButton>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-divider">
                <td className="px-4 py-3 t-label sm:ps-6">{t("total")}</td>
                {sum.entrants.map((e) => (
                  <td key={e.id} className="px-3 py-3 text-end t-score text-[22px]">
                    {fmtNum(sum.totals[e.id] ?? 0)}
                  </td>
                ))}
                <td />
              </tr>
            </tfoot>
          </table>
        )}
      </Card>

      {/* Actions */}
      <div className="no-print flex flex-wrap gap-2">
        {done ? (
          <Button variant="primary" size="lg" icon={<Check className="size-5" />} href={`/history/${session.id}`}>
            {t("done")}
          </Button>
        ) : (
          <>
            <Button variant={reached ? "primary" : "secondary"} size="lg" icon={<Flag className="size-5" />} onClick={() => setFinishing(true)}>
              {t("finishGame")}
            </Button>
            <Button
              size="lg"
              variant="ghost"
              icon={<Save className="size-5" />}
              onClick={() => {
                commit((d) => updateSession(d, session.id, {}));
                toast(t("saved"));
                router.push("/");
              }}
            >
              {t("saveExit")}
            </Button>
          </>
        )}
      </div>

      {editing && (
        <EditRoundModal
          entrants={sum.entrants}
          initial={rows.find((r) => r.round.id === editing)?.points ?? {}}
          number={rows.find((r) => r.round.id === editing)?.round.number ?? 0}
          allowNegative={settings.allowNegative}
          onClose={() => setEditing(null)}
          onSave={(pts) => {
            commit((d) => editRound(d, session.id, editing, session.mode, pts));
            setEditing(null);
            toast(t("saved"));
          }}
        />
      )}

      <Modal
        open={gameOver}
        onClose={() => setGameOver(false)}
        title={t("gameOver")}
        footer={
          <>
            <Button
              onClick={() => {
                commit((d) => undoLastRound(d, session.id));
                setGameOver(false);
              }}
              icon={<Undo2 className="size-4" />}
            >
              {t("undoLast")}
            </Button>
            <Button onClick={() => setGameOver(false)}>{t("keepPlaying")}</Button>
            <Button variant="primary" onClick={() => finish()} icon={<Crown className="size-4" />}>
              {t("finishAndSave")}
            </Button>
          </>
        }
      >
        <WinnerBlurb entrants={sum.entrants} winners={leaders} totals={sum.totals} />
      </Modal>

      {finishing && (
        <FinishModal
          entrants={sum.entrants}
          computed={leaders}
          totals={sum.totals}
          onClose={() => setFinishing(false)}
          onFinish={(manual) => finish(manual)}
        />
      )}
    </div>
  );
}

function EntryRow({
  entrant,
  value,
  onChange,
  quick,
  allowNegative,
  inputRef,
}: {
  entrant: Entrant;
  value: string;
  onChange: (v: string) => void;
  quick: number[];
  allowNegative: boolean;
  inputRef?: React.Ref<HTMLInputElement>;
}) {
  const { t, fmtNum } = usePrefs();
  const n = parse(value);
  return (
    <div className="rounded-md bg-surface-300/50 p-3">
      <div className="flex items-center gap-3">
        <span className="min-w-0 flex-1 truncate text-[17px] font-semibold text-ink">{entrant.name}</span>
        {allowNegative && (
          <button
            type="button"
            aria-label={t("negativeHint")}
            title={t("negativeHint")}
            onClick={() => onChange(n ? String(-n) : value.startsWith("-") ? value.slice(1) : "-" + value)}
            className={cx(
              "flex size-11 items-center justify-center rounded-md border num text-lg",
              n < 0 || value.startsWith("-") ? "border-negative text-negative" : "border-border text-ink-muted",
            )}
          >
            ±
          </button>
        )}
        <input
          ref={inputRef}
          inputMode={allowNegative ? "text" : "numeric"}
          pattern={allowNegative ? "-?[0-9٠-٩]*\\.?[0-9]*" : "[0-9٠-٩]*\\.?[0-9]*"}
          value={value}
          placeholder="0"
          aria-label={`${entrant.name} — ${t("points")}`}
          onChange={(e) => onChange(e.target.value)}
          className="h-12 w-28 rounded-sm border border-border/70 bg-surface-200 px-3 text-end num text-2xl outline-none focus:border-brand"
        />
      </div>
      {quick.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {quick.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => onChange(String(n + q))}
              className="min-h-9 min-w-11 rounded-sm border border-divider px-2.5 num text-sm text-ink-muted transition-colors hover:border-brand hover:text-ink active:bg-brand-soft"
            >
              <bdi dir="ltr">+{fmtNum(q)}</bdi>
            </button>
          ))}
          {value && (
            <button type="button" onClick={() => onChange("")} className="min-h-9 rounded-sm px-2.5 t-caption text-ink-muted hover:text-ink">
              ✕
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function EditRoundModal({
  entrants,
  initial,
  number,
  allowNegative,
  onClose,
  onSave,
}: {
  entrants: Entrant[];
  initial: Record<ID, number>;
  number: number;
  allowNegative: boolean;
  onClose: () => void;
  onSave: (pts: Record<ID, number>) => void;
}) {
  const { t } = usePrefs();
  const [vals, setVals] = useState<Draft>(Object.fromEntries(entrants.map((e) => [e.id, String(initial[e.id] ?? 0)])));
  return (
    <Modal
      open
      onClose={onClose}
      title={`${t("editRound")} · ${t("roundN", { n: number })}`}
      footer={
        <>
          <Button onClick={onClose}>{t("cancel")}</Button>
          <Button
            variant="primary"
            onClick={() =>
              onSave(Object.fromEntries(entrants.map((e) => [e.id, allowNegative ? parse(vals[e.id]) : Math.abs(parse(vals[e.id]))])))
            }
          >
            {t("save")}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        {entrants.map((e) => (
          <label key={e.id} className="flex items-center gap-3">
            <span className="flex-1 t-label">{e.name}</span>
            <input
              value={vals[e.id]}
              inputMode={allowNegative ? "text" : "numeric"}
              onChange={(ev) => setVals((v) => ({ ...v, [e.id]: ev.target.value }))}
              className="h-12 w-32 rounded-sm border border-border/70 bg-surface-300 px-3 text-end num text-xl outline-none focus:border-brand"
            />
          </label>
        ))}
      </div>
    </Modal>
  );
}

function WinnerBlurb({ entrants, winners, totals }: { entrants: Entrant[]; winners: ID[]; totals: Record<ID, number> }) {
  const { t, fmtNum } = usePrefs();
  const w = entrants.filter((e) => winners.includes(e.id));
  return (
    <div className="relative flex flex-col items-center gap-2 overflow-hidden rounded-lg bg-brand-deep px-4 py-8 text-center text-on-brand-deep">
      <div className="hero-glow" />
      <Crown className="relative size-10 text-accent" />
      <div className="relative t-h1">{w.length === 1 ? w[0].name : t("itsADraw")}</div>
      <div className="relative opacity-85">{w.length === 1 ? t("winsTheGame") : w.map((x) => x.name).join(" · ")}</div>
      <div className="relative t-score-xl mt-2">{fmtNum(totals[w[0]?.id] ?? 0)}</div>
    </div>
  );
}

function FinishModal({
  entrants,
  computed,
  totals,
  onClose,
  onFinish,
}: {
  entrants: Entrant[];
  computed: ID[];
  totals: Record<ID, number>;
  onClose: () => void;
  onFinish: (manual?: ID[]) => void;
}) {
  const { t, fmtNum } = usePrefs();
  const [choice, setChoice] = useState<"auto" | ID>("auto");
  return (
    <Modal
      open
      onClose={onClose}
      title={t("finishQ")}
      footer={
        <>
          <Button onClick={onClose}>{t("cancel")}</Button>
          <Button variant="primary" icon={<Crown className="size-4" />} onClick={() => onFinish(choice === "auto" ? undefined : [choice])}>
            {t("finishAndSave")}
          </Button>
        </>
      }
    >
      <p className="mb-4 text-ink-muted">{t("finishBody")}</p>
      <fieldset className="flex flex-col gap-2">
        <legend className="t-label mb-2">{t("chooseWinner")}</legend>
        <Radio checked={choice === "auto"} onChange={() => setChoice("auto")}>
          <span className="flex-1">{t("autoWinner")}</span>
          <span className="t-label">{entrants.filter((e) => computed.includes(e.id)).map((e) => e.name).join(" · ") || "—"}</span>
        </Radio>
        <div className="t-caption text-ink-muted mt-2">{t("overrideWinner")}</div>
        {entrants.map((e) => (
          <Radio key={e.id} checked={choice === e.id} onChange={() => setChoice(e.id)}>
            <span className="flex-1">{e.name}</span>
            <span className="num">{fmtNum(totals[e.id] ?? 0)}</span>
          </Radio>
        ))}
      </fieldset>
    </Modal>
  );
}

function Radio({ checked, onChange, children }: { checked: boolean; onChange: () => void; children: React.ReactNode }) {
  return (
    <label className={cx("flex min-h-12 cursor-pointer items-center gap-3 rounded-md px-3", checked ? "bg-brand-soft" : "bg-surface-300/50")}>
      <input type="radio" checked={checked} onChange={onChange} className="size-4 accent-[var(--brand)]" />
      {children}
    </label>
  );
}
