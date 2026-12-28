// Regenerates the app icons from the domino mark: node scripts/make-icons.mjs
import { writeFileSync } from "node:fs";
import sharp from "sharp";

const PIPS = {
  5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]],
  6: [[0, 0], [0, 1], [0, 2], [2, 0], [2, 1], [2, 2]],
};
const half = (n, oy) =>
  PIPS[n].map(([x, y]) => `<circle cx="${5.5 + x * 3.5}" cy="${oy + 2.5 + y * 3}" r="1.15" fill="#f4f0e8"/>`).join("");

/** radius: corner radius out of 512 (0 = full bleed); mark: height of the domino out of 512 */
const svg = (radius, mark) => {
  const k = mark / 26;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b3304f"/><stop offset="1" stop-color="#6b1228"/></linearGradient></defs>
  <rect width="512" height="512" rx="${radius}" fill="url(#g)"/>
  <g transform="translate(${256 - 9 * k} ${256 - 13 * k}) scale(${k})" fill="none" stroke="#f4f0e8">
    <rect x="1" y="1" width="16" height="24" rx="3.5" stroke-width="1.6"/>
    <line x1="4" y1="13" x2="14" y2="13" stroke-width="1.4"/>
    <g stroke="none">${half(6, 1.6)}${half(5, 14.2)}</g>
  </g></svg>`);
};
const png = (src, size) => sharp(src).resize(size, size).png().toBuffer();

const rounded = svg(116, 340);
writeFileSync("public/icons/icon-192.png", await png(rounded, 192));
writeFileSync("public/icons/icon-512.png", await png(rounded, 512));
writeFileSync("public/icons/maskable-512.png", await png(svg(0, 280), 512)); // inside Android's safe zone
writeFileSync("src/app/apple-icon.png", await png(svg(0, 330), 180)); // iOS rounds the corners itself

// favicon.ico holding one 48px PNG
const fav = await png(rounded, 48);
const head = Buffer.alloc(22);
head.writeUInt16LE(1, 2); head.writeUInt16LE(1, 4);
head[6] = 48; head[7] = 48;
head.writeUInt16LE(1, 10); head.writeUInt16LE(32, 12);
head.writeUInt32LE(fav.length, 14); head.writeUInt32LE(22, 18);
writeFileSync("src/app/favicon.ico", Buffer.concat([head, fav]));
