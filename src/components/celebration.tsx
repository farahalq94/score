"use client";

import { Crown, Volume2, VolumeX, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { fanfare, muted, setMuted } from "@/lib/sound";
import { usePrefs } from "@/lib/store/prefs";
import { Avatar, IconButton } from "./ui";

interface Win {
  name: string;
  players: { name: string; avatar: string | null }[];
}
const EVENT = "game-night:win";

/** Crown the winner over whatever page is open. */
export function celebrate(win: Win) {
  fanfare();
  window.dispatchEvent(new CustomEvent(EVENT, { detail: win }));
}

const COLORS = ["#ffc24d", "#ff8a3d", "#e0305f", "#f29aab", "#45c46f", "#39a9e0", "#ffffff"];

function Confetti() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const g = c.getContext("2d")!;
    const w = (c.width = innerWidth);
    const h = (c.height = innerHeight);
    const bits = Array.from({ length: 160 }, (_, i) => ({
      x: Math.random() * w,
      y: -Math.random() * h,
      s: 6 + Math.random() * 8,
      v: 2.5 + Math.random() * 4,
      d: (Math.random() - 0.5) * 2,
      r: Math.random() * 6,
      c: COLORS[i % COLORS.length],
    }));
    let frame = 0;
    const draw = () => {
      g.clearRect(0, 0, w, h);
      for (const b of bits) {
        b.y += b.v;
        b.x += b.d;
        b.r += 0.08;
        if (b.y > h + 20) b.y = -20;
        g.save();
        g.translate(b.x, b.y);
        g.rotate(b.r);
        g.fillStyle = b.c;
        g.fillRect(-b.s / 2, -b.s / 4, b.s, b.s / 2);
        g.restore();
      }
      frame = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, []);
  return <canvas ref={ref} className="pointer-events-none absolute inset-0 size-full" aria-hidden />;
}

export function Celebration() {
  const { t } = usePrefs();
  const [win, setWin] = useState<Win | null>(null);
  const [quiet, setQuiet] = useState(false);
  useEffect(() => {
    const on = (e: Event) => {
      setQuiet(muted());
      setWin((e as CustomEvent<Win>).detail);
    };
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, []);
  useEffect(() => {
    if (!win) return;
    const timer = setTimeout(() => setWin(null), 7000);
    const key = (e: KeyboardEvent) => e.key === "Escape" && setWin(null);
    document.addEventListener("keydown", key);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("keydown", key);
    };
  }, [win]);
  if (!win) return null;
  return (
    <div data-celebration className="no-print fixed inset-0 z-[60] flex items-center justify-center bg-[#1a060c]/97 p-6 text-center text-white" onClick={() => setWin(null)}>
      <Confetti />
      <div className="absolute end-4 top-4 flex gap-1">
        <IconButton
          label={t(quiet ? "soundOn" : "soundOff")}
          onClick={(e) => {
            e.stopPropagation();
            setMuted(!quiet);
            setQuiet(!quiet);
          }}
        >
          {quiet ? <VolumeX className="size-6 text-white" /> : <Volume2 className="size-6 text-white" />}
        </IconButton>
        <IconButton label={t("close")} onClick={() => setWin(null)}>
          <X className="size-6 text-white" />
        </IconButton>
      </div>
      <div className="relative flex flex-col items-center gap-3 anim-crown" role="status">
        <Crown className="size-20 fill-accent text-accent" strokeWidth={1.5} />
        <div className="flex -space-x-4 rtl:space-x-reverse">
          {win.players.slice(0, 4).map((p, i) => (
            <Avatar key={i} player={{ ...p, nickname: null }} size={win.players.length > 1 ? 96 : 128} ring />
          ))}
        </div>
        <div className="mt-2 text-[44px] font-semibold leading-tight [overflow-wrap:anywhere]">{win.name}</div>
        <div className="text-xl opacity-90">{t("winsTheGame")}</div>
      </div>
    </div>
  );
}
