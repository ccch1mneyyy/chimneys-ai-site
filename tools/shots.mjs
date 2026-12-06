// Headless Edge screenshots for visual review.
//   node tools/shots.mjs <url> <outPrefix> [--w 1440] [--h 900] [--dpr 1] [--wait 500]
//        [--scroll 0,0.25,0.5]   fractions of the scrollable height
//        [--times 300,1200]      capture at these ms after load instead (intro review)
//        [--skip-intro]          adds ?intro=0
//        [--full]                one full-page capture
import puppeteer from 'puppeteer-core';
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';

const args = process.argv.slice(2);
const flag = (name, def) => {
  const i = args.indexOf(`--${name}`);
  return i === -1 ? def : args[i + 1];
};
const has = (name) => args.includes(`--${name}`);
let url = args[0];
const prefix = args[1] ?? 'shot';
const w = Number(flag('w', 1440));
const h = Number(flag('h', 900));
const dpr = Number(flag('dpr', 1));
const wait = Number(flag('wait', 600));
if (has('skip-intro')) url += (url.includes('?') ? '&' : '?') + 'intro=0';

// Edge's launcher process exits straight away on this machine, which puppeteer.launch
// reads as a failed start. Start it ourselves and attach over the debugging port.
const port = 9300 + Math.floor(Math.random() * 500);
spawn(
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=D:/code/chimneys-ai/.shots/edge-profile-${port}`,
    '--no-first-run',
    '--enable-unsafe-swiftshader',
    '--use-angle=swiftshader',
    '--ignore-gpu-blocklist',
    '--hide-scrollbars',
    '--autoplay-policy=no-user-gesture-required',
    'about:blank',
  ],
  { detached: true, stdio: 'ignore' },
).unref();
let browser;
for (let i = 0; i < 60 && !browser; i++) {
  await new Promise((r) => setTimeout(r, 250));
  browser = await puppeteer.connect({ browserURL: `http://127.0.0.1:${port}`, defaultViewport: null }).catch(() => null);
}
if (!browser) throw new Error('Edge did not open its debugging port');
const page = await browser.newPage();
await page.setViewport({ width: w, height: h, deviceScaleFactor: dpr });
page.on('console', (m) => {
  if (m.type() === 'error' || m.type() === 'warn') console.log(`[${m.type()}]`, m.text());
});
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
if (has('reduced')) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

if (flag('times')) {
  const times = flag('times').split(',').map(Number);
  await page.goto(url, { waitUntil: 'load' });
  const t0 = Date.now();
  for (const t of times) {
    const left = t - (Date.now() - t0);
    if (left > 0) await sleep(left);
    await page.screenshot({ path: `${prefix}-t${t}.png` });
    console.log(`${prefix}-t${t}.png @${Date.now() - t0}ms`);
  }
} else {
  await page.goto(url, { waitUntil: 'load' });
  await sleep(Number(flag('settle', 1500)));
  if (has('full')) {
    await page.screenshot({ path: `${prefix}-full.png`, fullPage: true });
    console.log(`${prefix}-full.png`);
  } else {
    const fr = (flag('scroll', '0') + '').split(',').map(Number);
    for (const f of fr) {
      await page.evaluate((f) => {
        const max = document.documentElement.scrollHeight - innerHeight;
        const y = f <= 1 ? max * f : f;
        if (window.__lenis) window.__lenis.scrollTo(y, { immediate: true, force: true });
        else window.scrollTo(0, y);
      }, f);
      if (flag('hover')) {
        await page.hover(flag('hover'));
        await sleep(900);
      }
      if (flag('click')) {
        await page.click(flag('click'));
        await sleep(900);
      }
      await sleep(wait);
      const name = `${prefix}-s${String(f).replace('.', '_')}.png`;
      await page.screenshot({ path: name });
      console.log(name);
    }
  }
}
if (flag('eval')) console.log('eval:', JSON.stringify(await page.evaluate(flag('eval'))));
await browser.close();
await sleep(400);
try {
  rmSync(`D:/code/chimneys-ai/.shots/edge-profile-${port}`, { recursive: true, force: true });
} catch {}
