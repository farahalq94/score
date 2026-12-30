"use client";

import { Pencil, Plus, Shuffle, Sparkles, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { saveProfile } from "@/lib/actions";
import { aiForfeits, askForIdeas, keptIdeas, type ForfeitAbout, type Idea } from "@/lib/ai-forfeits";
import { MAX_FORFEITS, NO_FORFEITS, draw, forfeits, forfeitsFor, myForfeit } from "@/lib/forfeits";
import { nameKey } from "@/lib/games";
import { usePrefs } from "@/lib/store/prefs";
import { useStore } from "@/lib/store/store";
import type { ForfeitPrefs } from "@/lib/types";
import { Button, Card, IconButton, Input, Modal, Segmented } from "./ui";
import { Wheel } from "./wheel";

/** Forfeits used to be kept on one device; bring over the ones people wrote themselves. */
const OLD_START = ["Make the tea", "Buy dinner", "Wash the dishes", "Sing a song", "Buy dessert", "Tell a joke", "يسوي الجاي", "العشا عليه", "يغسل المواعين", "يغني أغنية", "الحلو عليه", "يقول نكتة"];
function older(): ForfeitPrefs {
  try {
    const saved = JSON.parse(localStorage.getItem("game-night:forfeits") ?? "null");
    if (Array.isArray(saved)) return { mine: [...new Set(saved.map(String))].filter((f) => !OLD_START.includes(f)), off: [] };
  } catch {}
  return NO_FORFEITS;
}

/** The account's forfeits, saved with its profile so every device has them. */
export function useForfeits() {
  const { db, commit } = useStore();
  const { lang } = usePrefs();
  const prefs = db.profiles[0]?.forfeits ?? older();
  const list = forfeits(prefs, lang);
  const change = (f: (p: ForfeitPrefs) => ForfeitPrefs) => commit((d) => saveProfile(d, { forfeits: f(d.profiles[0]?.forfeits ?? older()) }));
  return {
    list,
    full: prefs.mine.length >= MAX_FORFEITS,
    add: (text: string) => {
      if (list.some((f) => nameKey(f.text) === nameKey(text))) return;
      change((p) => ({ ...p, mine: [text, ...p.mine] }));
    },
    remove: (text: string) => change((p) => ({ mine: p.mine.filter((m) => m !== text), off: p.off.filter((o) => o !== myForfeit(text)) })),
    turn: (ids: string[], on: boolean) => change((p) => ({ ...p, off: [...p.off.filter((o) => !ids.includes(o)), ...(on ? [] : ids)] })),
  };
}

export function AddForfeit({ onAdd }: { onAdd: (text: string) => void }) {
  const { t } = usePrefs();
  const [text, setText] = useState("");
  return (
    <form
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const clean = text.replace(/\s+/g, " ").trim();
        if (!clean) return;
        onAdd(clean);
        setText("");
      }}
    >
      <Input value={text} maxLength={60} aria-label={t("addForfeit")} placeholder={t("addForfeit")} onChange={(e) => setText(e.target.value)} />
      <Button type="submit" icon={<Plus className="size-4" />}>
        {t("add")}
      </Button>
    </form>
  );
}

/** Ideas the AI wrote for this game. "off" means the ready-made ones are used instead. */
function useIdeas(about: ForfeitAbout | undefined, team: boolean) {
  const [ideas, setIdeas] = useState<Idea[] | undefined>(() => keptIdeas(about, team));
  const [state, setState] = useState<"loading" | "ready" | "failed" | "off">(!aiForfeits ? "off" : ideas ? "ready" : "loading");
  const seen = useRef<Idea[]>(ideas ?? []);
  const turn = useRef(0);
  const ask = async () => {
    const mine = ++turn.current;
    const next = await askForIdeas(about, team, seen.current.slice(-40).map((i) => i.en));
    if (mine !== turn.current) return; // closed, or the ready-made ones were chosen meanwhile
    if (next) {
      seen.current.push(...next);
      setIdeas(next);
    }
    setState(next ? "ready" : "failed");
  };
  useEffect(() => {
    const latest = turn;
    if (state === "loading") void ask();
    return () => {
      latest.current++;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the wheel opens
  }, []);
  return {
    ideas: state === "ready" ? ideas : undefined,
    state,
    more: () => {
      setState("loading");
      void ask();
    },
    skip: () => {
      turn.current++;
      setState("off");
    },
  };
}

/** الحكم — the loser spins the wheel, or everyone picks one from the list. */
export function ForfeitWheel({ loser, team, about, canEdit = true, onResult, onClose }: { loser?: string; team: boolean; about?: ForfeitAbout; canEdit?: boolean; onResult?: (forfeit: string) => void; onClose: () => void }) {
  const { t, lang } = usePrefs();
  const { list, add, full } = useForfeits();
  const { ideas, state, more, skip } = useIdeas(about, team);
  const ready = forfeitsFor(list, team);
  const mine = ready.filter((f) => f.kind === "mine");
  const [view, setView] = useState<"spin" | "pick">("spin");
  const [mixed, setMixed] = useState(() => draw(ready));
  const [ownTwo] = useState(() => draw(mine, 2)); // the group's own ones get a turn too
  const fresh = ideas?.map((i) => ({ id: `ai:${i.en}`, text: i[lang] }));
  const pool = fresh ? [...fresh, ...mine] : ready;
  const shown = fresh ? [...fresh, ...ownTwo] : mixed;
  const [result, setResult] = useState<string | null>(null);
  const settle = (text: string) => {
    setResult(text);
    onResult?.(text);
  };
  return (
    <Modal open onClose={onClose} title={t("forfeit")}>
      <div className="flex flex-col gap-5">
        {loser && <p className="text-center text-ink-muted">{t("forfeitSub", { n: loser })}</p>}
        <Segmented
          className="self-center"
          value={view}
          onChange={setView}
          options={[
            { value: "spin", label: t("spin") },
            { value: "pick", label: t("chooseForfeit") },
          ]}
        />
        <p aria-live="polite" className="min-h-8 text-center t-h2 [overflow-wrap:anywhere]">
          {result && (loser ? `${loser}: ${result}` : result)}
        </p>
        {state === "failed" && <p className="text-center t-caption text-ink-muted">{t("ideasFailed")}</p>}
        {state === "loading" ? (
          <div className="flex min-h-72 flex-col items-center justify-center gap-5 text-center">
            <Sparkles aria-hidden className="size-10 animate-pulse text-accent" />
            <p role="status" className="t-label">
              {t("ideasLoading")}
            </p>
            <Button size="sm" variant="ghost" onClick={skip}>
              {t("useReadyMade")}
            </Button>
          </div>
        ) : view === "pick" ? (
          <>
            {!full && (
              <AddForfeit
                onAdd={(text) => {
                  add(text);
                  settle(text);
                }}
              />
            )}
            <ul className="flex flex-wrap justify-center gap-2">
              {pool.map((f) => (
                <li key={f.id}>
                  <button
                    type="button"
                    aria-pressed={result === f.text}
                    onClick={() => settle(f.text)}
                    className={`min-h-11 rounded-full px-4 py-2 t-label [overflow-wrap:anywhere] ${result === f.text ? "bg-brand text-on-brand" : "bg-surface-300 text-ink"}`}
                  >
                    {f.text}
                  </button>
                </li>
              ))}
            </ul>
          </>
        ) : shown.length > 1 ? (
          <>
            <Wheel key={shown.map((f) => f.id).join()} options={shown.map((f) => f.text)} label={t("spin")} onResult={(i) => settle(shown[i].text)} />
            {!fresh && pool.length > shown.length && (
              <Button size="sm" variant="ghost" className="self-center" icon={<Shuffle className="size-4" />} onClick={() => setMixed(draw(ready))}>
                {t("mixForfeits")}
              </Button>
            )}
          </>
        ) : (
          <p className="text-center text-ink-muted">{t("fewForfeits")}</p>
        )}
        {aiForfeits && state !== "loading" && (
          <Button
            size="sm"
            className="self-center"
            icon={<Sparkles className="size-4" />}
            onClick={() => {
              setResult(null);
              more();
            }}
          >
            {t("newIdeas")}
          </Button>
        )}
        {canEdit && (
          <Button size="sm" variant="ghost" className="self-center" icon={<Pencil className="size-4" />} href="/forfeits">
            {t("editForfeits")}
          </Button>
        )}
      </div>
    </Modal>
  );
}

/** The forfeit everyone agrees on before or during a game. */
export function AgreedForfeit({ value, team, about, canEdit, onChange }: { value?: string; team: boolean; about?: ForfeitAbout; canEdit?: boolean; onChange: (forfeit: string | undefined) => void }) {
  const { t } = usePrefs();
  const [open, setOpen] = useState(false);
  return (
    <Card className="flex items-center gap-3 p-4">
      <span aria-hidden className="text-2xl">
        🎡
      </span>
      <div className="min-w-0 flex-1">
        <div className="t-caption text-ink-muted">{t(team ? "losingTeamHasTo" : "loserHasTo")}</div>
        <div className="t-label [overflow-wrap:anywhere]">{value ?? t("noForfeitYet")}</div>
      </div>
      <Button size="sm" aria-label={t(value ? "changeForfeit" : "pickForfeit")} onClick={() => setOpen(true)}>
        {t(value ? "change" : "pickForfeit")}
      </Button>
      {value && (
        <IconButton label={t("removeForfeit")} onClick={() => onChange(undefined)}>
          <X className="size-4" />
        </IconButton>
      )}
      {open && <ForfeitWheel team={team} about={about} canEdit={canEdit} onResult={onChange} onClose={() => setOpen(false)} />}
    </Card>
  );
}
