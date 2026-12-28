"use client";

import { Plus, X } from "lucide-react";
import { useState } from "react";
import { usePrefs } from "@/lib/store/prefs";
import { Button, IconButton, Input, Modal } from "./ui";
import { Wheel } from "./wheel";

const KEY = "game-night:forfeits";
const START = {
  en: ["Make the tea", "Buy dinner", "Wash the dishes", "Sing a song", "Buy dessert", "Tell a joke"],
  ar: ["يسوي الجاي", "العشا عليه", "يغسل المواعين", "يغني أغنية", "الحلو عليه", "يقول نكتة"],
};

/** الحكم — the loser spins, and has to do what the wheel says. */
export function ForfeitWheel({ loser, onResult, onClose }: { loser: string; onResult: (forfeit: string) => void; onClose: () => void }) {
  const { t, lang } = usePrefs();
  const [list, setList] = useState<string[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
      if (Array.isArray(saved) && saved.length > 1) return saved.map(String);
    } catch {}
    return START[lang];
  });
  const [text, setText] = useState("");
  const [result, setResult] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const save = (next: string[]) => {
    setList(next);
    setResult(null);
    localStorage.setItem(KEY, JSON.stringify(next));
  };
  return (
    <Modal open onClose={onClose} title={t("forfeit")}>
      <div className="flex flex-col gap-6">
        <p className="text-center text-ink-muted">{t("forfeitSub", { n: loser })}</p>
        {editing ? (
          <>
            <ul className="flex flex-col gap-2">
              {list.map((f, i) => (
                <li key={`${f}${i}`} className="flex min-h-11 items-center justify-between gap-2 rounded-md bg-surface-300/50 ps-4">
                  <span className="min-w-0 truncate">{f}</span>
                  {list.length > 2 && (
                    <IconButton label={`${t("delete")}: ${f}`} onClick={() => save(list.filter((_, j) => j !== i))}>
                      <X className="size-4" />
                    </IconButton>
                  )}
                </li>
              ))}
            </ul>
            {list.length < 12 && (
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!text.trim()) return;
                  save([...list, text.trim()]);
                  setText("");
                }}
              >
                <Input value={text} maxLength={40} aria-label={t("addForfeit")} placeholder={t("addForfeit")} onChange={(e) => setText(e.target.value)} />
                <Button type="submit" icon={<Plus className="size-4" />}>
                  {t("add")}
                </Button>
              </form>
            )}
          </>
        ) : (
          <>
            <Wheel
              options={list}
              label={t("spin")}
              onResult={(i) => {
                setResult(list[i]);
                onResult(list[i]);
              }}
            />
            <p aria-live="polite" className="min-h-8 text-center t-h2">
              {result && `${loser}: ${result}`}
            </p>
          </>
        )}
        <Button variant="ghost" className="self-center" onClick={() => setEditing(!editing)}>
          {t(editing ? "done" : "editForfeits")}
        </Button>
      </div>
    </Modal>
  );
}
