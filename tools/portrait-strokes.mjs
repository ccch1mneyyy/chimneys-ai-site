// Works out the brush strokes that the GitHub profile page paints its portrait with, the same way
// src/impression.js paints the first screen here: a soft wash first, then marks that get smaller
// pass by pass, each taking its colour from the photograph, running along edges where there are
// any and lying flat elsewhere; last, small touches only where the picture has detail. The
// profile page is an SVG shown as an image and cannot run a script, so the strokes are worked
// out once, here, and written down for its renderer to draw.
//
//   node tools/portrait-strokes.mjs <photo.jpg> <out.json>
//
// Output: { w: 1000, h, ground: 'rgb', passes: [{ width, soft, strokes: [[x, y, dx, dy, 'rgb'], …] }, …] } in the
// order painted. Colours are three hex digits; `soft` is how much a pass is meant to be blurred, in
// the same units: most for the wash, less for each pass after, none once the strokes are small.
import puppeteer from 'puppeteer-core';
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, rmSync } from 'node:fs';

const [photo, out] = process.argv.slice(2);
const uri = `data:image/jpeg;base64,${readFileSync(photo).toString('base64')}`;
const port = 9300 + Math.floor(Math.random() * 500);
const profile = `D:/code/chimneys-ai/.shots/edge-profile-${port}`;
spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--no-first-run', 'about:blank'],
  { detached: true, stdio: 'ignore' }).unref();
let browser;
for (let i = 0; i < 60 && !browser; i++) {
  await new Promise((r) => setTimeout(r, 250));
  browser = await puppeteer.connect({ browserURL: `http://127.0.0.1:${port}`, defaultViewport: null }).catch(() => null);
}
if (!browser) throw new Error('Edge did not open its debugging port');
const page = await browser.newPage();
const data = await page.evaluate(async (uri) => {
  const mulberry = (seed) => () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const img = new Image(); img.src = uri; await img.decode();
  const sw = 400, sh = Math.round((img.height / img.width) * sw);
  const c = document.createElement('canvas'); c.width = sw; c.height = sh;
  const x2d = c.getContext('2d', { willReadFrequently: true });
  x2d.imageSmoothingQuality = 'high';
  x2d.drawImage(img, 0, 0, sw, sh);
  const px = x2d.getImageData(0, 0, sw, sh).data;
  const lum = new Float32Array(sw * sh);
  for (let i = 0; i < sw * sh; i++) lum[i] = px[i * 4] * 0.3 + px[i * 4 + 1] * 0.59 + px[i * 4 + 2] * 0.11;
  const at = (x, y) => lum[Math.min(sh - 1, Math.max(0, y)) * sw + Math.min(sw - 1, Math.max(0, x))];
  const W = 1000, H = Math.round((sh / sw) * W);
  const rnd = mulberry(20261206);
  const hex = (v) => Math.max(0, Math.min(15, Math.round(v / 17))).toString(16);
  // `reach` is how far apart (in sample pixels) the two points are that the edge is measured between:
  // broad strokes follow the big shapes, small ones the fine ones
  const stroke = (x, y, length, wander, reach) => {
    const sx = Math.floor((x / W) * sw), sy = Math.floor((y / H) * sh), o = (sy * sw + sx) * 4;
    const gx = at(sx + reach, sy) - at(sx - reach, sy), gy = at(sx, sy + reach) - at(sx, sy - reach);
    const edge = Math.hypot(gx, gy);
    const a = (edge > 9 ? Math.atan2(gy, gx) + Math.PI / 2 : 0) + (rnd() - 0.5) * (edge > 9 ? 0.4 : 0.3);
    const len = length * (0.65 + rnd() * 0.7), k = 1 + (rnd() - 0.5) * wander, warm = (rnd() - 0.5) * wander * 120;
    const dx = Math.cos(a) * len, dy = Math.sin(a) * len;
    return { edge, s: [Math.round(x - dx / 2), Math.round(y - dy / 2), Math.round(dx), Math.round(dy), hex(px[o] * k + warm) + hex(px[o + 1] * k) + hex(px[o + 2] * k - warm)] };
  };
  const shuffle = (list) => { for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } return list; };
  // [columns, rows, length, width, how far the colour wanders, reach, how soft]: one stroke to a cell,
  // shaken about inside it, so every pass covers the whole canvas
  const GRID = [[9, 5, 210, 100, 0.12, 6, 8], [15, 8, 100, 40, 0.14, 4, 4.5], [19, 9, 66, 23, 0.13, 3, 2], [26, 11, 42, 12.5, 0.12, 3, 0], [36, 15, 23, 6.5, 0.1, 2, 0], [52, 22, 12.5, 3.7, 0.07, 1, 0]];
  const passes = GRID.map(([cols, rows, length, width, wander, reach, soft]) => {
    const list = [];
    for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
      list.push(stroke(((q + 0.12 + rnd() * 0.76) / cols) * W, ((r + 0.12 + rnd() * 0.76) / rows) * H, length, wander, reach).s);
    }
    return { width, soft, strokes: shuffle(list) };
  });
  // the last touches go only where the picture has an edge to find: the figure, the pavilion, the far shore
  const fine = [];
  for (let r = 0; r < 34; r++) for (let q = 0; q < 80; q++) fine.push(stroke(((q + rnd()) / 80) * W, ((r + rnd()) / 34) * H, 9, 0.05, 1));
  fine.sort((a, b) => b.edge - a.edge);
  passes.push({ width: 2.5, soft: 0, strokes: shuffle(fine.slice(0, 520).map((f) => f.s)) });
  // the tone the canvas is given before anything is painted: the photograph's average colour
  let sum = [0, 0, 0];
  for (let i = 0; i < sw * sh; i++) for (let ch = 0; ch < 3; ch++) sum[ch] += px[i * 4 + ch];
  const ground = sum.map((v) => hex(v / (sw * sh))).join('');
  return { w: W, h: H, ground, passes };
}, uri);
writeFileSync(out, JSON.stringify(data));
console.log(out, data.passes.map((p) => p.strokes.length).join(' + '), 'strokes');
await browser.close();
await new Promise((r) => setTimeout(r, 400));
try { rmSync(profile, { recursive: true, force: true }); } catch {}
