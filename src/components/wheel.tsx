"use client";

import { useEffect, useRef, useState } from "react";
import { wakeSound } from "@/lib/sound";
import { usePrefs } from "@/lib/store/prefs";
import { Button } from "./ui";

const FILL = ["#8c1c3a", "#d9a53a", "#5a1024", "#c76d80", "#6b4226", "#e8c77a"];
const INK = ["#fff", "#2a0a12", "#fff", "#2a0a12", "#fff", "#2a0a12"];

const cut = (s: string, max: number) => ([...s].length > max ? `${[...s].slice(0, max - 1).join("")}…` : s);

/** One line, or two when the words don't fit on one. */
function lines(text: string, max: number): string[] {
  if ([...text].length <= max) return [text];
  const words = text.split(" ");
  let first = words.shift()!;
  while (words.length && [...`${first} ${words[0]}`].length <= max) first += ` ${words.shift()}`;
  return [cut(first, max), ...(words.length ? [cut(words.join(" "), max)] : [])];
}

/** A wheel that lands on one of the options. The pointer is at the top. */
export function Wheel({ options, onResult, label }: { options: string[]; onResult: (index: number) => void; label: string }) {
  const { t } = usePrefs();
  const [turn, setTurn] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const n = options.length;
  const slice = 360 / n;
  const fits = n > 8 ? 18 : 14; // letters
  const size = n > 8 ? 8.5 : 10.5;
  const at = (deg: number, r: number) => {
    const a = ((deg - 90) * Math.PI) / 180;
    return `${(r * Math.cos(a)).toFixed(3)} ${(r * Math.sin(a)).toFixed(3)}`;
  };
  // with e.g. 7 options the last slice would match the first one beside it
  const color = (i: number) => (i === n - 1 && i % FILL.length === 0 && n > 1 ? 3 : i % FILL.length);

  const spin = () => {
    wakeSound();
    const pick = Math.floor(Math.random() * n);
    const inside = slice * (0.2 + Math.random() * 0.6);
    const rest = (((360 - (pick * slice + inside) - turn) % 360) + 360) % 360;
    const quick = matchMedia("(prefers-reduced-motion: reduce)").matches;
    setTurn(turn + rest + (quick ? 0 : 360 * 6));
    setSpinning(true);
    timer.current = setTimeout(
      () => {
        setSpinning(false);
        onResult(pick);
      },
      quick ? 100 : 4100,
    );
  };

  return (
    <div className="flex flex-col items-center gap-5">
      <div className="relative w-full max-w-72" dir="ltr">
        <div className="absolute left-1/2 top-[-6px] z-10 size-0 -translate-x-1/2 border-x-[13px] border-t-[24px] border-x-transparent border-t-accent drop-shadow" />
        <svg
          viewBox="-104 -104 208 208"
          role="img"
          aria-label={options.join(", ")}
          className="w-full drop-shadow-xl"
          style={{ transform: `rotate(${turn}deg)`, transition: spinning ? "transform 4s cubic-bezier(0.12, 0.7, 0.1, 1)" : "none" }}
        >
          <circle r="103" fill="#d9a53a" />
          {options.map((o, i) => {
            const text = lines(o, fits);
            const small = text.length > 1 ? size - 0.8 : size;
            return (
              <g key={i}>
                {n === 1 ? (
                  <circle r="98" fill={FILL[0]} />
                ) : (
                  <path d={`M0 0L${at(i * slice, 98)}A98 98 0 ${slice > 180 ? 1 : 0} 1 ${at((i + 1) * slice, 98)}Z`} fill={FILL[color(i)]} />
                )}
                <text
                  transform={`rotate(${(i + 0.5) * slice - 90}) translate(57 0)`}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={INK[color(i)]}
                  fontSize={small}
                  fontWeight="600"
                >
                  {text.map((l, k) => (
                    <tspan key={k} x="0" y={(k - (text.length - 1) / 2) * (small + 1)}>
                      {l}
                    </tspan>
                  ))}
                </text>
              </g>
            );
          })}
          <circle r="13" fill="#faf4f3" stroke="#d9a53a" strokeWidth="4" />
        </svg>
      </div>
      <Button variant="primary" size="lg" disabled={spinning || n < 2} onClick={spin}>
        {spinning ? t("spinning") : label}
      </Button>
    </div>
  );
}
