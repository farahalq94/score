// Regenerates the app icons and logo from one drawing: node scripts/make-icons.mjs
import { writeFileSync } from "node:fs";
import sharp from "sharp";

/** The mark: a smiling dice resting in a crescent moon (game + night), on a 512 grid. */
const MARK = `
  <mask id="m"><rect width="512" height="512" fill="#fff"/><circle cx="308" cy="204" r="158" fill="#000"/></mask>
  <circle cx="248" cy="264" r="188" fill="#ffd257" mask="url(#m)"/>
  <g fill="#fff6e6">
    <path d="M96 48l11 27 27 11-27 11-11 27-11-27-27-11 27-11z"/>
    <path d="M444 366l8 20 20 8-20 8-8 20-8-20-20-8 20-8z"/>
  </g>
  <g transform="translate(284 232) rotate(10) scale(.95)">
    <rect x="-66" y="-140" width="204" height="204" rx="50" fill="#f4b183"/>
    <path d="M-102 -52L-66 -90a50 50 0 0 1 50-50L-52 -102zM102 52L138 14a50 50 0 0 1-50 50L52 102z" fill="#f4b183"/>
    <g fill="#7a1530">
      <ellipse cx="121" cy="-72" rx="8" ry="13"/><ellipse cx="121" cy="-20" rx="8" ry="13"/>
      <ellipse cx="-14" cy="-122" rx="14" ry="8"/><ellipse cx="38" cy="-122" rx="14" ry="8"/><ellipse cx="90" cy="-122" rx="14" ry="8"/>
    </g>
    <rect x="-102" y="-102" width="204" height="204" rx="50" fill="#fff6e6"/>
    <g fill="#e8436a" opacity=".55"><circle cx="-64" cy="22" r="17"/><circle cx="64" cy="22" r="17"/></g>
    <g fill="#4a0d20"><circle cx="-42" cy="-22" r="20"/><circle cx="42" cy="-22" r="20"/></g>
    <g fill="#fff"><circle cx="-36" cy="-29" r="7"/><circle cx="48" cy="-29" r="7"/></g>
    <path d="M-38 26a38 38 0 0 0 76 0z" fill="#4a0d20" stroke="#4a0d20" stroke-width="10" stroke-linejoin="round"/>
    <path d="M-20 52a22 16 0 0 1 40 0a34 34 0 0 1-40 0z" fill="#ff7a59"/>
  </g>`;

/** radius: corner radius out of 512 (0 = full bleed); scale: size of the mark */
const svg = (radius, scale) =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff8a3d"/><stop offset=".45" stop-color="#e0305f"/><stop offset="1" stop-color="#7a1530"/></linearGradient></defs>
  <rect width="512" height="512" rx="${radius}" fill="url(#g)"/>
  <g transform="translate(256 256) scale(${scale}) translate(-256 -256)">${MARK}
  </g>
</svg>`);
const png = (src, size) => sharp(src).resize(size, size).png().toBuffer();

const rounded = svg(116, 1);
writeFileSync("public/icons/logo.svg", rounded);
writeFileSync("public/icons/icon-192.png", await png(rounded, 192));
writeFileSync("public/icons/icon-512.png", await png(rounded, 512));
writeFileSync("public/icons/maskable-512.png", await png(svg(0, 0.8), 512)); // inside Android's safe zone
writeFileSync("src/app/apple-icon.png", await png(svg(0, 0.94), 180)); // iOS rounds the corners itself

// favicon.ico holding one 48px PNG
const fav = await png(rounded, 48);
const head = Buffer.alloc(22);
head.writeUInt16LE(1, 2); head.writeUInt16LE(1, 4);
head[6] = 48; head[7] = 48;
head.writeUInt16LE(1, 10); head.writeUInt16LE(32, 12);
head.writeUInt32LE(fav.length, 14); head.writeUInt32LE(22, 18);
writeFileSync("src/app/favicon.ico", Buffer.concat([head, fav]));
