// Photographs the DSH-TUI scenes in tools/tui-render.html at 2400×1600, on a transparent ground.
// Needs the dev server:  node tools/render-tui.mjs [--only name,name] [--bg light|dark] [--lang en] [--round] [--out dir] [--png]
import puppeteer from 'puppeteer-core';
import { spawn } from 'node:child_process';
import { rmSync, mkdirSync } from 'node:fs';

const args = process.argv.slice(2);
const flag = (n, d) => (args.includes(`--${n}`) ? args[args.indexOf(`--${n}`) + 1] : d);
const base = 'http://127.0.0.1:5199';
const all = ['workspace', 'kernels', 'launch', 'sakura', 'light'];
const names = flag('only') ? flag('only').split(',') : all;
const bg = flag('bg', '');
const out = flag('out', 'public/shots');
const png = args.includes('--png');
mkdirSync(out, { recursive: true });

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
await page.setViewport({ width: 2400, height: 1600, deviceScaleFactor: 1 });
const lang = flag('lang', '');
const round = args.includes('--round'); // rounded backdrop, for pictures that sit on someone else's page
const url = (n) => `${base}/tools/tui-render.html?scene=${n}${bg ? `&bg=${bg}` : ''}${lang ? `&lang=${lang}` : ''}${round ? '&round=1' : ''}`;
// the first capture after a resize can come out as a tiled mosaic; take one and throw it away
await page.goto(url(names[0]), { waitUntil: 'load' });
await page.waitForFunction('window.__ready === true', { timeout: 30000 });
await new Promise((r) => setTimeout(r, 1500));
await page.screenshot({ type: 'webp', quality: 10, captureBeyondViewport: false });
await new Promise((r) => setTimeout(r, 500));
for (const n of names) {
  await page.goto(url(n), { waitUntil: 'load' });
  await page.waitForFunction('window.__ready === true', { timeout: 30000 });
  await new Promise((r) => setTimeout(r, 1000));
  const file = `${out}/tui-${n}${lang ? `-${lang}` : ''}${bg ? `-${bg}` : ''}.${png ? 'png' : 'webp'}`;
  await page.screenshot({ path: file, type: png ? 'png' : 'webp', ...(png ? {} : { quality: 92 }), omitBackground: !bg || round, captureBeyondViewport: false });
  console.log(file);
}
await browser.close();
await new Promise((r) => setTimeout(r, 400));
try {
  rmSync(profile, { recursive: true, force: true });
} catch {}
