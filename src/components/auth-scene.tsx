"use client";

import { useRef, useState, type CSSProperties, type FocusEvent, type FormEvent, type PointerEvent, type ReactNode } from "react";
import { usePrefs } from "@/lib/store/prefs";
import { GameTile3D } from "./bits";

const WHITE = { at: "translate(118 108) rotate(-6) scale(0.78)", face: "#fff6e6", side: "#f4b183" };
const GOLD = { at: "translate(250 112) rotate(7) scale(0.7)", face: "#ffd257", side: "#e39a2a" };

/** One of the two dice from the logo. Its eyes follow --lx and --ly (-1 to 1). */
function Friend({ at, face, side, delay }: { at: string; face: string; side: string; delay: number }) {
  return (
    <g transform={at}>
      <rect x="-66" y="-140" width="204" height="204" rx="50" fill={side} />
      <path d="M-102 -52L-66 -90a50 50 0 0 1 50-50L-52 -102zM102 52L138 14a50 50 0 0 1-50 50L52 102z" fill={side} />
      <g fill="#7a1530">
        <ellipse cx="121" cy="-72" rx="8" ry="13" />
        <ellipse cx="121" cy="-20" rx="8" ry="13" />
        <ellipse cx="-14" cy="-122" rx="14" ry="8" />
        <ellipse cx="38" cy="-122" rx="14" ry="8" />
        <ellipse cx="90" cy="-122" rx="14" ry="8" />
      </g>
      <rect x="-102" y="-102" width="204" height="204" rx="50" fill={face} />
      <g className="friend__look">
        <g fill="#e8436a" opacity=".55">
          <circle cx="-64" cy="22" r="17" />
          <circle cx="64" cy="22" r="17" />
        </g>
        <g className="friend__blink" style={{ animationDelay: `${delay}s` }}>
          <g fill="#4a0d20">
            <circle cx="-42" cy="-22" r="20" />
            <circle cx="42" cy="-22" r="20" />
          </g>
          <g fill="#fff" className="friend__shine">
            <circle cx="-38" cy="-27" r="7.5" />
            <circle cx="46" cy="-27" r="7.5" />
          </g>
        </g>
        <path d="M-38 26a38 38 0 0 0 76 0z" fill="#4a0d20" stroke="#4a0d20" strokeWidth="10" strokeLinejoin="round" />
        <path d="M-20 52a22 16 0 0 1 40 0a34 34 0 0 1-40 0z" fill="#ff7a59" />
      </g>
    </g>
  );
}

const VIEW = "0 -20 360 210";
/** The card's edge is at y = 178. Hands rest there and rise to the eyes; the gold one keeps an eye open. */
const HANDS = [
  { x: 70, fill: WHITE.side, line: "#c9774a", up: "translate(13px, -84px)" },
  { x: 166, fill: WHITE.side, line: "#c9774a", up: "translate(-17px, -90px)" },
  { x: 216, fill: GOLD.side, line: "#a8641a", up: "translate(7px, -85px)" },
  { x: 292, fill: GOLD.side, line: "#a8641a", up: "none" },
];

type Tile = { icon: string; size: "sm" | "md" | "lg" | "xl"; at: string; turn: number };
const WIDE: Tile[] = [
  { icon: "dominoes", size: "xl", at: "start-0 top-14", turn: -12 },
  { icon: "chess", size: "lg", at: "start-[27%] top-0", turn: 8 },
  { icon: "fan", size: "xl", at: "start-[39%] top-24", turn: 10 },
  { icon: "ludo", size: "lg", at: "start-[17%] top-44", turn: -6 },
  { icon: "padel", size: "lg", at: "start-[66%] top-2", turn: -10 },
  { icon: "bolt", size: "md", at: "start-[60%] top-52", turn: 14 },
  { icon: "snakes", size: "lg", at: "start-[79%] top-32", turn: 9 },
];
const NARROW: Tile[] = [
  { icon: "dominoes", size: "sm", at: "start-1 -top-16", turn: -14 },
  { icon: "fan", size: "sm", at: "end-1 -top-24", turn: 12 },
];

function Tiles({ list }: { list: Tile[] }) {
  return list.map(({ icon, size, at, turn }, i) => (
    <span key={icon} className={`auth-tile absolute ${at}`} style={{ "--turn": `${turn}deg`, animationDelay: `${i * -1.3}s` } as CSSProperties}>
      <GameTile3D icon={icon} size={size} />
    </span>
  ));
}

/** The first thing people see: a night in, with the logo's two friends holding the form. */
export function AuthScene({ logo, footer, children }: { logo: ReactNode; footer: ReactNode; children: ReactNode }) {
  const { t } = usePrefs();
  const scene = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const [shy, setShy] = useState(false);

  const look = (x: number, y: number) => {
    const clamp = (n: number) => String(Math.max(-1, Math.min(1, n)));
    scene.current?.style.setProperty("--lx", clamp(x));
    scene.current?.style.setProperty("--ly", clamp(y));
  };
  const follow = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || !card.current) return;
    const r = card.current.getBoundingClientRect();
    look((e.clientX - r.left - r.width / 2) / 320, (e.clientY - r.top + 50) / 260);
  };
  /** Read along with whatever is being typed. */
  const read = (el: EventTarget) => {
    if (!(el instanceof HTMLInputElement) || el.type === "password") return;
    const along = Math.min(el.value.length / 28, 1) * 1.6 - 0.8;
    look(getComputedStyle(el).direction === "rtl" ? -along : along, 1);
  };
  const isPassword = (el: EventTarget | null) => el instanceof HTMLInputElement && el.type === "password";

  return (
    <div ref={scene} className="auth-scene relative flex min-h-dvh flex-col overflow-hidden" onPointerMove={follow}>
      <div className="auth-stars" aria-hidden />
      <div className="relative mx-auto grid w-full max-w-6xl flex-1 content-center justify-items-center gap-y-6 px-4 py-6 lg:grid-cols-[1fr_420px] lg:items-center lg:gap-x-16 lg:px-10">
        {/* always the dark colours: the night sky is the same in both themes */}
        <div data-theme="dark" className="flex w-full flex-col items-center gap-5 text-center text-ink lg:items-start lg:text-start">
          {logo}
          <div>
            <p className="t-h1 lg:text-[56px] lg:leading-[1.15]">{t("heroLine")}</p>
            <p className="mt-3 hidden max-w-md text-[18px] leading-7 lg:block">{t("tagline")}</p>
          </div>
          <div className="relative mt-6 hidden h-80 w-full max-w-xl lg:block" aria-hidden>
            <Tiles list={WIDE} />
          </div>
        </div>

        <div className="w-full max-w-sm pt-28 lg:max-w-none lg:pt-32">
          <div ref={card} className="relative" data-shy={shy || undefined}>
            <div className="lg:hidden" aria-hidden>
              <Tiles list={NARROW} />
            </div>
            <svg viewBox={VIEW} className="friends" aria-hidden>
              <Friend {...WHITE} delay={0} />
              <Friend {...GOLD} delay={-1.7} />
            </svg>
            <div
              className="relative rounded-lg bg-surface-200 p-6 shadow-raised sm:p-8"
              onFocus={(e: FocusEvent) => {
                setShy(isPassword(e.target));
                read(e.target);
              }}
              onBlur={(e: FocusEvent) => {
                if (!isPassword(e.relatedTarget)) setShy(false);
              }}
              onInput={(e: FormEvent) => read(e.target)}
            >
              {children}
            </div>
            <svg viewBox={VIEW} className="friends" aria-hidden>
              {HANDS.map((h) => (
                <g key={h.x} className="friend__hand" style={{ "--up": h.up } as CSSProperties}>
                  <ellipse cx={h.x} cy="178" rx="21" ry="17" fill={h.fill} stroke={h.line} strokeWidth="3" />
                  <path d={`M${h.x - 7} 180v13M${h.x + 7} 180v13`} stroke={h.line} strokeWidth="3" strokeLinecap="round" />
                </g>
              ))}
            </svg>
          </div>
          <div data-theme="dark" className="mt-4 flex justify-center text-ink [&_button]:text-ink">
            {footer}
          </div>
        </div>
      </div>
    </div>
  );
}
