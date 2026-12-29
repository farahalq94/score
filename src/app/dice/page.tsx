"use client";

import { Dices } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Button, Card, PageHeader, Segmented, cx } from "@/components/ui";
import { muted, rattle, wakeSound } from "@/lib/sound";
import { usePrefs } from "@/lib/store/prefs";

/** Turns of the cube that bring each number to the front; opposite sides add up to 7. */
const SHOW: Record<number, [x: number, y: number]> = { 1: [0, 0], 2: [90, 0], 3: [0, -90], 4: [0, 90], 5: [-90, 0], 6: [0, 180] };
const FACE: Record<number, string> = {
  1: "",
  2: "rotateX(-90deg)",
  3: "rotateY(90deg)",
  4: "rotateY(-90deg)",
  5: "rotateX(90deg)",
  6: "rotateY(180deg)",
};
const PIPS: Record<number, number[]> = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const COLORS = [
  { face: "#fff6e6", pip: "#7a1530" },
  { face: "#ffd257", pip: "#4a0d20" },
  { face: "#e0305f", pip: "#fff6e6" },
  { face: "#39a9e0", pip: "#ffffff" },
  { face: "#2fa866", pip: "#ffffff" },
  { face: "#ff8a3d", pip: "#4a0d20" },
];
const ROLL_MS = 1100;

interface Die {
  value: number;
  /** Total turns so far, so every throw keeps spinning forward. */
  x: number;
  y: number;
  lean: number;
}
interface Throw {
  id: number;
  values: number[];
}

/** A fair 1–6 from the browser's secure random numbers. */
function fair() {
  const b = new Uint8Array(1);
  do crypto.getRandomValues(b);
  while (b[0] >= 252); // 252 = 6 × 42, so no number comes up more often
  return (b[0] % 6) + 1;
}

const thrown = (d: Die): Die => {
  const value = fair();
  const [x, y] = SHOW[value];
  const next = (from: number, to: number, turns: number) => (Math.floor(from / 360) + turns) * 360 + to;
  return { value, x: next(d.x, x, 2 + (fair() % 2)), y: next(d.y, y, 2 + (fair() % 3)), lean: (fair() - 3.5) * 5 };
};
const START: Die[] = [5, 3, 6, 2, 4, 1].map((value) => ({ value, x: SHOW[value][0], y: SHOW[value][1], lean: 0 }));

export default function DicePage() {
  const { t, fmtNum } = usePrefs();
  const [count, setCount] = useState(2);
  const [dice, setDice] = useState(START);
  const [rolling, setRolling] = useState(false);
  const [past, setPast] = useState<Throw[]>([]);
  const busy = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const roll = () => {
    if (busy.current) return; // two very quick taps are one throw
    busy.current = true;
    wakeSound();
    rattle();
    if (!muted()) navigator.vibrate?.([30, 60, 30, 90, 40]);
    const next = dice.map((d, i) => (i < count ? thrown(d) : d));
    setDice(next);
    setRolling(true);
    timer.current = setTimeout(() => {
      busy.current = false;
      setRolling(false);
      setPast((p) => [{ id: (p[0]?.id ?? 0) + 1, values: next.slice(0, count).map((d) => d.value) }, ...p].slice(0, 8));
    }, ROLL_MS + count * 60);
  };

  const last = past[0]?.values;
  const shown = !rolling && last?.length === count ? last : null;
  const total = (v: number[]) => v.reduce((a, b) => a + b, 0);
  const same = shown && count > 1 && shown.every((v) => v === shown[0]);

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <PageHeader title={t("navDice")} sub={t("diceSub")} />

      <div className="flex flex-wrap items-center gap-3">
        <span className="t-label">{t("howManyDice")}</span>
        <Segmented
          value={String(count)}
          onChange={(v) => !rolling && setCount(Number(v))}
          options={[1, 2, 3, 4, 5, 6].map((n) => ({ value: String(n), label: fmtNum(n) }))}
        />
      </div>

      <button type="button" onClick={roll} aria-label={t("rollDice")} aria-disabled={rolling} className="dice-table" dir="ltr">
        <span className={cx("dice-row", count > 3 && "dice-row--small")}>
          {dice.slice(0, count).map((d, i) => (
            <span key={i} className={cx("die", rolling && "die--toss")} style={{ "--i": i, "--lean": `${d.lean}deg` } as CSSProperties}>
              <span className="die__shadow" />
              <span className="die__tilt">
                <span className="die__cube" style={{ transform: `rotateX(${d.x}deg) rotateY(${d.y}deg)`, transitionDuration: `${ROLL_MS}ms` }}>
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <span
                      key={n}
                      data-face={n}
                      className="die__face"
                      style={{ background: COLORS[i].face, color: COLORS[i].pip, transform: `${FACE[n]} translateZ(calc(var(--die) / 2))` }}
                    >
                      {Array.from({ length: 9 }, (_, k) => (
                        <span key={k} className={cx(PIPS[n].includes(k) && "die__pip")} />
                      ))}
                    </span>
                  ))}
                </span>
              </span>
            </span>
          ))}
        </span>
      </button>

      <div className="flex min-h-28 flex-col items-center justify-center text-center" role="status">
        {shown ? (
          <div className="anim-pop">
            {count > 1 && <div className="t-label text-ink-muted">{t("diceTotal")}</div>}
            <div className="t-score-xl">{fmtNum(total(shown))}</div>
            {same && <div className="t-label text-brand">{t(count === 2 ? "diceDouble" : "diceAllSame")}</div>}
          </div>
        ) : (
          <p className="text-ink-muted">{t(rolling ? "diceRolling" : "diceTap")}</p>
        )}
      </div>

      <Button variant="primary" size="lg" className="w-full" disabled={rolling} icon={<Dices className="size-5" />} onClick={roll}>
        {t("rollDice")}
      </Button>

      {past.length > 0 && (
        <Card>
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="t-h2">{t("lastThrows")}</h2>
            <Button size="sm" variant="ghost" disabled={rolling} onClick={() => setPast([])}>
              {t("clearThrows")}
            </Button>
          </div>
          <ol className="flex flex-col divide-y divide-divider">
            {past.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 py-2.5">
                <span className="flex flex-wrap gap-1.5" dir="ltr">
                  {p.values.map((v, i) => (
                    <span
                      key={i}
                      className="flex size-8 items-center justify-center rounded-sm t-delta"
                      style={{ background: COLORS[i].face, color: COLORS[i].pip }}
                    >
                      {fmtNum(v)}
                    </span>
                  ))}
                </span>
                <span className="t-score text-[22px]">{fmtNum(total(p.values))}</span>
              </li>
            ))}
          </ol>
        </Card>
      )}
    </div>
  );
}
