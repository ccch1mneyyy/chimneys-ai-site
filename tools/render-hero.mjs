// Renders the two product pictures for the first screen straight from the page itself:
// the phone and the terminal as they look at the end of their scenes, on a transparent
// background, shadows included. Needs the dev server running.
//   node tools/render-hero.mjs [http://127.0.0.1:5199/]
import puppeteer from 'puppeteer-core';
import { spawn } from 'node:child_process';
import { rmSync, writeFileSync } from 'node:fs';

const base = process.argv[2] ?? 'http://127.0.0.1:5199/';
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
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const cropper = await browser.newPage();
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 2 });
await page.goto(base + '?intro=0', { waitUntil: 'load' });
await sleep(2500);

async function shoot({ section, target, at, pad, out }) {
  await page.evaluate(
    ({ section, at }) => {
      const stage = document.querySelector(`${section} .work__stage`);
      const spacer = stage.parentElement;
      const y = spacer.getBoundingClientRect().top + scrollY + at * 2.8 * innerHeight;
      if (window.__lenis) window.__lenis.scrollTo(y, { immediate: true, force: true });
      else scrollTo(0, y);
    },
    { section, at },
  );
  await sleep(3200);
  const style = await page.addStyleTag({
    content: `html,body{background:transparent!important}
      .grain,.nav,.cursor,.work__head,.beats,.work__progress,.phone-glow{visibility:hidden!important}
      .phone-wrap{animation:none!important;translate:none!important}.phone-wrap::after{display:none!important}`,
  });
  await sleep(400);
  const r = await page.evaluate((sel) => {
    const b = document.querySelector(sel).getBoundingClientRect();
    return { x: b.x, y: b.y, w: b.width, h: b.height };
  }, target);
  const clip = { x: Math.max(0, r.x - pad[3]), y: Math.max(0, r.y - pad[0]), width: r.w + pad[1] + pad[3], height: r.h + pad[0] + pad[2] };
  clip.width = Math.min(clip.width, 1440 - clip.x);
  clip.height = Math.min(clip.height, 900 - clip.y);
  // Clipped captures go wrong around pinned (fixed) stages, so take the whole viewport and
  // cut the piece out on a canvas in a second tab.
  const full = await page.screenshot({ type: 'png', omitBackground: true, encoding: 'base64' });
  const data = await cropper.evaluate(
    async (src, c, k) => {
      const img = new Image();
      img.src = 'data:image/png;base64,' + src;
      await img.decode();
      const cv = document.createElement('canvas');
      cv.width = Math.round(c.width * k);
      cv.height = Math.round(c.height * k);
      cv.getContext('2d').drawImage(img, -Math.round(c.x * k), -Math.round(c.y * k));
      return cv.toDataURL('image/webp', 0.92).split(',')[1];
    },
    full,
    clip,
    2,
  );
  writeFileSync(out, Buffer.from(data, 'base64'));
  console.log(out, Math.round(clip.width * 2), '×', Math.round(clip.height * 2));
  await style.evaluate((el) => el.remove());
}

await shoot({ section: '#go', target: '#phone', at: 0.9, pad: [24, 70, 110, 70], out: 'public/hero-phone.webp' });
await shoot({ section: '#tui', target: '#term', at: 0.93, pad: [30, 60, 110, 60], out: 'public/hero-terminal.webp' });

await browser.close();
await sleep(400);
try {
  rmSync(profile, { recursive: true, force: true });
} catch {}
