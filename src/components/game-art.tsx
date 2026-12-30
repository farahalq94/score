import type { ReactNode } from "react";

/**
 * The full-colour game drawings on the 3D tiles (48×48, centred on 24,24).
 * Small icons inside text use the plain one-colour GameIcon instead.
 */

const INK = "#3a1220";
const CREAM = "#fff6e6";
const RED = "#e5383b";
const BLUE = "#2f7fd8";
const GREEN = "#2fa866";
const GOLD = "#ffc233";

const SUIT = {
  heart: "M12 21C5 15.5 2.5 12 2.5 8.3c0-3 2.3-5.1 5-5.1 1.9 0 3.5 1 4.5 2.6 1-1.6 2.6-2.6 4.5-2.6 2.7 0 5 2.1 5 5.1C21.5 12 19 15.5 12 21z",
  diamond: "M12 1.5L20 12l-8 10.5L4 12z",
  spade: "M12 2c5 4.6 9 7.6 9 11.7a4.5 4.5 0 0 1-7.7 3.1c.2 2 .9 3.4 2.2 4.7h-7c1.3-1.3 2-2.7 2.2-4.7A4.5 4.5 0 0 1 3 13.7C3 9.6 7 6.6 12 2z",
  club: "M12 2a4.8 4.8 0 0 1 4.2 7.1 4.8 4.8 0 1 1-2.8 7.7c.2 1.9.9 3.3 2.1 4.7h-7c1.2-1.4 1.9-2.8 2.1-4.7a4.8 4.8 0 1 1-2.8-7.7A4.8 4.8 0 0 1 12 2z",
};
type SuitName = keyof typeof SUIT;

const Suit = ({ s, x, y, size, fill }: { s: SuitName; x: number; y: number; size: number; fill: string }) => (
  <path d={SUIT[s]} fill={fill} transform={`translate(${x - size / 2} ${y - size / 2}) scale(${size / 24})`} />
);

/** A playing card centred on x,y. */
const Card = ({ x, y, r = 0, w = 19, h = 27, fill = CREAM, children }: { x: number; y: number; r?: number; w?: number; h?: number; fill?: string; children?: ReactNode }) => (
  <g transform={`translate(${x} ${y}) rotate(${r})`}>
    <rect x={-w / 2} y={-h / 2} width={w} height={h} rx="3.2" fill={fill} stroke={INK} strokeWidth="1.8" />
    {children}
  </g>
);

const dots = (list: [number, number][], r: number, fill: string) => list.map(([x, y]) => <circle key={`${x},${y}`} cx={x} cy={y} r={r} fill={fill} />);

const fan = (left: SuitName, right: SuitName, top: SuitName, side: string, main: string) => (
  <>
    <Card x={14.5} y={26} r={-20}><Suit s={left} x={-3.5} y={-6} size={7} fill={side} /></Card>
    <Card x={33.5} y={26} r={20}><Suit s={right} x={3.5} y={-6} size={7} fill={side} /></Card>
    <Card x={24} y={23.5} w={20} h={29}><Suit s={top} x={0} y={0} size={14} fill={main} /></Card>
  </>
);

const PIN = "M0-14c2.6 0 4.2 2 4 4.6-.2 2.6-1.4 4-1.2 6.4.3 3.4 3.7 5.6 3.7 10.4 0 3-1 5.2-2.3 6.6h-8.4c-1.3-1.4-2.3-3.6-2.3-6.6 0-4.8 3.4-7 3.7-10.4.2-2.4-1-3.8-1.2-6.4-.2-2.6 1.4-4.6 4-4.6z";

const ART: Record<string, { bg: string; art: ReactNode }> = {
  dominoes: {
    bg: "#12a08f",
    art: (
      <>
        <g transform="translate(15.5 25) rotate(-14)">
          <rect x="-8" y="-15" width="16" height="30" rx="4" fill={CREAM} stroke={INK} strokeWidth="1.8" />
          <path d="M-5 0H5" stroke={INK} strokeWidth="1.6" strokeLinecap="round" />
          {dots([[-3.5, -10.5], [3.5, -10.5], [0, -7.5], [-3.5, -4.5], [3.5, -4.5]], 1.7, RED)}
          {dots([[-3, 4.5], [0, 7.5], [3, 10.5]], 1.7, BLUE)}
        </g>
        <g transform="translate(33 23) rotate(14)">
          <rect x="-8" y="-15" width="16" height="30" rx="4" fill={GOLD} stroke={INK} strokeWidth="1.8" />
          <path d="M-5 0H5" stroke={INK} strokeWidth="1.6" strokeLinecap="round" />
          {dots([[0, -7.5], [-3.3, 4.5], [3.3, 4.5], [-3.3, 10.5], [3.3, 10.5]], 1.7, INK)}
        </g>
      </>
    ),
  },
  chess: {
    bg: "#3f6fb5",
    art: (
      <g stroke={INK} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
        <path d="M16 35c.5-6.5 6.5-8.5 7-14-2.5 2.5-5 3-7.5 4.5-1.8 1-4.5 0-5-2.3-.3-1.6.7-2.7 1.7-4.2C14.5 15.5 15.5 11 21 8.5L21.5 4.5l4.5 3.3C33.5 9.5 37 16 36.5 24c-.2 4.5-1.5 7-1.5 11z" fill={CREAM} />
        <path d="M27 8.5c5.5 3 7.5 9 6.5 16" fill="none" stroke={GOLD} strokeWidth="2.6" />
        <rect x="12.5" y="35" width="25" height="7.5" rx="2.8" fill={GOLD} />
        <circle cx="20.5" cy="15" r="1.5" fill={INK} stroke="none" />
      </g>
    ),
  },
  cards: { bg: "#2c9c5c", art: fan("heart", "diamond", "club", RED, INK) },
  cards_red: { bg: "#d8344a", art: fan("spade", "club", "heart", INK, RED) },
  spade: {
    bg: "#e8762c",
    art: (
      <>
        <Card x={27.5} y={25} r={13} fill="#8c1c3a"><path d="M-5 -9L5 9M5 -9L-5 9" stroke={GOLD} strokeWidth="1.6" strokeLinecap="round" /></Card>
        <Card x={20.5} y={24} r={-9} w={21} h={30}><Suit s="spade" x={0} y={0} size={15} fill={INK} /></Card>
      </>
    ),
  },
  fan: {
    bg: "#f2a51f",
    art: (
      <>
        <Card x={13.5} y={27} r={-28} fill={BLUE}><ellipse rx="4" ry="7" transform="rotate(30)" fill={CREAM} /></Card>
        <Card x={34.5} y={27} r={28} fill={GREEN}><ellipse rx="4" ry="7" transform="rotate(30)" fill={CREAM} /></Card>
        <Card x={24} y={22.5} w={20} h={29} fill={RED}>
          <ellipse rx="6" ry="10" transform="rotate(30)" fill={CREAM} />
          <path d="M0 -5.2l1.6 3.3 3.6.5-2.6 2.5.6 3.6L0 3l-3.2 1.7.6-3.6-2.6-2.5 3.6-.5z" fill={GOLD} stroke={INK} strokeWidth="1.1" strokeLinejoin="round" />
        </Card>
      </>
    ),
  },
  ludo: {
    bg: "#39a9e0",
    art: (
      <g stroke={INK} strokeWidth="1.8" strokeLinejoin="round">
        <rect x="6" y="6" width="36" height="36" rx="5" fill={CREAM} />
        <path d="M11 6h8v13H6v-8a5 5 0 0 1 5-5z" fill={RED} />
        <path d="M29 6h8a5 5 0 0 1 5 5v8H29z" fill={GREEN} />
        <path d="M6 29h13v13h-8a5 5 0 0 1-5-5z" fill={BLUE} />
        <path d="M29 29h13v8a5 5 0 0 1-5 5h-8z" fill={GOLD} />
        <path d="M24 18.5l1.7 3.6 3.9.5-2.9 2.7.8 3.9-3.5-1.9-3.5 1.9.8-3.9-2.9-2.7 3.9-.5z" fill={GOLD} strokeWidth="1.2" />
        <g strokeWidth="0">{dots([[12.5, 12.5], [35.5, 12.5], [12.5, 35.5], [35.5, 35.5]], 3.5, CREAM)}</g>
      </g>
    ),
  },
  snakes: {
    bg: "#f47b3c",
    art: (
      <g strokeLinecap="round" strokeLinejoin="round" fill="none">
        <path d="M9 42L14 6M20 42L25 6M10 35h11M11 28h11M12 21h11M13 14h11" stroke={INK} strokeWidth="5" />
        <path d="M9 42L14 6M20 42L25 6M10 35h11M11 28h11M12 21h11M13 14h11" stroke={CREAM} strokeWidth="2.2" />
        <path d="M34 13c-8 4 7 9 1 15s-14 2-10 13" stroke={INK} strokeWidth="8.6" />
        <path d="M34 13c-8 4 7 9 1 15s-14 2-10 13" stroke="#45c46f" strokeWidth="5.2" />
        <path d="M34 13c-8 4 7 9 1 15s-14 2-10 13" stroke={GOLD} strokeWidth="1.7" strokeDasharray="0.1 5" />
        <path d="M42 13.5l3 .5" stroke={RED} strokeWidth="1.8" />
        <ellipse cx="36.5" cy="11.5" rx="6.5" ry="5.3" fill="#45c46f" stroke={INK} strokeWidth="1.7" />
        <circle cx="38.3" cy="10" r="1.7" fill={INK} />
        <path d="M37 14.2c1.5.6 3 .4 4-.5" stroke={INK} strokeWidth="1.2" />
      </g>
    ),
  },
  marbles: {
    bg: "#e8508a",
    art: (
      <>
        <path d="M17.5 5h13a2 2 0 0 1 2 2v8.5H41a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2h-8.5V41a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-8.5H7a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2h8.5V7a2 2 0 0 1 2-2z" fill="#f3c98b" stroke={INK} strokeWidth="1.8" />
        {([[24, 11.5, RED], [36.5, 24, BLUE], [24, 36.5, GREEN], [11.5, 24, GOLD]] as const).map(([x, y, c]) => (
          <g key={c}>
            <circle cx={x} cy={y} r="4.5" fill={c} stroke={INK} strokeWidth="1.5" />
            <circle cx={x - 1.4} cy={y - 1.5} r="1.1" fill="#fff" />
          </g>
        ))}
        <circle cx="24" cy="24" r="3.3" fill={INK} opacity="0.3" />
      </>
    ),
  },
  carrom: {
    bg: "#0f8494",
    art: (
      <>
        <rect x="5.5" y="5.5" width="37" height="37" rx="5" fill="#a65324" stroke={INK} strokeWidth="1.8" />
        <rect x="10" y="10" width="28" height="28" rx="2.5" fill="#f7d49a" />
        {dots([[12.5, 12.5], [35.5, 12.5], [12.5, 35.5], [35.5, 35.5]], 3.2, INK)}
        <circle cx="24" cy="24" r="8.5" fill="none" stroke="#a65324" strokeWidth="1.5" />
        <circle cx="24" cy="24" r="3.8" fill={RED} stroke={INK} strokeWidth="1.3" />
        {([[24, 14.8, INK], [33.2, 24, CREAM], [24, 33.2, INK], [14.8, 24, CREAM]] as const).map(([x, y, c]) => (
          <circle key={`${x},${y}`} cx={x} cy={y} r="3.4" fill={c} stroke={INK} strokeWidth="1.3" />
        ))}
      </>
    ),
  },
  city: {
    bg: "#4bbf9a",
    art: (
      <g stroke={INK} strokeWidth="1.8" strokeLinejoin="round">
        <path d="M22 40V13l10-7 10 7v27z" fill={RED} />
        <path d="M6 40V28l9.5-8.5L25 28v12z" fill="#3fae5f" />
        <path d="M12.5 40v-7h6v7z" fill={CREAM} />
        <g fill={GOLD} strokeWidth="1.3">
          <rect x="29.5" y="15" width="5" height="5" rx="1" />
          <rect x="29.5" y="24" width="5" height="5" rx="1" />
        </g>
        <circle cx="36" cy="36" r="7" fill={GOLD} />
        <path d="M36 32.5l1.1 2.3 2.5.3-1.9 1.7.5 2.5-2.2-1.3-2.2 1.3.5-2.5-1.9-1.7 2.5-.3z" fill={CREAM} strokeWidth="1" />
      </g>
    ),
  },
  masks: {
    bg: "#c22f63",
    art: (
      <g stroke={INK} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
        <g transform="translate(32.5 28) rotate(12)">
          <path d="M-10 -11c6 2.5 14 2.5 20 0 1 11-2 21-10 24-8-3-11-13-10-24z" fill="#58b7ea" />
          <path d="M-6 -3l4-1.5M6 -3l-4-1.5M-4 7c2-3 6-3 8 0" fill="none" />
        </g>
        <g transform="translate(17 20) rotate(-10)">
          <path d="M-11.5 -12c7 3 16 3 23 0 1 12-2.5 23-11.5 26.5-9-3.5-12.5-14.5-11.5-26.5z" fill={GOLD} />
          <path d="M-7 -2.5c1-2 3-2 4 0M3 -2.5c1-2 3-2 4 0" fill="none" />
          <path d="M-6 3h12c-.5 4.5-3 6.5-6 6.5S-5.5 7.5-6 3z" fill={RED} />
        </g>
      </g>
    ),
  },
  padel: {
    bg: "#2b84e0",
    art: (
      <>
        <g transform="translate(21.5 21.5) rotate(-38)" stroke={INK} strokeWidth="1.8" strokeLinejoin="round">
          <rect x="-3" y="11" width="6" height="16" rx="2.5" fill={INK} />
          <path d="M-6 8L0 15l6-7z" fill={CREAM} />
          <rect x="-11.5" y="-17" width="23" height="27" rx="11" fill={RED} />
          <g stroke="none">{dots([[0, -10], [-5, -6.5], [5, -6.5], [0, -3.5], [-5, 0], [5, 0], [0, 3.5]], 1.6, CREAM)}</g>
        </g>
        <circle cx="37" cy="13" r="6" fill="#d9ef4a" stroke={INK} strokeWidth="1.8" />
        <path d="M32.5 10.5c3 .3 5.5 3 5.3 8" fill="none" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" />
      </>
    ),
  },
  football: {
    bg: "#45b649",
    art: (
      <g stroke={INK} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
        <path d="M6 36V9h36v27" fill="none" strokeWidth="5.6" />
        <path d="M13 11v22M20 11v22M27 11v22M34 11v22M8 17h32M8 24h32M8 31h32" stroke={CREAM} strokeWidth="1.2" opacity="0.75" />
        <path d="M6 36V9h36v27" fill="none" stroke={CREAM} strokeWidth="2.6" />
        <circle cx="24" cy="30" r="12.5" fill={CREAM} />
        <path d="M24 24.4l5.4 3.9-2.1 6.3h-6.6l-2.1-6.3z" fill={INK} />
        <path d="M24 24.4v-6.6M29.4 28.3l6.2-2M27.3 34.6l3.8 5.2M20.7 34.6l-3.8 5.2M18.6 28.3l-6.2-2" fill="none" />
      </g>
    ),
  },
  bowling: {
    bg: "#7a4fd0",
    art: (
      <g stroke={INK} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
        {([[33, 20, 14], [17, 20, -10]] as const).map(([x, y, r]) => (
          <g key={x} transform={`translate(${x} ${y}) rotate(${r})`}>
            <path d={PIN} fill={CREAM} />
            <path d="M-2.4-5.6h4.8M-2.1-2.6h4.2" stroke={RED} strokeWidth="1.9" strokeLinecap="butt" />
          </g>
        ))}
        <circle cx="25" cy="32.5" r="10.5" fill={BLUE} />
        <path d="M17.8 32c.2-2.6 1.5-4.6 3.6-5.6" fill="none" stroke="#fff" strokeWidth="2" />
        <g stroke="none">{dots([[25.5, 27.6], [30, 28.6], [27, 32.4]], 1.6, INK)}</g>
      </g>
    ),
  },
  bolt: {
    bg: "#8f2347",
    art: (
      <>
        <Card x={16.5} y={26} r={-15}><Suit s="diamond" x={-4} y={-7} size={7} fill={RED} /></Card>
        <Card x={31.5} y={26} r={15}><Suit s="heart" x={4} y={7} size={7} fill={RED} /></Card>
        <path d="M28 4L13.5 26H23l-3 18 15.5-23.5H25.5z" fill={GOLD} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      </>
    ),
  },
  diamond: { bg: "#f2a51f", art: <path d={SUIT.diamond} transform="translate(5 4.5) scale(1.6)" fill={RED} stroke={INK} strokeWidth="1.2" strokeLinejoin="round" /> },
  heart: {
    bg: "#f58aa5",
    art: (
      <>
        <path d={SUIT.heart} transform="translate(4.8 5) scale(1.6)" fill={RED} stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M12.5 19c0-3 1.8-5 4.5-5.2" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
      </>
    ),
  },
  dice: {
    bg: "#12a08f",
    art: (
      <>
        <g transform="translate(17 28) rotate(-12)">
          <rect x="-11" y="-11" width="22" height="22" rx="5.5" fill={CREAM} stroke={INK} strokeWidth="1.8" />
          {dots([[-5, -5], [5, -5], [0, 0], [-5, 5], [5, 5]], 2, RED)}
        </g>
        <g transform="translate(34 15.5) rotate(16)">
          <rect x="-8.5" y="-8.5" width="17" height="17" rx="4.5" fill={GOLD} stroke={INK} strokeWidth="1.8" />
          {dots([[-3.7, -3.7], [0, 0], [3.7, 3.7]], 1.7, INK)}
        </g>
      </>
    ),
  },
  target: {
    bg: "#3f6fb5",
    art: (
      <>
        <circle cx="22.5" cy="25.5" r="16.5" fill={CREAM} stroke={INK} strokeWidth="1.8" />
        <circle cx="22.5" cy="25.5" r="11.5" fill={RED} />
        <circle cx="22.5" cy="25.5" r="6.5" fill={CREAM} />
        <circle cx="22.5" cy="25.5" r="2.8" fill={RED} />
        <path d="M22.5 25.5L37 11" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
        <path d="M35 13l1-6.5 5-3 .5 4 4 .5-3 5-6.5 1z" fill={GOLD} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
      </>
    ),
  },
  trophy: {
    bg: "#8f2347",
    art: (
      <g stroke={INK} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
        <path d="M14 10H6.5c0 8 3 12 9 12.5M34 10h7.5c0 8-3 12-9 12.5" fill="none" stroke={INK} strokeWidth="5" />
        <path d="M14 10H6.5c0 8 3 12 9 12.5M34 10h7.5c0 8-3 12-9 12.5" fill="none" stroke={GOLD} strokeWidth="1.9" />
        <path d="M21 27h6v8h-6z" fill="#e39a12" />
        <path d="M13 6h22c0 13-2.5 23-11 23S13 19 13 6z" fill={GOLD} />
        <rect x="14" y="35" width="20" height="7" rx="2.2" fill={RED} />
        <path d="M24 10.5l1.7 3.5 3.9.5-2.9 2.7.8 3.9-3.5-1.9-3.5 1.9.8-3.9-2.9-2.7 3.9-.5z" fill={CREAM} strokeWidth="1.2" />
      </g>
    ),
  },
  crown: {
    bg: "#c22f63",
    art: (
      <g stroke={INK} strokeWidth="1.8" strokeLinejoin="round">
        <path d="M8 36L5.5 14l10 8L24 8l8.5 14 10-8L40 36z" fill={GOLD} />
        <rect x="8" y="34" width="32" height="7" rx="2.5" fill="#e39a12" />
        <g strokeWidth="1.5">
          <circle cx="24" cy="27" r="3.3" fill={RED} />
          <circle cx="24" cy="8" r="2.8" fill={BLUE} />
          <circle cx="5.5" cy="14" r="2.5" fill={GREEN} />
          <circle cx="42.5" cy="14" r="2.5" fill={GREEN} />
        </g>
      </g>
    ),
  },
  question: {
    bg: "#2b84e0",
    art: (
      <>
        <path d="M13 6h22a7 7 0 0 1 7 7v15a7 7 0 0 1-7 7H24l-9 8v-8h-2a7 7 0 0 1-7-7V13a7 7 0 0 1 7-7z" fill={GOLD} stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M18.5 16.5c0-3.3 2.5-5.2 5.5-5.2s5.5 1.9 5.5 4.9c0 3.9-5.3 3.8-5.3 7.6" fill="none" stroke={INK} strokeWidth="3.6" strokeLinecap="round" />
        <circle cx="24.2" cy="29.5" r="2.3" fill={INK} />
      </>
    ),
  },
  party: {
    bg: "#e8508a",
    art: (
      <>
        <path d="M6.5 42L16.5 16 32.5 32z" fill={GOLD} stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M13.5 24l10.5 11.5M10 33l5.5 6" stroke={RED} strokeWidth="2.6" />
        <ellipse cx="24.5" cy="24" rx="4.5" ry="11.3" transform="rotate(-45 24.5 24)" fill={RED} stroke={INK} strokeWidth="1.8" />
        <path d="M25 18c-1-5 3-6 1-11M31 24c5 1 6-3 11-1M28.5 20.5L38 11" fill="none" stroke={CREAM} strokeWidth="2.6" strokeLinecap="round" />
        {dots([[33, 6], [42, 15]], 2.3, BLUE)}
        {dots([[17.5, 8], [41, 31]], 2.2, GOLD)}
        {dots([[42, 6.5], [34.5, 16]], 1.8, "#7fe0a5")}
      </>
    ),
  },
  ball: {
    bg: "#2c9c5c",
    art: (
      <g stroke={INK} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
        <circle cx="24" cy="24" r="17.5" fill={CREAM} />
        <path d="M24 16l7.6 5.5-2.9 9h-9.4l-2.9-9z" fill={INK} />
        <path d="M24 16V7M31.6 21.5l8.9-3M28.7 30.5l5.3 7.5M19.3 30.5L14 38M16.4 21.5l-8.9-3" fill="none" />
      </g>
    ),
  },
  gamepad: {
    bg: "#f47b3c",
    art: (
      <g stroke={INK} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
        <path d="M15 13h18c6 0 8.5 5 10 13 1.2 6.5.5 11-3.5 11-4 0-5.5-6-9.5-6H18c-4 0-5.5 6-9.5 6S3.8 32.5 5 26c1.5-8 4-13 10-13z" fill={CREAM} />
        <path d="M15.5 18.5v7M12 22h7" stroke={INK} strokeWidth="3" />
        <g strokeWidth="1.3">
          <circle cx="32" cy="18.5" r="2.2" fill={RED} />
          <circle cx="36" cy="22.3" r="2.2" fill={BLUE} />
          <circle cx="32" cy="26" r="2.2" fill={GREEN} />
          <circle cx="28" cy="22.3" r="2.2" fill={GOLD} />
        </g>
      </g>
    ),
  },
  star: {
    bg: "#39a9e0",
    art: (
      <g stroke={INK} strokeLinejoin="round" strokeLinecap="round">
        <path d="M24 5l5.8 11.8 13 1.9-9.4 9.2 2.2 12.9L24 34.7l-11.6 6.1 2.2-12.9-9.4-9.2 13-1.9z" fill={GOLD} strokeWidth="1.8" />
        <path d="M20 26c1.5 3.5 6.5 3.5 8 0" fill="none" strokeWidth="1.8" />
        <circle cx="20" cy="21.5" r="1.7" fill={INK} stroke="none" />
        <circle cx="28" cy="21.5" r="1.7" fill={INK} stroke="none" />
      </g>
    ),
  },
};

/** Nudges [right, down, scale] so each drawing sits in the middle of its tile. */
const FIT: Record<string, [number, number, number?]> = {
  cards: [0, -1.5],
  cards_red: [0, -1.5],
  fan: [0, -1.7, 0.9],
  snakes: [-2.5, 0],
  padel: [-0.6, -1.4],
  dice: [0, 1],
  target: [-1.8, 1.3],
  party: [-1.4, 1.2],
};

const artOf = (icon: string) => ART[icon] ?? ART.dice;

export const artColor = (icon: string) => artOf(icon).bg;

export function GameArt({ icon, className }: { icon: string; className?: string }) {
  const [x, y, k = 1] = FIT[icon] ?? [0, 0];
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden>
      <g transform={`translate(24 24) scale(${k}) translate(${x - 24} ${y - 24})`}>{artOf(icon).art}</g>
    </svg>
  );
}
