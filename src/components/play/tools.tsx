"use client";

import { Dices, Pause, Play, RotateCcw, Timer as TimerIcon } from "lucide-react";
import { useEffect, useState } from "react";
import type { Entrant } from "@/lib/scoring";
import { buzzer, wakeSound } from "@/lib/sound";
import { usePrefs } from "@/lib/store/prefs";
import { Button, Card, Chip, Modal, Segmented, cx } from "../ui";
import { Wheel } from "../wheel";

const clock = (ms: number) => {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/** Keep the screen on while a clock runs, where the phone allows it. */
function useAwake(on: boolean) {
  useEffect(() => {
    if (!on || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let over = false;
    navigator.wakeLock
      .request("screen")
      .then((l) => (over ? void l.release() : (lock = l)))
      .catch(() => {});
    return () => {
      over = true;
      void lock?.release();
    };
  }, [on]);
}

function TurnTimer() {
  const { t } = usePrefs();
  const [secs, setSecs] = useState(60);
  const [left, setLeft] = useState(60_000);
  const [end, setEnd] = useState<number | null>(null);
  useAwake(end !== null);
  useEffect(() => {
    if (end === null) return;
    const id = setInterval(() => {
      const l = Math.max(0, end - Date.now());
      setLeft(l);
      if (!l) {
        setEnd(null);
        buzzer();
        navigator.vibrate?.([200, 100, 200]);
      }
    }, 100);
    return () => clearInterval(id);
  }, [end]);
  const run = (ms: number) => {
    wakeSound();
    setLeft(ms);
    setEnd(Date.now() + ms);
  };
  const low = left <= 5000;
  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex flex-wrap justify-center gap-2">
        {[15, 30, 60, 90, 120].map((s) => (
          <Chip
            key={s}
            active={secs === s}
            onClick={() => {
              setSecs(s);
              setEnd(null);
              setLeft(s * 1000);
            }}
          >
            <bdi dir="ltr">{clock(s * 1000)}</bdi>
          </Chip>
        ))}
      </div>
      <div dir="ltr" role="timer" className={cx("num text-[72px] font-semibold leading-none", low && "text-negative", low && end !== null && "pip-pulse")}>
        {clock(left)}
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-surface-300">
        <div className={cx("h-full rounded-full", low ? "bg-negative" : "bg-brand")} style={{ width: `${(left / (secs * 1000)) * 100}%` }} />
      </div>
      {!left && <p className="t-h2">{t("timeUp")}</p>}
      <div className="flex flex-wrap justify-center gap-2">
        {end !== null ? (
          <Button size="lg" icon={<Pause className="size-5" />} onClick={() => setEnd(null)}>
            {t("pause")}
          </Button>
        ) : (
          left > 0 && (
            <Button size="lg" variant="primary" icon={<Play className="size-5" />} onClick={() => run(left)}>
              {t("start")}
            </Button>
          )
        )}
        <Button size="lg" icon={<RotateCcw className="size-5" />} onClick={() => run(secs * 1000)}>
          {t("nextTurn")}
        </Button>
      </div>
    </div>
  );
}

/** Two clocks: tap your own side when you've moved and the other one starts. */
function ChessClock({ entrants }: { entrants: Entrant[] }) {
  const { t } = usePrefs();
  const [mins, setMins] = useState(10);
  const [left, setLeft] = useState([600_000, 600_000]);
  const [turn, setTurn] = useState<number | null>(null);
  const out = left.findIndex((l) => l === 0);
  useAwake(turn !== null);
  useEffect(() => {
    if (turn === null) return;
    let last = Date.now();
    let mine: number | null = null;
    const id = setInterval(() => {
      const at = Date.now();
      const gone = at - last;
      last = at;
      setLeft((l) => {
        mine = Math.max(0, l[turn] - gone);
        return l.map((x, i) => (i === turn ? mine! : x));
      });
      if (mine === 0) {
        setTurn(null);
        buzzer();
      }
    }, 100);
    return () => clearInterval(id);
  }, [turn]);
  const reset = (m: number) => {
    setMins(m);
    setTurn(null);
    setLeft([m * 60_000, m * 60_000]);
  };
  const started = left.some((l) => l !== mins * 60_000);
  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex flex-wrap justify-center gap-2">
        {[3, 5, 10, 15, 30].map((m) => (
          <Chip key={m} active={mins === m} onClick={() => reset(m)}>
            {t("minutes", { n: m })}
          </Chip>
        ))}
      </div>
      <div className="grid w-full grid-cols-2 gap-3">
        {entrants.slice(0, 2).map((e, i) => (
          <button
            key={e.id}
            type="button"
            disabled={out >= 0 || (turn !== null && turn !== i)}
            onClick={() => {
              wakeSound();
              setTurn(1 - i);
            }}
            className={cx(
              "flex min-h-36 flex-col items-center justify-center gap-2 rounded-lg border-2 p-3 transition-colors",
              turn === i ? "border-accent bg-brand-soft" : "border-divider bg-surface-300/50",
              out === i && "border-negative",
            )}
          >
            <span className="max-w-full truncate t-label">
              {i === 0 ? "♔" : "♚"} {e.name}
            </span>
            <span dir="ltr" role="timer" className={cx("num text-[40px] font-semibold leading-none", left[i] < 30_000 && "text-negative")}>
              {clock(left[i])}
            </span>
          </button>
        ))}
      </div>
      <p className="text-center t-caption text-ink-muted">{out >= 0 ? t("ranOut", { n: entrants[out].name }) : t("clockHint")}</p>
      <div className="flex gap-2">
        {turn !== null ? (
          <Button icon={<Pause className="size-4" />} onClick={() => setTurn(null)}>
            {t("pause")}
          </Button>
        ) : (
          out < 0 &&
          !started && (
            <Button variant="primary" icon={<Play className="size-4" />} onClick={() => (wakeSound(), setTurn(0))}>
              {t("start")}
            </Button>
          )
        )}
        {started && (
          <Button icon={<RotateCcw className="size-4" />} onClick={() => reset(mins)}>
            {t("resetClock")}
          </Button>
        )}
      </div>
    </div>
  );
}

const PIPS: Record<number, number[]> = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
function Die({ n }: { n: number }) {
  return (
    <span role="img" aria-label={String(n)} className="grid size-14 grid-cols-3 rounded-md bg-white p-2 shadow-card">
      {Array.from({ length: 9 }, (_, i) => (
        <span key={i} className={cx("m-auto size-2.5 rounded-full", PIPS[n].includes(i) && "bg-[#7a1530]")} />
      ))}
    </span>
  );
}

function WhoStarts({ entrants, onClose }: { entrants: Entrant[]; onClose: () => void }) {
  const { t } = usePrefs();
  const [way, setWay] = useState<"wheel" | "dice" | "coin">("wheel");
  const [first, setFirst] = useState<string | null>(null);
  const [rolls, setRolls] = useState<number[] | null>(null);
  const [coin, setCoin] = useState<{ side: 0 | 1; flips: number } | null>(null);
  const die = () => 1 + Math.floor(Math.random() * 6);

  const roll = () => {
    const r = entrants.map(die);
    const best = Math.max(...r);
    const tied = r.flatMap((x, i) => (x === best ? [i] : []));
    setRolls(r);
    setFirst(tied.length === 1 ? entrants[tied[0]].name : null);
  };
  const flip = () => {
    const side = Math.random() < 0.5 ? 0 : 1;
    setCoin({ side, flips: (coin?.flips ?? 0) + 1 });
    setFirst(entrants.length === 2 ? entrants[side].name : null);
  };
  const face = (s: 0 | 1) => (entrants.length === 2 ? entrants[s].name : t(s ? "tails" : "heads"));

  return (
    <Modal open onClose={onClose} title={t("whoStarts")}>
      <div className="flex flex-col items-center gap-6">
        <Segmented
          value={way}
          onChange={(w) => {
            setWay(w);
            setFirst(null);
          }}
          options={[
            { value: "wheel", label: t("wheel") },
            { value: "dice", label: t("dice") },
            { value: "coin", label: t("coin") },
          ]}
        />
        {way === "wheel" && <Wheel options={entrants.map((e) => e.name)} label={t("spin")} onResult={(i) => setFirst(entrants[i].name)} />}
        {way === "dice" && (
          <>
            <ul className="flex w-full flex-col gap-2">
              {entrants.map((e, i) => (
                <li key={e.id} className="flex min-h-18 items-center justify-between gap-3 rounded-md bg-surface-300/50 px-4 py-2">
                  <span className="truncate t-label">{e.name}</span>
                  {rolls && <Die n={rolls[i]} />}
                </li>
              ))}
            </ul>
            {rolls && !first && <p className="t-label">{t("diceTie")}</p>}
            <Button variant="primary" size="lg" onClick={roll}>
              {t("rollDice")}
            </Button>
          </>
        )}
        {way === "coin" && (
          <>
            <div
              key={coin?.flips ?? 0}
              className={cx(
                "flex size-40 items-center justify-center rounded-full border-8 border-[#b98522] bg-accent p-3 text-center text-xl font-semibold text-accent-ink shadow-raised",
                coin && "anim-coin",
              )}
            >
              <span className="line-clamp-3 [overflow-wrap:anywhere]">{coin ? face(coin.side) : "؟"}</span>
            </div>
            <Button variant="primary" size="lg" onClick={flip}>
              {t("flipCoin")}
            </Button>
          </>
        )}
        <p aria-live="polite" className="min-h-8 text-center t-h2">
          {first && t("startsFirst", { n: first })}
        </p>
      </div>
    </Modal>
  );
}

/** Buttons above a running game, plus the clock when it is open. */
export function PlayTools({ entrants, chess, children }: { entrants: Entrant[]; chess: boolean; children?: React.ReactNode }) {
  const { t } = usePrefs();
  const [timer, setTimer] = useState(false);
  const [who, setWho] = useState(false);
  return (
    <>
      <div className="no-print flex flex-wrap gap-2">
        {children}
        <Button size="sm" aria-pressed={timer} variant={timer ? "primary" : "secondary"} icon={<TimerIcon className="size-4" />} onClick={() => setTimer(!timer)}>
          {t("timer")}
        </Button>
        <Button size="sm" icon={<Dices className="size-4" />} onClick={() => setWho(true)}>
          {t("whoStarts")}
        </Button>
      </div>
      {timer && <Card>{chess ? <ChessClock entrants={entrants} /> : <TurnTimer />}</Card>}
      {who && <WhoStarts entrants={entrants} onClose={() => setWho(false)} />}
    </>
  );
}
