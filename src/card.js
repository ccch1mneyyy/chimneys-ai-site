// The card at /card/. It has two sides and turns over when it is clicked. On the front the
// portrait is painted in oils when the page opens (impression.js) and stays a painting; a click
// on the painting itself, or "重画一遍", paints it again with other strokes. The card leans a
// little toward the pointer. ?still=1 gives one side flat with nothing moving (&side=back for the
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

const canvas = document.getElementById('card-paint');
const card = document.getElementById('card');
let painter = null;
let busy = false;
let seed = 7;

async function paint(first) {
  if (busy) return;
  busy = true;
  try {
    painter ??= await createPainter(canvas, '/photo/dusk-480.webp', { width: still ? 1400 : 1100 });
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
const again = () => {
  if (card.classList.contains('is-back')) turn();
  seed = 1 + Math.floor(Math.random() * 1e6);
  paint(false);
};
const turnButton = document.getElementById('turn');
function turn() {
  const back = card.classList.toggle('is-back');
  card.classList.remove('is-held');
  if (turnButton) turnButton.textContent = back ? '翻回正面' : '翻到背面';
}
card.addEventListener('click', (e) => {
  if (e.target.closest('a')) return; // a link is a link
  if (e.target === canvas) return again();
  turn();
});
turnButton?.addEventListener('click', turn);
document.getElementById('again')?.addEventListener('click', again);

if (!still && !reduced && matchMedia('(hover: hover) and (pointer: fine)').matches) {
  const tilt = document.getElementById('tilt');
  tilt.addEventListener('pointermove', (e) => {
    const r = tilt.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    // (held only once the turn is over, or the turn itself would be cut short)
    if (!card.getAnimations().some((a) => a.transitionProperty === 'transform' && a.playState === 'running' && !card.classList.contains('is-held'))) card.classList.add('is-held');
    card.style.setProperty('--rx', `${((0.5 - y) * 5).toFixed(2)}deg`);
    card.style.setProperty('--ry', `${((x - 0.5) * 6).toFixed(2)}deg`);
    card.style.setProperty('--mx', `${((card.classList.contains('is-back') ? 1 - x : x) * 100).toFixed(1)}%`);
    card.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
    card.style.setProperty('--sheen', '1');
  });
  tilt.addEventListener('pointerleave', () => {
    card.classList.remove('is-held');
    for (const p of ['--rx', '--ry']) card.style.setProperty(p, '0deg');
    card.style.setProperty('--sheen', '0');
  });
}

await document.fonts.ready;
// the first painting waits for the card to have arrived
if (!still && !reduced) await new Promise((r) => setTimeout(r, 650));
if (!root.classList.contains('side-back')) await paint(true);
window.__ready = true;
