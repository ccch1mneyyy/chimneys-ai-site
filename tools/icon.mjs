// Site icon: the first letter of the signature, white on ink.
//   node tools/icon.mjs            writes public/favicon.svg
//   node tools/icon.mjs --probe    prints where the gaps between letters fall
import { writeFileSync } from 'node:fs';
import { signature } from '../src/signature.js';

const boxes = signature.frames.map(([, d]) => {
  const n = d.match(/-?\d+(\.\d+)?/g).map(Number);
  const xs = n.filter((_, i) => i % 2 === 0);
  const ys = n.filter((_, i) => i % 2 === 1);
  return { d, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
});

if (process.argv.includes('--probe')) {
  // sweep left to right and report stretches of x that no piece of ink covers
  const cover = new Uint8Array(Math.ceil(signature.w) + 1);
  for (const b of boxes) for (let x = Math.floor(b.x0); x <= Math.ceil(b.x1); x++) cover[x] = 1;
  let start = -1;
  for (let x = 0; x < cover.length; x++) {
    if (!cover[x] && start < 0) start = x;
    if (cover[x] && start >= 0) {
      console.log(`gap ${start}–${x - 1}`);
      start = -1;
    }
  }
  console.log('pieces', boxes.length, 'first 14 x-ranges:', boxes.slice(0, 14).map((b) => `${Math.round(b.x0)}-${Math.round(b.x1)}`).join(' '));
  process.exit(0);
}

// the signature is one joined stroke, so the letter is taken by order of writing:
// the first COUNT pieces of ink are the c
const COUNT = Number(process.env.C_COUNT ?? 11);
const OUT = process.env.C_OUT ?? 'public/favicon.svg';
const c = boxes.slice(0, COUNT);
const x0 = Math.min(...c.map((b) => b.x0));
const x1 = Math.max(...c.map((b) => b.x1));
const y0 = Math.min(...c.map((b) => b.y0));
const y1 = Math.max(...c.map((b) => b.y1));
const side = Math.max(x1 - x0, y1 - y0) / 0.6; // the letter takes a little over half the tile
const ox = (x0 + x1) / 2 - side / 2;
const oy = (y0 + y1) / 2 - side / 2;
const r = (side * 0.225).toFixed(1);
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${ox.toFixed(1)} ${oy.toFixed(1)} ${side.toFixed(1)} ${side.toFixed(1)}"><rect x="${ox.toFixed(1)}" y="${oy.toFixed(1)}" width="${side.toFixed(1)}" height="${side.toFixed(1)}" rx="${r}" fill="#171614"/><g fill="#f3f1ec" stroke="#f3f1ec" stroke-width="${(side * 0.03).toFixed(1)}" stroke-linejoin="round">${c.map((b) => `<path d="${b.d}"/>`).join('')}</g></svg>\n`;
writeFileSync(OUT, svg);
console.log(`favicon.svg: ${c.length} pieces, letter ${Math.round(x1 - x0)}×${Math.round(y1 - y0)}`);
