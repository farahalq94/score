import { loadImage } from "./image";

export interface CardSpec {
  kicker: string;
  title: string;
  sub?: string;
  /** one large number or word */
  big?: string;
  people: { name: string; avatar: string | null }[];
  crown?: boolean;
  rows: { label: string; value: string }[];
  footer: string;
  rtl: boolean;
}

const W = 1080;
const H = 1350;
const GOLD = "#e0ae48";

/** Draw a 4:5 picture (fits WhatsApp and Instagram) and return it as a PNG. */
export async function drawCard(s: CardSpec): Promise<Blob> {
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  const family = getComputedStyle(document.body).fontFamily;
  const all = [s.kicker, s.title, s.sub, s.big, s.footer, ...s.rows.flatMap((r) => [r.label, r.value])].join(" ");
  await Promise.all([400, 600].map((w) => document.fonts.load(`${w} 40px ${family}`, all))).catch(() => {});
  g.direction = s.rtl ? "rtl" : "ltr";
  g.textBaseline = "alphabetic";

  const bg = g.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#c2502a");
  bg.addColorStop(0.22, "#a8234a");
  bg.addColorStop(0.6, "#4a0d20");
  bg.addColorStop(1, "#1a060c");
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  for (const [x, y, r, col] of [[W * 0.85, 60, 620, "242,154,171"], [40, H * 0.75, 560, "224,174,72"]] as const) {
    const glow = g.createRadialGradient(x, y, 0, x, y, r);
    glow.addColorStop(0, `rgba(${col},0.28)`);
    glow.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = glow;
    g.fillRect(0, 0, W, H);
  }

  /** Draw a line of text, shrinking it (then cutting it) to fit. */
  const text = (str: string, x: number, y: number, size: number, o: { w?: number; color?: string; max?: number; align?: CanvasTextAlign } = {}) => {
    const max = o.max ?? W - 140;
    let px = size;
    const font = () => (g.font = `${o.w ?? 600} ${px}px ${family}`);
    font();
    while (g.measureText(str).width > max && px > size * 0.55) {
      px -= 2;
      font();
    }
    let out = str;
    while (g.measureText(out).width > max && out.length > 2) out = `${[...out].slice(0, -2).join("")}…`;
    g.fillStyle = o.color ?? "#fff";
    g.textAlign = o.align ?? "center";
    g.fillText(out, x, y);
  };

  text(s.kicker, W / 2, 112, 40, { w: 400, color: "#f6cdd6" });

  const people = s.people.slice(0, 4);
  let y = 170;
  if (people.length) {
    const r = people.length === 1 ? 150 : people.length === 2 ? 120 : 92;
    const step = r * 1.7;
    if (s.crown) {
      g.save();
      g.translate(W / 2, y + 45);
      g.fillStyle = GOLD;
      g.beginPath();
      g.moveTo(-70, 40);
      g.lineTo(-84, -36);
      g.lineTo(-38, -2);
      g.lineTo(0, -58);
      g.lineTo(38, -2);
      g.lineTo(84, -36);
      g.lineTo(70, 40);
      g.closePath();
      g.fill();
      g.restore();
      y += 105;
    }
    const cy = y + r + 10;
    for (const [i, p] of people.entries()) {
      const cx = W / 2 + (i - (people.length - 1) / 2) * step * (s.rtl ? -1 : 1);
      g.save();
      g.beginPath();
      g.arc(cx, cy, r, 0, Math.PI * 2);
      g.fillStyle = "#5a1024";
      g.fill();
      g.clip();
      const img = p.avatar ? await loadImage(p.avatar).catch(() => null) : null;
      if (img) {
        const m = Math.min(img.width, img.height);
        g.drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, cx - r, cy - r, r * 2, r * 2);
      } else text([...p.name.trim()][0]?.toUpperCase() ?? "", cx, cy + r * 0.34, r);
      g.restore();
      g.beginPath();
      g.arc(cx, cy, r, 0, Math.PI * 2);
      g.lineWidth = 10;
      g.strokeStyle = GOLD;
      g.stroke();
    }
    y = cy + r + 20;
  } else y += 40;

  y += 90;
  text(s.title, W / 2, y, 84);
  if (s.sub) {
    y += 62;
    text(s.sub, W / 2, y, 40, { w: 400, color: "#f6cdd6" });
  }
  if (s.big) {
    y += 150;
    text(s.big, W / 2, y, 150, { color: GOLD });
  }
  y += 50;

  // as many rows as fit above the footer
  const rowH = 78;
  const rows = s.rows.slice(0, Math.max(0, Math.floor((H - 130 - y) / rowH)));
  for (const row of rows) {
    g.fillStyle = "rgba(255,255,255,0.09)";
    g.beginPath();
    g.roundRect(80, y, W - 160, rowH - 12, 20);
    g.fill();
    const [start, end] = s.rtl ? [W - 112, 112] : [112, W - 112];
    g.font = `600 34px ${family}`;
    const vw = Math.min(g.measureText(row.value).width, 480);
    text(row.value, end, y + 45, 34, { align: s.rtl ? "left" : "right", max: 480 });
    text(row.label, start, y + 45, 34, { w: 400, align: s.rtl ? "right" : "left", max: W - 260 - vw, color: "#fbe6ea" });
    y += rowH;
  }
  text(s.footer, W / 2, H - 52, 32, { w: 400, color: "#f6cdd6" });

  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("No picture"))), "image/png"));
}
