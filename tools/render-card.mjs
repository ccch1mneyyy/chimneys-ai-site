// Photographs both sides of the card (/card/?still=1[&side=back]) for public/card.png and
// public/card-back.png, at 2000×1200.
// Needs the dev server:  node tools/render-card.mjs [--out public/card.png]
import puppeteer from 'puppeteer-core';
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';

const args = process.argv.slice(2);
const out = args.includes('--out') ? args[args.indexOf('--out') + 1] : 'public/card.png';
const port = 9300 + Math.floor(Math.random() * 500);
const profile = `D:/code/chimneys-ai/.shots/edge-profile-${port}`;
spawn(
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--no-first-run', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--hide-scrollbars', 'about:blank'],
  { detached: true, stdio: 'ignore' },
).unref();
let browser;
for (let i = 0; i < 60 && !browser; i++) {
  await new Promise((r) => setTimeout(r, 250));
  browser = await puppeteer.connect({ browserURL: `http://127.0.0.1:${port}`, defaultViewport: null }).catch(() => null);
}
if (!browser) throw new Error('Edge did not open its debugging port');
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.setViewport({ width: 1000, height: 600, deviceScaleFactor: 2 });
for (const [side, file] of [['front', out], ['back', out.replace(/\.png$/, '-back.png')]]) {
  await page.goto(`http://127.0.0.1:5199/card/?still=1&side=${side}`, { waitUntil: 'load' });
  await page.waitForFunction('window.__ready === true', { timeout: 60000 });
  await new Promise((r) => setTimeout(r, 800));
  // the first capture after a resize can come out as a tiled mosaic; take one and throw it away
  await page.screenshot({ type: 'png' });
  await new Promise((r) => setTimeout(r, 500));
  await page.screenshot({ path: file, type: 'png', clip: { x: 0, y: 0, width: 1000, height: 600 } });
  console.log(file);
}
await browser.close();
await new Promise((r) => setTimeout(r, 400));
try {
  rmSync(profile, { recursive: true, force: true });
} catch {}
