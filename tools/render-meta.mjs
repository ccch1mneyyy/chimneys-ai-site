// Link-preview picture and icon bitmaps. Needs the dev server.
//   node tools/icon.mjs && node tools/render-meta.mjs
// writes public/og.jpg, public/apple-touch-icon.png, public/icon-512.png, public/favicon-32.png
import puppeteer from 'puppeteer-core';
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';

const base = 'http://127.0.0.1:5199';
const port = 9300 + Math.floor(Math.random() * 500);
const profile = `D:/code/chimneys-ai/.shots/edge-profile-${port}`;
spawn(
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--no-first-run', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--hide-scrollbars', '--force-device-scale-factor=1', 'about:blank'],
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
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

await page.setViewport({ width: 1200, height: 630, deviceScaleFactor: 1 });
await page.goto(`${base}/tools/og.html`, { waitUntil: 'load' });
await page.waitForFunction('window.__ready === true', { timeout: 30000 });
await sleep(1200);
await page.screenshot({ type: 'jpeg', quality: 20 }); // warm-up, discarded
await sleep(400);
await page.screenshot({ path: 'public/og.jpg', type: 'jpeg', quality: 88 });
console.log('public/og.jpg');

for (const [size, file] of [[512, 'icon-512.png'], [180, 'apple-touch-icon.png'], [32, 'favicon-32.png']]) {
  await page.setViewport({ width: size, height: size, deviceScaleFactor: 1 });
  // the touch icon is shown on a home screen that rounds the corners itself, so it bleeds to the edge
  const bleed = size === 180;
  await page.setContent(`<body style="margin:0;background:${bleed ? '#171614' : 'transparent'}"><img src="${base}/favicon.svg?${Date.now()}" style="display:block;width:${size}px;height:${size}px">`, { waitUntil: 'load' });
  await sleep(500);
  await page.screenshot({ type: 'png' }); // warm-up after the resize
  await sleep(300);
  await page.screenshot({ path: `public/${file}`, type: 'png', omitBackground: !bleed });
  console.log(`public/${file}`);
}
await browser.close();
await sleep(400);
try {
  rmSync(profile, { recursive: true, force: true });
} catch {}
