// The card at /card/. It has two sides and turns over when it is clicked. On the front the
// portrait is painted in oils when the page opens (impression.js) and stays a painting; a click
// on the painting itself, or "重画一遍", paints it again with other strokes. The card leans
// toward the pointer, and can be taken hold of and turned over by hand. ?still=1 gives one side flat with nothing moving (&side=back for the
// other), which is what tools/render-card.mjs photographs for public/card.png and card-back.png.
import { createPainter } from './impression.js';
import { signature } from './signature.js';
import { qr } from './qr.js';

const q = new URLSearchParams(location.search);
const still = q.has('still');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const root = document.documentElement;
if (still) root.classList.add('is-still');
if (q.get('side') === 'back') root.classList.add('side-back');

const NS = 'http://www.w3.org/2000/svg';
const pieces = (svg, frames) => {
  for (const [, d] of frames) {
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', d);
    svg.append(p);
  }
};
// the signature, where a letter is signed
for (const svg of document.querySelectorAll('[data-sig]')) {
  svg.setAttribute('viewBox', `0 0 ${signature.w} ${signature.h}`);
  pieces(svg, signature.frames);
}
// its first letter alone, as the mark on the back (the same c as the site's icon)
for (const svg of document.querySelectorAll('[data-mark]')) {
  pieces(svg, signature.frames.slice(0, 11));
  const b = svg.getBBox();
  svg.setAttribute('viewBox', `${b.x} ${b.y} ${b.width} ${b.height}`);
  // the foil runs across the whole letter, not across each piece of it
  const foil = svg.querySelector('linearGradient');
  if (foil) {
    foil.setAttribute('gradientUnits', 'userSpaceOnUse');
    for (const [k, v] of [['x1', b.x], ['y1', b.y], ['x2', b.x + b.width], ['y2', b.y + b.height * 0.6]]) foil.setAttribute(k, v);
  }
}
// the code: each dark module a square with its corners just eased; the three finders drawn as rings
{
  const svg = document.getElementById('qr');
  const n = qr.size;
  svg.setAttribute('viewBox', `0 0 ${n} ${n}`);
  const finder = (x, y) => x < 7 && y < 7 ? [0, 0] : x >= n - 7 && y < 7 ? [n - 7, 0] : x < 7 && y >= n - 7 ? [0, n - 7] : null;
  let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.rows[y][x] === '1' && !finder(x, y)) d += `M${x + 0.06} ${y + 0.06}h.88v.88h-.88z`;
  const dots = document.createElementNS(NS, 'path');
  dots.setAttribute('d', d);
  svg.append(dots);
  for (const [x, y] of [[0, 0], [n - 7, 0], [0, n - 7]]) {
    const ring = document.createElementNS(NS, 'path');
    ring.setAttribute('fill-rule', 'evenodd');
    ring.setAttribute('d', `M${x + 1.2} ${y}h4.6a1.2 1.2 0 0 1 1.2 1.2v4.6a1.2 1.2 0 0 1-1.2 1.2h-4.6a1.2 1.2 0 0 1-1.2-1.2v-4.6a1.2 1.2 0 0 1 1.2-1.2zM${x + 1.5} ${y + 1}a.5.5 0 0 0-.5.5v4a.5.5 0 0 0 .5.5h4a.5.5 0 0 0 .5-.5v-4a.5.5 0 0 0-.5-.5z`);
    const eye = document.createElementNS(NS, 'rect');
    for (const [k, v] of [['x', x + 2], ['y', y + 2], ['width', 3], ['height', 3], ['rx', 0.7]]) eye.setAttribute(k, v);
    svg.append(ring, eye);
  }
}

// How many stars each has: the figure in the markup is what was true when the card was made; the
// page asks for today's (functions/api/stars.js) and, if it gets an answer, shows that instead.
if (!still) {
  fetch('/api/stars', { signal: AbortSignal.timeout(5000) })
    .then((r) => (r.ok && r.headers.get('content-type')?.includes('json') ? r.json() : null))
    .then((data) => {
      for (const el of document.querySelectorAll('[data-star]')) {
        const n = data?.[el.dataset.star];
        if (Number.isInteger(n)) el.textContent = n >= 1000 ? (n / 1000).toFixed(1) + 'k' : String(n);
      }
    })
    .catch(() => {});
}

const canvas = document.getElementById('card-paint');
const card = document.getElementById('card');
let painter = null;
let busy = false;
let seed = 7;

async function paint(first) {
  if (busy) return;
  busy = true;
  try {
    painter ??= await createPainter(canvas, '/photo/dusk-480.webp', { width: still ? 1400 : 1000 });
    if (still || reduced) await painter.finish({ seed });
    else await painter.play({ seconds: first ? 5.8 : 4.6, seed });
  } catch (err) {
    // no painting: show the photograph in its place
    console.warn('painting', err);
    const img = new Image();
    img.src = '/photo/dusk-1280.webp';
    img.alt = canvas.getAttribute('aria-label');
    img.style.cssText = 'display:block;width:100%;aspect-ratio:2400/1021;object-fit:cover';
    canvas.replaceWith(img);
  }
  busy = false;
}
const turnButton = document.getElementById('turn');
const tilt = document.getElementById('tilt');
// a hundredth of the card's width, which the card's thickness and its shadow are measured in
new ResizeObserver(() => tilt.style.setProperty('--u', `${tilt.clientWidth / 100}px`)).observe(tilt);

// ── the card in the hand ──
// The card has weight. Where it is (how far it leans, how far round it has turned, how far off
// the table it is) follows where it is wanted on springs, so it lags a little, overshoots a
// little and settles. The pointer over it makes it lean; taking hold of it and dragging turns it
// over under the hand, and letting go lets it fall to whichever side is nearer, or the side it
// was thrown toward; a click turns it over. Everything else is read off the angle each frame:
// the shadow on the table thins as the card comes edge on and slides away from the side that
// rises, both sides darken as they turn from the light, and a band of light crosses the sheet.
const now = { rx: 0, ry: 0, turn: 0, lift: 0 };
const want = { rx: 0, ry: 0, turn: 0, lift: 0 };
const speed = { rx: 0, ry: 0, turn: 0, lift: 0 };
const SPRING = { rx: [170, 20], ry: [170, 20], turn: [95, 13.5], lift: [140, 22] }; // stiffness, damping
let held = false; // the pointer has hold of the card and is turning it
let running = false;
let last = 0;
// on a phone held upright the card lies a quarter turned (card.css), and so do its axes
const quarter = matchMedia('(max-width: 640px) and (orientation: portrait)');
const local = (dx, dy) => (quarter.matches ? [dy, -dx] : [dx, dy]);

const showing = () => (((Math.round(want.turn / 180) % 2) + 2) % 2 === 1 ? 'back' : 'front');
const label = () => {
  const back = showing() === 'back';
  card.classList.toggle('is-back', back);
  if (turnButton) turnButton.textContent = back ? '翻回正面' : '翻到背面';
};

function draw() {
  const yaw = now.turn + now.ry;
  const facing = Math.abs(Math.cos((yaw * Math.PI) / 180)); // 1 flat to the eye, 0 edge on
  const edge = 1 - facing;
  const c = card.style;
  c.setProperty('--rx', `${now.rx.toFixed(2)}deg`);
  c.setProperty('--ry', `${yaw.toFixed(2)}deg`);
  c.setProperty('--scale', (1 + now.lift * 0.012 + edge * 0.05).toFixed(4));
  c.setProperty('--rise', `${(-(edge * 2 + now.lift * 0.35)).toFixed(2)}%`);
  c.setProperty('--dim', (Math.max(0, now.ry) * 0.004 + Math.max(0, -now.rx) * 0.004 + edge * 0.34).toFixed(3));
  c.setProperty('--gx', `${(22 + now.ry * 4.5 - now.rx * 2 + edge * 95).toFixed(1)}%`);
  c.setProperty('--glare', Math.min(0.6, 0.1 + now.lift * 0.16 + edge * 0.5).toFixed(3));
  const t = tilt.style;
  t.setProperty('--sx', (-now.ry * 0.2).toFixed(2));
  t.setProperty('--sy', (now.rx * 0.18).toFixed(2));
  t.setProperty('--sw', Math.max(0.04, facing).toFixed(3));
  t.setProperty('--so', (0.5 + 0.5 * facing).toFixed(3));
  t.setProperty('--spread', (1 + now.lift * 0.03 + edge * 0.06).toFixed(3));
  t.setProperty('--blur', (2.6 + now.lift * 0.9 + edge * 1.5).toFixed(2));
}
function step(time) {
  const dt = Math.min(0.032, (time - last) / 1000 || 0.016);
  last = time;
  let moving = held;
  for (const k of Object.keys(now)) {
    if (k === 'turn' && held) continue; // under the hand it goes where the hand goes
    const [stiff, damp] = SPRING[k];
    speed[k] += (stiff * (want[k] - now[k]) - damp * speed[k]) * dt;
    now[k] += speed[k] * dt;
    if (Math.abs(want[k] - now[k]) > 0.01 || Math.abs(speed[k]) > 0.02) moving = true;
    else (now[k] = want[k]), (speed[k] = 0);
  }
  draw();
  if (moving) requestAnimationFrame(step);
  else running = false;
}
const wake = () => {
  if (reduced || still) {
    Object.assign(now, want);
    return draw();
  }
  if (running) return;
  running = true;
  last = performance.now();
  requestAnimationFrame(step);
};
function turn() {
  want.turn = Math.round(want.turn / 180) * 180 + 180;
  label();
  wake();
}
const again = () => {
  if (showing() === 'back') turn();
  seed = 1 + Math.floor(Math.random() * 1e6);
  paint(false);
};
turnButton?.addEventListener('click', turn);
document.getElementById('again')?.addEventListener('click', again);

if (!still) {
  let from = null; // where the pointer went down, and the turn the card had then
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const lean = (e) => {
    const r = tilt.getBoundingClientRect();
    const [px, py] = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
    const [x, y] = quarter.matches ? [py, 1 - px] : [px, py];
    want.rx = (0.5 - y) * 9;
    want.ry = (x - 0.5) * 11;
    want.lift = 1;
    card.style.setProperty('--mx', `${((showing() === 'back' ? 1 - x : x) * 100).toFixed(1)}%`);
    card.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
    card.style.setProperty('--sheen', '1');
  };
  if (fine && !reduced) {
    tilt.addEventListener('pointermove', (e) => {
      if (!held) lean(e);
      wake();
    });
    tilt.addEventListener('pointerleave', () => {
      if (held) return;
      want.rx = want.ry = want.lift = 0;
      card.style.setProperty('--sheen', '0');
      wake();
    });
  }
  card.addEventListener('pointerdown', (e) => {
    if (e.button || e.target.closest('a')) return; // a link is a link
    from = { x: e.clientX, y: e.clientY, turn: now.turn, moved: false, target: e.target, at: e.timeStamp, last: now.turn, rate: 0 };
    card.setPointerCapture(e.pointerId);
  });
  card.addEventListener('pointermove', (e) => {
    if (!from) return;
    const [dx, dy] = local(e.clientX - from.x, e.clientY - from.y);
    if (!from.moved && Math.hypot(dx, dy) < 6) return;
    if (reduced) return;
    from.moved = held = true;
    card.classList.add('is-grabbed');
    // the card turns under the hand: its full width dragged is about half a turn
    const turnNow = from.turn + (dx / tilt.clientWidth) * 200;
    const dt = Math.max(1, e.timeStamp - from.at) / 1000;
    from.rate = from.rate * 0.6 + ((turnNow - from.last) / dt) * 0.4; // degrees a second, smoothed
    from.last = turnNow;
    from.at = e.timeStamp;
    now.turn = turnNow;
    speed.turn = 0;
    want.rx = Math.max(-12, Math.min(12, -dy * 0.05));
    want.ry = 0;
    want.lift = 1.7;
    wake();
  });
  const drop = (e) => {
    if (!from) return;
    const f = from;
    from = null;
    card.classList.remove('is-grabbed');
    if (!f.moved) {
      // not a drag: a click on the painting paints it again, a click anywhere else turns the card over
      if (e.type === 'pointerup') f.target === canvas && showing() === 'front' ? again() : turn();
      return;
    }
    held = false;
    // let go, it falls to the nearer side, or carries on the way it was thrown
    const rate = Math.abs(e.timeStamp - f.at) < 80 ? Math.max(-900, Math.min(900, f.rate)) : 0;
    want.turn = Math.round((now.turn + rate * 0.22) / 180) * 180;
    speed.turn = rate;
    want.rx = want.ry = 0;
    want.lift = fine ? 1 : 0;
    label();
    wake();
  };
  card.addEventListener('pointerup', drop);
  card.addEventListener('pointercancel', drop);
}
draw();

await document.fonts.ready;
// the first painting waits for the card to have arrived
if (!still && !reduced) await new Promise((r) => setTimeout(r, 650));
if (!root.classList.contains('side-back')) await paint(true);
window.__ready = true;
