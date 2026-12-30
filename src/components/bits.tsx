"use client";

import {
  Building2,
  ChessKnight,
  CircleQuestionMark,
  Club,
  Coffee,
  Crown,
  Diamond,
  Dices,
  Drama,
  Gamepad2,
  Heart,
  House,
  PartyPopper,
  Spade,
  Sparkles,
  Star,
  Target,
  Tent,
  Trophy,
  Users,
  Volleyball,
  Zap,
} from "lucide-react";
import { useId, useRef, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { GAME_KINDS, KIND_KEYS, gameName } from "@/lib/games";
import { usePrefs } from "@/lib/store/prefs";
import type { Game, GameKind } from "@/lib/types";
import { GameArt, artColor } from "./game-art";
import { cx } from "./ui";

/** A domino tile: two halves with pips — the system's signature motif. */
export function DominoGlyph({ className, a = 6, b = 3 }: { className?: string; a?: number; b?: number }) {
  const L: Record<number, [number, number][]> = {
    1: [[1, 1]],
    2: [[0, 0], [2, 2]],
    3: [[0, 0], [1, 1], [2, 2]],
    4: [[0, 0], [2, 0], [0, 2], [2, 2]],
    5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]],
    6: [[0, 0], [0, 1], [0, 2], [2, 0], [2, 1], [2, 2]],
  };
  const half = (n: number, oy: number) =>
    (L[n] ?? []).map(([x, y], i) => <circle key={`${oy}-${i}`} cx={5.5 + x * 3.5} cy={oy + 2.5 + y * 3} r={1.15} fill="currentColor" />);
  return (
    <svg viewBox="0 0 18 26" className={className} fill="none" aria-hidden>
      <rect x="1" y="1" width="16" height="24" rx="3.5" stroke="currentColor" strokeWidth="1.6" />
      <line x1="4" y1="13" x2="14" y2="13" stroke="currentColor" strokeWidth="1.4" />
      {half(a, 1.6)}
      {half(b, 14.2)}
    </svg>
  );
}

/** Two fanned playing cards (used for shedding card games). */
function CardFan({ className }: { className?: string }) {
  const maskId = `card-fan-${useId().replace(/:/g, "")}`;
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden>
      <mask id={maskId}>
        <rect width="24" height="24" fill="white" />
        <rect x="10.5" y="3.5" width="10" height="15" rx="2" transform="rotate(12 15.5 11)" fill="black" stroke="black" strokeWidth="3.2" />
      </mask>
      <rect x="3.2" y="5.5" width="10" height="15" rx="2" transform="rotate(-14 8.2 13)" mask={`url(#${maskId})`} />
      <rect x="10.5" y="3.5" width="10" height="15" rx="2" transform="rotate(12 15.5 11)" />
      <ellipse cx="15.5" cy="11" rx="2.4" ry="3.8" transform="rotate(42 15.5 11)" />
    </svg>
  );
}

/** A ludo board: four homes around a cross, with a token in each. */
function LudoBoard({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden>
      <rect x="2.8" y="2.8" width="18.4" height="18.4" rx="3" />
      <path d="M9.4 2.8v18.4M14.6 2.8v18.4M2.8 9.4h18.4M2.8 14.6h18.4" strokeWidth="1.3" />
      {[6.1, 17.9].flatMap((x) => [6.1, 17.9].map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.5" fill="currentColor" stroke="none" />))}
      <path d="M12 10.4l1.6 1.6-1.6 1.6-1.6-1.6z" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** A ladder with a snake beside it. */
function SnakeLadder({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M3.5 21V3M9.5 21V3M3.5 6.5h6M3.5 10.2h6M3.5 13.9h6M3.5 17.6h6" />
      <path d="M18.6 5.2c-3.4-.6-5.2 1.2-4.6 3.2.8 2.6 6.6 2.2 6.6 5.4 0 3-6 2-6.4 4.8-.2 1.6 1.4 2.6 3.4 2.4" strokeWidth="2.3" />
      <circle cx="19.2" cy="5" r="2" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Marbles around a star-shaped board. */
function Marbles({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden>
      <path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z" />
      {[[12, 6], [18, 12], [12, 18], [6, 12]].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="1.5" fill="currentColor" stroke="none" />
      ))}
      <circle cx="12" cy="12" r="1.9" />
    </svg>
  );
}

/** A carrom board: four corner pockets and the coins in the middle. */
function CarromBoard({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden>
      <rect x="2.8" y="2.8" width="18.4" height="18.4" rx="2.4" />
      {[5.9, 18.1].flatMap((x) => [5.9, 18.1].map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.6" fill="currentColor" stroke="none" />))}
      <circle cx="12" cy="12" r="3.8" />
      <circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none" />
      <path d="M9 5.9h6M9 18.1h6M5.9 9v6M18.1 9v6" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

/** A padel racket and its ball. */
function PadelRacket({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <g transform="rotate(40 12 12)">
        <rect x="6.2" y="0.8" width="11.6" height="13.4" rx="5.6" />
        <path d="M9.6 13.8L12 17l2.4-3.2M12 17v6" />
        {[[12, 5], [9.6, 7.5], [14.4, 7.5], [12, 10]].map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="0.95" fill="currentColor" stroke="none" />
        ))}
      </g>
      <circle cx="19" cy="18.6" r="2.2" />
    </svg>
  );
}

/** A football with its panels. */
function Football({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="12" cy="12" r="9.4" />
      <path d="M12 8l3.9 2.8-1.5 4.6H9.6l-1.5-4.6z" fill="currentColor" />
      <path d="M12 8V2.8M15.9 10.8l4.9-1.6M14.4 15.4l3 4.1M9.6 15.4l-3 4.1M8.1 10.8L3.2 9.2" />
    </svg>
  );
}

/** A bowling pin and its ball. */
function Bowling({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M0-14c2.6 0 4.2 2 4 4.6-.2 2.6-1.4 4-1.2 6.4.3 3.4 3.7 5.6 3.7 10.4 0 3-1 5.2-2.3 6.6h-8.4c-1.3-1.4-2.3-3.6-2.3-6.6 0-4.8 3.4-7 3.7-10.4.2-2.4-1-3.8-1.2-6.4-.2-2.6 1.4-4.6 4-4.6z" transform="translate(7 12) scale(0.68)" strokeWidth="2.35" />
      <path d="M5 8.2h4" />
      <circle cx="17" cy="16" r="5.2" />
      {[[15.6, 14], [18, 13.6], [17.2, 16]].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="0.9" fill="currentColor" stroke="none" />
      ))}
    </svg>
  );
}

export function GameIcon({ icon, className }: { icon: string; className?: string }) {
  const cls = className?.includes("size-") ? className : cx("size-6", className);
  switch (icon) {
    case "dominoes":
      return <DominoGlyph className={cls} />;
    case "chess":
      return <ChessKnight className={cls} strokeWidth={1.6} />;
    case "cards":
      return <Club className={cls} strokeWidth={1.6} />;
    case "spade":
      return <Spade className={cls} strokeWidth={1.6} />;
    case "fan":
      return <CardFan className={cls} />;
    case "marbles":
      return <Marbles className={cls} />;
    case "carrom":
      return <CarromBoard className={cls} />;
    case "padel":
      return <PadelRacket className={cls} />;
    case "football":
      return <Football className={cls} />;
    case "bowling":
      return <Bowling className={cls} />;
    case "city":
      return <Building2 className={cls} strokeWidth={1.6} />;
    case "masks":
      return <Drama className={cls} strokeWidth={1.6} />;
    case "bolt":
      return <Zap className={cls} strokeWidth={1.6} />;
    case "ludo":
      return <LudoBoard className={cls} />;
    case "snakes":
      return <SnakeLadder className={cls} />;
    case "diamond":
      return <Diamond className={cls} strokeWidth={1.6} />;
    case "heart":
      return <Heart className={cls} strokeWidth={1.6} />;
    case "target":
      return <Target className={cls} strokeWidth={1.6} />;
    case "trophy":
      return <Trophy className={cls} strokeWidth={1.6} />;
    case "crown":
      return <Crown className={cls} strokeWidth={1.6} />;
    case "question":
      return <CircleQuestionMark className={cls} strokeWidth={1.6} />;
    case "party":
      return <PartyPopper className={cls} strokeWidth={1.6} />;
    case "ball":
      return <Volleyball className={cls} strokeWidth={1.6} />;
    case "gamepad":
      return <Gamepad2 className={cls} strokeWidth={1.6} />;
    case "star":
      return <Star className={cls} strokeWidth={1.6} />;
    default:
      return <Dices className={cls} strokeWidth={1.6} />;
  }
}

// ----------------------------------------------------------- 3D game tile

const TILE_SIZES = {
  sm: { box: "size-11", icon: "size-8", depth: 5 },
  md: { box: "size-12", icon: "size-9", depth: 6 },
  lg: { box: "size-14", icon: "size-10.5", depth: 7 },
  xl: { box: "size-20", icon: "size-15", depth: 9 },
} as const;

/**
 * A game's emblem as a small 3D block: it rests at a slight angle, follows
 * the pointer (tilt + moving highlight), and flips with a bounce when tapped.
 * Taps still reach the link or button around it. Motion is skipped for
 * people who ask for reduced motion.
 */
export function GameTile3D({
  icon,
  size = "lg",
  quiet,
  className,
}: {
  icon: string;
  quiet?: boolean; // a plain tile, for choices that aren't picked
  size?: keyof typeof TILE_SIZES;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const s = TILE_SIZES[size];
  const still = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const tilt = (e: ReactPointerEvent<HTMLSpanElement>) => {
    const el = ref.current;
    if (!el || e.pointerType !== "mouse" || still()) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width; // 0..1
    const y = (e.clientY - r.top) / r.height;
    el.style.setProperty("--rx", `${(0.5 - y) * 34}deg`);
    el.style.setProperty("--ry", `${(x - 0.5) * 38}deg`);
    el.style.setProperty("--mx", `${x * 100}%`);
    el.style.setProperty("--my", `${y * 100}%`);
    el.dataset.active = "";
  };
  const rest = () => {
    const el = ref.current;
    if (!el) return;
    for (const v of ["--rx", "--ry", "--mx", "--my"]) el.style.removeProperty(v);
    delete el.dataset.active;
  };
  const flip = () => {
    const el = ref.current;
    if (!el || still()) return;
    el.classList.remove("tile3d--flip");
    void el.offsetWidth; // restart the animation on repeated taps
    el.classList.add("tile3d--flip");
  };

  return (
    <span
      ref={ref}
      aria-hidden
      className={cx("tile3d rounded-md", s.box, quiet ? "tile3d--muted" : "tile3d--color", className)}
      style={{ "--depth": `${s.depth}px`, "--tile-color": artColor(icon) } as CSSProperties}
      onPointerMove={tilt}
      onPointerLeave={rest}
      onPointerDown={flip}
      onAnimationEnd={(e) => e.currentTarget.classList.remove("tile3d--flip")}
    >
      <span className="tile3d__body">
        <span className="tile3d__shadow" />
        {[1, 2, 3, 4].map((i) => (
          <span key={i} className="tile3d__side" style={{ "--i": i } as CSSProperties} />
        ))}
        <span className="tile3d__face">
          <span className="tile3d__gloss" />
        </span>
        <span className="tile3d__icon tile3d__icon--shade">
          <GameArt icon={icon} className={s.icon} />
        </span>
        <span className="tile3d__icon">
          <GameArt icon={icon} className={s.icon} />
        </span>
      </span>
    </span>
  );
}

export const GAME_ICONS = ["dominoes", "chess", "cards", "spade", "fan", "ludo", "snakes", "marbles", "carrom", "city", "masks", "padel", "football", "bowling", "bolt", "diamond", "heart", "dice", "target", "trophy", "crown", "question", "party", "ball", "gamepad", "star"];

export function GameName({ game, className }: { game: Game | undefined; className?: string }) {
  const { lang } = usePrefs();
  return <span className={className}>{gameName(game, lang)}</span>;
}

/** Shows both scripts: the current language first, the other quieter. */
export function GameTitle({ game }: { game: Game | undefined }) {
  const { lang } = usePrefs();
  if (!game) return null;
  const other = lang === "ar" ? game.name_en : game.name_ar;
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-2">
      <span>{gameName(game, lang)}</span>
      {other && other !== gameName(game, lang) && (
        <span className="t-caption text-ink-muted" lang={lang === "ar" ? "en" : "ar"}>
          {other}
        </span>
      )}
    </span>
  );
}

// ----------------------------------------------------------- groups
export const GROUP_COLORS: Record<string, string> = {
  brand: "var(--brand)",
  accent: "var(--accent)",
  periwinkle: "var(--glow-periwinkle)",
  lilac: "var(--glow-lilac)",
  positive: "var(--positive)",
  negative: "var(--negative)",
};

export const GROUP_ICONS = ["users", "home", "coffee", "sparkles", "tent", "gamepad", "trophy", "star", "heart"];

export function GroupIcon({ icon, className }: { icon: string; className?: string }) {
  const cls = cx("size-5", className);
  const p = { className: cls, strokeWidth: 1.8 };
  switch (icon) {
    case "home":
      return <House {...p} />;
    case "coffee":
      return <Coffee {...p} />;
    case "sparkles":
      return <Sparkles {...p} />;
    case "tent":
      return <Tent {...p} />;
    case "gamepad":
      return <Gamepad2 {...p} />;
    case "trophy":
      return <Trophy {...p} />;
    case "star":
      return <Star {...p} />;
    case "heart":
      return <Heart {...p} />;
    default:
      return <Users {...p} />;
  }
}

export function GroupBadge({ color, icon, size = 40 }: { color: string; icon: string; size?: number }) {
  return (
    <span
      className="relative inline-flex shrink-0 items-center justify-center rounded-md text-ink"
      style={{ width: size, height: size }}
    >
      <span className="absolute inset-0 rounded-md opacity-30" style={{ background: GROUP_COLORS[color] ?? GROUP_COLORS.brand }} />
      <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full" style={{ background: GROUP_COLORS[color] ?? GROUP_COLORS.brand }} />
      <span className="relative text-ink">
        <GroupIcon icon={icon} />
      </span>
    </span>
  );
}

// ----------------------------------------------------------- game types
/** A game's 3D tile. */
export function GameEmblem({ game, size, className }: { game: Game | undefined; size?: keyof typeof TILE_SIZES; className?: string }) {
  const icon = game?.key === "hand_rusi" && game.icon === "cards" ? "cards_red" : (game?.icon ?? "dice"); // tells the two Hand games apart
  return <GameTile3D icon={icon} size={size} className={className} />;
}

export function KindPicker({ value, onChange }: { value: GameKind | null; onChange: (k: GameKind) => void }) {
  const { t } = usePrefs();
  return (
    <div role="radiogroup" aria-label={t("gameType")} className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {KIND_KEYS.map((k) => (
        <button
          key={k}
          type="button"
          role="radio"
          aria-checked={value === k}
          onClick={() => onChange(k)}
          className={cx(
            "flex min-h-14 items-center gap-2.5 rounded-md border-2 px-2.5 py-2 text-start t-label transition-colors",
            value === k ? "border-brand bg-brand-soft" : "border-divider hover:border-border",
          )}
        >
          <span className="flex size-9 shrink-0 items-center justify-center rounded-sm" style={{ background: artColor(GAME_KINDS[k].icon) }}>
            <GameArt icon={GAME_KINDS[k].icon} className="size-7" />
          </span>
          <span className="min-w-0 leading-tight">{t(`kind_${k}`)}</span>
        </button>
      ))}
    </div>
  );
}

/** Marks a game that is part of Game Night Plus. By default it sits in the corner of a positioned parent. */
export function PlusTag({ className = "absolute end-2 top-2" }: { className?: string }) {
  return (
    <span className={cx(className, "inline-flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-[11px] font-semibold text-accent-ink")}>
      <Crown className="size-3" /> Plus
    </span>
  );
}
