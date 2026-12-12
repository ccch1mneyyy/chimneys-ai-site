import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { buildSignature, drawTimeline, playIntro } from './intro.js';
import { phoneScene, terminalScene } from './scenes.js';
import { lily, rose, blossom, ridge, whale } from './flora.js';

gsap.registerPlugin(ScrollTrigger);

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const params = new URLSearchParams(location.search);
const skipIntro = reduced || params.get('intro') === '0';

/* ── smooth scroll ─────────────────────────────────────────── */
let lenis = null;
if (!reduced && fine) {
  lenis = new Lenis({ duration: 1.15, easing: (t) => 1 - Math.pow(1 - t, 4), wheelMultiplier: 0.9 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  window.__lenis = lenis;
}
const scrollTo = (target) => {
  if (lenis) lenis.scrollTo(target, { duration: 1.6 });
  else (typeof target === 'number' ? window.scrollTo({ top: target, behavior: 'smooth' }) : target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' }));
};
$$('a[href^="#"]').forEach((a) =>
  a.addEventListener('click', (e) => {
    const el = $(a.getAttribute('href'));
    if (!el) return;
    e.preventDefault();
    scrollTo(a.getAttribute('href') === '#top' ? 0 : el);
  }),
);

/* ── work scenes ───────────────────────────────────────────── */
// Created first: ScrollTrigger measures in creation order, and everything below a pinned
// stage needs that stage's extra scroll length already accounted for.
phoneScene({ reduced });
terminalScene({ reduced });

/* ── hero ──────────────────────────────────────────────────── */
// Headlines rise a word at a time. Han characters each count as a word; Latin words stay
// whole so their letter-spacing is untouched.
function splitWords(el) {
  const out = [];
  for (const span of $$('.line > span', el)) {
    const text = span.textContent;
    span.setAttribute('aria-label', text);
    span.textContent = '';
    for (const tok of text.match(/[A-Za-z0-9][A-Za-z0-9-]*|\s+|./g)) {
      if (/^\s+$/.test(tok)) {
        span.append(' ');
        continue;
      }
      const w = document.createElement('span');
      w.className = 'w';
      w.textContent = tok;
      w.setAttribute('aria-hidden', 'true');
      span.append(w);
      out.push(w);
    }
  }
  return out;
}

const hero = $('#hero');
const heroLines = reduced ? [] : splitWords($('.hero__title'));
const heroFades = $$('[data-fade]', hero);
const nav = $('#nav');

// The first photograph arrives as a painting in oils (impression.js): a toned canvas, broad
// sweeps, then smaller and smaller brushes that go where the picture still needs them, while a
// hairline under the frame keeps count. When the last stroke is down the
// painting is pulled out of focus, the photograph is brought up underneath it equally
// blurred, and then the photograph alone is brought into focus: a camera finding its subject.
// The painter is made, and its plan worked out, ahead of time: while the opening is still writing
// the signature there is time to spare, and the painting can then begin the moment it is wanted.
let heroPainter = null;
function prepareHero() {
  heroPainter ??= (async () => {
    const { createPainter } = await import('./impression.js');
    // as many pixels as the frame will show, within reason: enough for the brushwork to read, not more than a phone can carry
    const width = Math.round(Math.min(1280, Math.max(900, innerWidth * Math.min(devicePixelRatio || 1, 1.5))));
    const painter = await createPainter($('#hero-paint'), '/photo/dusk-480.webp', { width });
    await painter.prepare();
    return painter;
  })();
  return heroPainter;
}
async function paintHero() {
  const cv = $('#hero-paint');
  const img = $('.photo__inner img');
  const state = $('#photo-state');
  const pct = $('#photo-pct');
  const meter = $('.photo__meter');
  try {
    const painter = await prepareHero();
    state.textContent = '印象 · 落笔';
    pct.textContent = '0%';
    const fill = gsap.quickTo($('i', meter), 'scaleX', { duration: 0.4, ease: 'power2.out' });
    await painter.play({
      seconds: sessionStorage.getItem('painted') ? 3.4 : 5.6,
      onProgress(p) {
        fill(p);
        pct.textContent = `${Math.round(p * 100)}%`;
      },
    });
    sessionStorage.setItem('painted', '1');
    await img.decode().catch(() => {});
    gsap
      .timeline({ delay: 0.35 })
      .to(cv, { filter: 'blur(22px)', scale: 1.07, duration: 1.15, ease: 'power2.in' }, 0)
      .to(meter, { scaleX: 0, duration: 1, ease: 'power3.inOut' }, 0.2)
      .to([state, pct], { opacity: 0, y: -5, duration: 0.35, ease: 'power2.in' }, 0.35)
      .fromTo(img, { opacity: 0, filter: 'blur(22px)', scale: 1.07 }, { opacity: 1, duration: 0.85, ease: 'sine.inOut' }, 0.75)
      .to(cv, { opacity: 0, duration: 0.75, ease: 'sine.in' }, 1.05)
      .call(() => {
        state.textContent = '摄影';
        pct.textContent = 'chimney';
      }, null, 0.95)
      .fromTo([state, pct], { y: 5 }, { opacity: 1, y: 0, duration: 0.7, ease: 'power3.out', stagger: 0.08 }, 1.0)
      .to(img, { filter: 'blur(0px)', scale: 1, duration: 1.9, ease: 'power3.out', clearProps: 'filter' }, 1.1)
      .call(() => cv.remove());
  } catch (err) {
    console.warn('painting', err);
    cv.remove();
    gsap.to(img, { opacity: 1, duration: 0.8 });
    gsap.set(meter, { opacity: 0 });
  }
}

function revealHero(paint = true) {
  if (reduced) return;
  gsap.to(heroLines, { yPercent: 0, duration: 1.5, ease: 'expo.out', stagger: 0.045 });
  gsap.to(heroFades, { opacity: 1, y: 0, duration: 1.3, ease: 'power3.out', stagger: 0.09, delay: 0.35 });
  // the frame opens on a bare canvas, and the picture is painted onto it
  gsap.to('.photo__frame', { clipPath: 'inset(0% 0% 0% 0% round 18px)', duration: 1.4, ease: 'expo.out', delay: 0.2, clearProps: 'clipPath' });
  gsap.fromTo('.photo__inner', { scale: 1.1 }, { scale: 1, duration: 2.6, ease: 'expo.out', delay: 0.2 });
  gsap.to('.photo figcaption', { opacity: 0.55, duration: 1, delay: 0.6 });
  gsap.to('#rail', { opacity: 1, duration: 1.4, delay: 1.2 });
  if (paint) gsap.delayedCall(0.55, paintHero);
  gsap.to(nav, { opacity: 1, y: 0, duration: 1.1, ease: 'power3.out', delay: 0.5 });
}

if (!reduced) {
  gsap.set(heroLines, { yPercent: 112 });
  gsap.set(heroFades, { opacity: 0, y: 14 });
  gsap.set('.photo__frame', { clipPath: 'inset(100% 0% 0% 0% round 18px)' });
  gsap.set('.photo__inner img', { opacity: 0 }); // it is painted first, and shown when the painting is done
  gsap.set('.photo figcaption', { opacity: 0 });
  gsap.set(nav, { opacity: 0, y: -10 });
}

/* ── line reveals elsewhere ────────────────────────────────── */
if (!reduced) {
  $$('[data-lines]').forEach((el) => {
    if (el.closest('.hero')) return;
    const words = splitWords(el);
    gsap.set(words, { yPercent: 112 });
    ScrollTrigger.create({
      trigger: el.closest('.work__stage') ?? el,
      start: 'top 62%',
      once: true,
      onEnter: () => gsap.to(words, { yPercent: 0, duration: 1.4, ease: 'expo.out', stagger: Math.min(0.05, 0.5 / words.length) }),
    });
  });
  $$('.label, .work__note, .work__cta, .about__facts > div').forEach((el) => {
    if (el.closest('.hero')) return;
    gsap.from(el, {
      opacity: 0,
      y: 16,
      duration: 1.1,
      ease: 'power3.out',
      scrollTrigger: { trigger: el, start: 'top 88%', once: true },
    });
  });
  // the <li> keeps its CSS opacity transition for the hover dimming, so animate what is inside it
  gsap.from('#rows li > *', {
    opacity: 0,
    y: 28,
    duration: 1.1,
    ease: 'power3.out',
    stagger: 0.07,
    scrollTrigger: { trigger: '#rows', start: 'top 82%', once: true },
  });
  // the headline drifts a little slower than the page as it leaves
  gsap.to('.hero__title', { yPercent: -14, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
}

/* ── photograph on the first screen ─────────────────────────── */
// The 2400-pixel copy arrives first. Where the frame is wider than that in device pixels, a
// 4800-pixel copy is fetched once the page has settled and takes its place when it is ready.
window.addEventListener('load', () => {
  const img = $('.photo__frame img');
  if (img.clientWidth * (window.devicePixelRatio || 1) <= 2500) return;
  if (navigator.connection?.saveData) return;
  const hi = new Image();
  hi.src = '/photo/dusk-4800.webp';
  hi.decode()
    .then(() => {
      img.removeAttribute('srcset');
      img.src = hi.src;
    })
    .catch(() => {});
});

if (!reduced) {
  const frame = $('.photo__frame');
  const img = $('.photo__inner', frame);
  // it travels a little inside its frame as the page moves
  gsap.fromTo(img, { yPercent: -15 }, { yPercent: 0, ease: 'none', scrollTrigger: { trigger: frame, start: 'top bottom', end: 'bottom top', scrub: true } });
  if (fine) {
    const p = { x: 0, y: 0 };
    const paint = () => {
      frame.style.setProperty('--mx', p.x.toFixed(3));
      frame.style.setProperty('--my', p.y.toFixed(3));
    };
    const xTo = gsap.quickTo(p, 'x', { duration: 1.1, ease: 'power3', onUpdate: paint });
    const yTo = gsap.quickTo(p, 'y', { duration: 1.1, ease: 'power3', onUpdate: paint });
    hero.addEventListener('pointermove', (e) => {
      xTo((e.clientX / innerWidth - 0.5) * 2);
      yTo((e.clientY / innerHeight - 0.5) * 2);
    });
  }
}

/* ── photographs: uncovered on arrival, then drifting in their frames ─ */
if (!reduced)
  $$('[data-pic]').forEach((fig, n) => {
    const frame = $('.pic', fig);
    const img = $('img', frame);
    gsap.fromTo(frame, { clipPath: 'inset(100% 0% 0% 0% round 14px)' }, { clipPath: 'inset(0% 0% 0% 0% round 14px)', duration: 1.6, ease: 'expo.out', delay: (n % 3) * 0.1, scrollTrigger: { trigger: fig, start: 'top 88%', once: true } });
    gsap.fromTo(img, { yPercent: -12 }, { yPercent: 0, ease: 'none', scrollTrigger: { trigger: fig, start: 'top bottom', end: 'bottom top', scrub: true } });
  });

/* ── top bar and hairlines ─────────────────────────────────── */
ScrollTrigger.create({ start: 40, end: 'max', onToggle: (self) => nav.classList.toggle('is-stuck', self.isActive) });
{
  const rules = [...$$('.about__facts > div'), ...$$('#rows li')];
  rules.forEach((el) => {
    el.classList.add('rule');
    el.style.setProperty('--i', [...el.parentElement.children].indexOf(el));
  });
  if (reduced) rules.forEach((el) => el.classList.add('is-in'));
  else {
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          e.target.classList.add('is-in');
          io.unobserve(e.target);
        }),
      { rootMargin: '0px 0px -8% 0px' },
    );
    rules.forEach((el) => io.observe(el));
  }
}

/* ── about: text that comes into focus as it is read ───────── */
{
  const el = $('[data-scrub-text]');
  const text = el.textContent.trim();
  el.setAttribute('aria-label', text);
  el.textContent = '';
  // keep Latin words whole so they never break mid-word
  // data-keep lists phrases that must not be split across two lines either
  const keep = (el.dataset.keep ?? '').split('|').filter(Boolean);
  for (const tok of text.match(new RegExp([...keep, '[A-Za-z][A-Za-z-]*', '\\s+', '.'].join('|'), 'g'))) {
    if (/^\s+$/.test(tok)) {
      el.append(' ');
      continue;
    }
    const s = document.createElement('span');
    s.className = 'ch';
    if (tok.length > 1) s.style.whiteSpace = 'nowrap';
    s.textContent = tok;
    s.setAttribute('aria-hidden', 'true');
    el.append(s);
  }
  if (reduced) gsap.set($$('.ch', el), { opacity: 1 });
  else
    gsap.to($$('.ch', el), {
      opacity: 1,
      ease: 'none',
      stagger: 0.06,
      scrollTrigger: { trigger: el, start: 'top 82%', end: 'bottom 58%', scrub: 0.4 },
    });

  // Star counts: the number in the markup is only what was true when the page was built.
  // /api/stars (functions/api/stars.js) asks GitHub from the edge; where that route does not
  // exist (local dev) or fails, the browser asks api.github.com itself. The page asks again
  // every minute while it is open, so a star given meanwhile shows up without a reload.
  const short = (n) => (n >= 1000 ? (n / 1000).toFixed(1) + 'k' : String(Math.round(n)));
  const facts = $('.about__facts');
  const saved = (() => {
    try {
      return JSON.parse(localStorage.getItem('stars')) ?? {};
    } catch {
      return {};
    }
  })();
  const first = (el) => (Number.isInteger(saved[el.dataset.star]) ? saved[el.dataset.star] : Number(el.dataset.fallback));
  const enter = (el, fn) => ScrollTrigger.create({ trigger: el, start: 'top 88%', once: true, onEnter: fn });

  // In a button the count is short ("47.6k") and simply counts up.
  const ticker = (el) => {
    const c = { key: el.dataset.star, value: first(el), shown: 0, seen: reduced };
    const paint = () => (el.textContent = short(c.shown));
    c.to = (v, dur = 1.2) => {
      c.value = v;
      if (!c.seen) return;
      if (reduced) {
        c.shown = v;
        return paint();
      }
      gsap.to(c, { shown: v, duration: dur, ease: 'power3.out', onUpdate: paint, overwrite: true });
    };
    if (reduced) c.shown = c.value;
    else
      enter(el, () => {
        c.seen = true;
        c.to(c.value, 2);
      });
    paint();
    (el.closest('a') ?? el).addEventListener('pointerenter', () => {
      if (!c.seen || reduced) return;
      c.shown = c.value * 0.86;
      c.to(c.value, 1.1);
    });
    return c;
  };

  // In the about section it is written out in full ("47,617") on a row of wheels, one per
  // digit, each turning to its figure: a single new star moves only the last wheel.
  const odometer = (el) => {
    const c = { key: el.dataset.star, value: first(el), seen: reduced };
    const gain = el.parentElement.querySelector('.about__gain');
    const full = (n) => Math.round(n).toLocaleString('en-US');
    let wheels = [];
    let text = '';
    let settle = 0;
    el.classList.add('od');
    if (reduced) el.classList.add('is-snap');
    const build = (to) => {
      text = full(to);
      el.textContent = '';
      wheels = [];
      for (const ch of text) {
        if (ch === ',') {
          const sep = document.createElement('span');
          sep.className = 'od__sep';
          sep.textContent = ch;
          el.append(sep);
          continue;
        }
        const slot = document.createElement('span');
        slot.className = 'od__slot';
        const col = document.createElement('span');
        col.className = 'od__col';
        col.style.setProperty('--k', wheels.length);
        for (let d = 0; d < 10; d++) col.append(Object.assign(document.createElement('span'), { textContent: d }));
        slot.append(col);
        el.append(slot);
        wheels.push({ slot, col, d: Number(ch) });
      }
      fit();
    };
    // each slot is as wide as the figure it shows, so a 1 is not set as wide as an 8
    const fit = () => {
      const fs = parseFloat(getComputedStyle(el).fontSize) || 1;
      for (const w of wheels) w.slot.style.width = (w.col.children[w.d].getBoundingClientRect().width / fs).toFixed(4) + 'em';
    };
    const turn = (zero) => wheels.forEach((w) => w.col.style.setProperty('--d', zero ? 0 : w.d));
    const snap = (fn) => {
      el.classList.add('is-snap');
      fn();
      void el.offsetWidth;
      if (!reduced) el.classList.remove('is-snap');
    };
    // the long staggered roll is for arriving; later changes turn briskly
    const roll = () => {
      el.classList.remove('is-live');
      turn(false);
      clearTimeout(settle);
      settle = setTimeout(() => el.classList.add('is-live'), 2600);
    };
    c.to = (v) => {
      const before = c.value;
      c.value = v;
      el.setAttribute('aria-label', full(v));
      if (full(v).length !== text.length) {
        snap(() => {
          build(v);
          turn(!c.seen);
        });
        if (c.seen) return;
      } else {
        [...full(v)].filter((ch) => ch !== ',').forEach((ch, i) => (wheels[i].d = Number(ch)));
        text = full(v);
        fit();
      }
      if (!c.seen) return;
      turn(false);
      if (gain && v > before && el.classList.contains('is-live')) {
        gain.textContent = '+' + (v - before);
        gain.classList.remove('is-on');
        void gain.offsetWidth;
        gain.classList.add('is-on');
      }
    };
    el.setAttribute('role', 'img');
    el.setAttribute('aria-label', full(c.value));
    build(c.value);
    turn(!reduced);
    document.fonts?.ready.then(fit);
    if (!reduced)
      enter(el, () => {
        c.seen = true;
        roll();
      });
    el.closest('dt').addEventListener('pointerenter', () => {
      if (!c.seen || reduced) return;
      snap(() => turn(true));
      roll();
    });
    return c;
  };

  const counters = $$('[data-star]').map((el) => (el.closest('.about__facts') ? odometer(el) : ticker(el)));
  const direct = async (repo) => {
    const r = await fetch('https://api.github.com/repos/' + repo, {
      headers: { Accept: 'application/vnd.github+json' },
      signal: AbortSignal.timeout(6000),
    });
    if (!r.ok) throw new Error(String(r.status));
    return (await r.json()).stargazers_count;
  };
  let asked = 0;
  let times = 0;
  const refresh = async () => {
    asked = Date.now();
    let data = null;
    try {
      const r = await fetch('/api/stars', { signal: AbortSignal.timeout(8000) });
      if (r.ok && r.headers.get('content-type')?.includes('json')) data = await r.json();
    } catch {}
    // the browser's own allowance at GitHub is small: spend it once, not every minute
    if (!data && times++ === 0) {
      const [go, tui] = await Promise.allSettled([direct('ccch1mneyyy/dsh-go'), direct('ccch1mneyyy/dsh-TUI')]);
      data = { go: go.value ?? null, tui: tui.value ?? null };
    }
    let any = false;
    for (const c of counters) {
      if (!Number.isInteger(data?.[c.key])) continue;
      any = true;
      saved[c.key] = data[c.key];
      c.to(data[c.key]);
    }
    if (!any) return;
    facts.classList.add('is-live');
    try {
      localStorage.setItem('stars', JSON.stringify(saved));
    } catch {}
  };
  refresh();
  setInterval(() => document.visibilityState === 'visible' && refresh(), 60_000);
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && Date.now() - asked > 45_000 && refresh());

  // how long each has been out, counted in Shanghai's days
  const today = new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10);
  $$('[data-days-since]').forEach((el) => (el.textContent = Math.round((Date.parse(today) - Date.parse(el.dataset.daysSince)) / 86_400_000)));
}

/* ── footer signature, written again as the page ends ──────── */
{
  const parts = buildSignature($('#foot-sig'));
  if (reduced) parts.forEach((p) => (p.path.style.opacity = 1));
  else {
    const tl = drawTimeline(parts, 1);
    tl.pause();
    ScrollTrigger.create({
      trigger: '#foot',
      start: 'top 82%',
      end: 'bottom bottom',
      scrub: 0.8,
      animation: tl,
    });
  }
}

/* ── small things ──────────────────────────────────────────── */
// clock
{
  const el = $('#clock');
  const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Shanghai', hour: '2-digit', minute: '2-digit', hour12: false });
  const tick = () => (el.textContent = `UTC+8 ${fmt.format(new Date())}`);
  tick();
  setInterval(tick, 15000);
}

// Pointer. It sits exactly under the mouse: only its shape is animated. Moving fast it
// stretches along its path; over a small link it turns into a plate the size of that link
// and leans with the mouse; over a headline it opens into a lens; a press leaves a ring.
if (fine && !reduced) {
  const c = $('#cursor');
  const dot = $('.cursor__dot', c);
  const label = $('.cursor__label', c);
  document.documentElement.classList.add('has-cursor');
  const lens = '.hero__title, .work__title, .contact__title, .about__text, .about__facts dt, .gallery__lead, .foot__quote';
  const sticky = '.nav a, .hero__links a, .foot__row a, .gallery__head a, .work__links .link';
  let x = -100;
  let y = -100;
  let px = x;
  let py = y;
  let stretch = 0;
  let angle = 0;
  let snap = null;
  let kind = '';
  const sense = (target) => {
    const el = target?.closest?.(sticky);
    if (el !== snap) {
      snap = el ?? null;
      c.classList.toggle('is-snap', !!snap);
      if (snap) {
        const r = snap.getBoundingClientRect();
        dot.style.setProperty('--w', `${r.width + 24}px`);
        dot.style.setProperty('--h', `${r.height + 16}px`);
      } else {
        dot.style.removeProperty('--w');
        dot.style.removeProperty('--h');
      }
    }
    const t = target?.closest?.('[data-cursor]');
    kind = snap ? '' : target?.closest?.('canvas') ? 'poke' : t?.dataset.cursor ?? (target?.closest?.(lens) ? 'lens' : target?.closest?.('a, button') ? 'grow' : '');
    for (const k of ['grow', 'hide', 'drag', 'lens', 'poke', 'next']) c.classList.toggle(`is-${k}`, kind === k);
    label.textContent = kind === 'drag' ? '拖动' : kind === 'next' ? '下一张' : kind === 'poke' ? (target.closest('#painted') ? '重画' : '戳') : '';
  };
  const frame = () => {
    requestAnimationFrame(frame);
    let tx = x;
    let ty = y;
    if (snap) {
      const r = snap.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      tx = cx + (x - cx) * 0.16;
      ty = cy + (y - cy) * 0.24;
    }
    const vx = x - px;
    const vy = y - py;
    px = x;
    py = y;
    const speed = Math.hypot(vx, vy);
    const calm = snap || kind;
    stretch += ((calm ? 0 : Math.min(speed / 60, 0.5)) - stretch) * 0.22;
    if (!calm && speed > 1.5) angle = Math.atan2(vy, vx);
    const a = calm || stretch < 0.01 ? 0 : angle;
    c.style.transform = `translate3d(${tx}px, ${ty}px, 0) rotate(${a}rad) scale(${1 + stretch}, ${1 - stretch * 0.4})`;
  };
  requestAnimationFrame(frame);
  window.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType !== 'mouse') return;
      x = e.clientX;
      y = e.clientY;
      c.classList.add('is-on');
    },
    { passive: true },
  );
  document.addEventListener('pointerover', (e) => sense(e.target));
  // content moves under a still pointer while the page scrolls
  window.addEventListener('scroll', () => sense(document.elementFromPoint(x, y)), { passive: true });
  document.documentElement.addEventListener('pointerleave', () => c.classList.remove('is-on'));
  window.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse') return;
    c.classList.add('is-down');
    const ring = document.createElement('i');
    ring.className = 'cursor-ripple';
    ring.style.left = `${e.clientX}px`;
    ring.style.top = `${e.clientY}px`;
    ring.addEventListener('animationend', () => ring.remove());
    document.body.append(ring);
  });
  window.addEventListener('pointerup', () => c.classList.remove('is-down'));
}

// buttons: the fill opens from where the pointer came in, and the pill leans toward it
$$('.btn').forEach((b) => {
  const xTo = gsap.quickTo(b, 'x', { duration: 0.5, ease: 'power3' });
  const yTo = gsap.quickTo(b, 'y', { duration: 0.5, ease: 'power3' });
  b.addEventListener('pointerenter', (e) => {
    const r = b.getBoundingClientRect();
    b.style.setProperty('--mx', `${e.clientX - r.left}px`);
    b.style.setProperty('--my', `${e.clientY - r.top}px`);
  });
  if (!fine || reduced) return;
  b.addEventListener('pointermove', (e) => {
    const r = b.getBoundingClientRect();
    xTo((e.clientX - r.left - r.width / 2) * 0.22);
    yTo((e.clientY - r.top - r.height / 2) * 0.3);
  });
  b.addEventListener('pointerleave', () => {
    gsap.to(b, { x: 0, y: 0, duration: 0.9, ease: 'elastic.out(1, 0.5)' });
  });
});

// galleries: drag sideways with the mouse (touch and trackpads already scroll them)
$$('.shots__track').forEach((track) => {
  let down = false;
  let startX = 0;
  let startLeft = 0;
  let v = 0;
  let lastX = 0;
  let glide = null;
  track.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    down = true;
    glide?.kill();
    startX = lastX = e.clientX;
    startLeft = track.scrollLeft;
    v = 0;
    track.classList.add('is-dragging');
    track.setPointerCapture(e.pointerId);
  });
  track.addEventListener('pointermove', (e) => {
    if (!down) return;
    v = e.clientX - lastX;
    lastX = e.clientX;
    track.scrollLeft = startLeft - (e.clientX - startX);
  });
  const end = () => {
    if (!down) return;
    down = false;
    // let it coast a little, then hand back to snapping
    glide = gsap.to(track, {
      scrollLeft: track.scrollLeft - v * 14,
      duration: reduced ? 0 : 0.9,
      ease: 'power3.out',
      onComplete: () => track.classList.remove('is-dragging'),
    });
  };
  track.addEventListener('pointerup', end);
  track.addEventListener('pointercancel', end);
  const figs = $$('figure', track);
  new IntersectionObserver(
    ([e], io) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      $$('img', track).forEach((img) => (img.loading = 'eager'));
    },
    { rootMargin: '120% 0px' },
  ).observe(track);
  figs.forEach((f, n) => {
    const i = document.createElement('i');
    i.className = 'mono';
    i.textContent = `${String(n + 1).padStart(2, '0')} / ${String(figs.length).padStart(2, '0')}`;
    $('figcaption', f).prepend(i);
  });
  if (!reduced) {
    // each picture is uncovered from the bottom while it settles from a slight zoom
    const tl = gsap.timeline({ scrollTrigger: { trigger: track, start: 'top 82%', once: true } });
    figs.forEach((f, n) => {
      const at = Math.min(n, 3) * 0.12;
      tl.fromTo($('.shots__img', f), { clipPath: 'inset(100% 0% 0% 0% round 22px)' }, { clipPath: 'inset(0% 0% 0% 0% round 22px)', duration: 1.5, ease: 'expo.out' }, at);
      tl.fromTo($('img', f), { scale: 1.14 }, { scale: 1, duration: 1.9, ease: 'expo.out', clearProps: 'scale,transform' }, at);
      tl.fromTo($('figcaption', f), { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 1, ease: 'power3.out' }, at + 0.35);
    });
    // and the whole strip drifts a little against the scroll, which says it can be moved
    gsap.fromTo(track, { x: '3.5vw' }, { x: '-3.5vw', ease: 'none', scrollTrigger: { trigger: track, start: 'top bottom', end: 'bottom top', scrub: true } });
  }
});

// DSH-TUI pictures: one window on the stage, chosen from the list beside it. The hairline
// on the current entry is a CSS animation; when it runs out the next one comes up, and
// pausing the animation (pointer over it, out of view, tab hidden) pauses the rotation too.
{
  const root = $('#tui-views');
  const items = $$('.views__list li', root);
  const figs = $$('.views__stage figure', root);
  const stage = $('.views__stage', root);
  let on = 0;
  const show = (n) => {
    n = (n + items.length) % items.length;
    if (n === on) return;
    const prev = figs[on];
    prev.classList.remove('is-on');
    prev.classList.add('is-out');
    setTimeout(() => prev.classList.remove('is-out'), 900);
    items[on].classList.remove('is-on');
    $('button', items[on]).removeAttribute('aria-current');
    on = n;
    figs[on].classList.remove('is-out');
    figs[on].classList.add('is-on');
    items[on].classList.add('is-on');
    $('button', items[on]).setAttribute('aria-current', 'true');
  };
  items.forEach((li, n) => {
    $('button', li).addEventListener('click', () => show(n));
    $('em', li).addEventListener('animationend', () => show(on + 1));
  });
  stage.addEventListener('click', () => show(on + 1));
  let seen = false;
  let over = false;
  const sync = () => root.classList.toggle('is-paused', !seen || over || document.hidden);
  new IntersectionObserver(([e]) => ((seen = e.isIntersecting), sync()), { threshold: 0.35 }).observe(root);
  root.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && ((over = true), sync()));
  root.addEventListener('pointerleave', () => ((over = false), sync()));
  document.addEventListener('visibilitychange', sync);
  sync();
  if (fine && !reduced) {
    // the window leans a degree or two toward the pointer
    stage.addEventListener('pointermove', (e) => {
      const r = stage.getBoundingClientRect();
      stage.style.setProperty('--ry', (((e.clientX - r.left) / r.width - 0.5) * 3).toFixed(2) + 'deg');
      stage.style.setProperty('--rx', (((e.clientY - r.top) / r.height - 0.5) * -2.2).toFixed(2) + 'deg');
    });
    stage.addEventListener('pointerleave', () => {
      stage.style.setProperty('--ry', '0deg');
      stage.style.setProperty('--rx', '0deg');
    });
  }
  if (!reduced) {
    gsap.from($('.views__inner', root), { y: 60, opacity: 0, duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: root, start: 'top 78%', once: true } });
    gsap.from(items, { y: 18, opacity: 0, duration: 0.9, ease: 'power3.out', stagger: 0.07, scrollTrigger: { trigger: root, start: 'top 78%', once: true } });
  }
}

// Pixel companions. The full sets of frames are fetched only when this part is close.
{
  const root = $('#pets');
  const grid = $('#pets-grid');
  new IntersectionObserver(
    async ([e], io) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const [{ default: all }, { default: girl }, { createDeepy }] = await Promise.all([import('./assets/deepy-all.json'), import('./assets/girl.json'), import('./deepy.js')]);
      const big = createDeepy($('#pet-deepy'), 'idle', all);
      const girlEl = $('#pet-girl');
      const title = $('#pet-title');
      const keyEl = $('#pet-key');
      // the whale girl is a strip of frames; step along it at each frame's own pace
      let gk = '';
      let gi = 0;
      let gt = 0;
      const step = () => {
        const g = girl[gk];
        gi = (gi + 1) % g.n;
        girlEl.style.backgroundPosition = `${g.n > 1 ? (gi / (g.n - 1)) * 100 : 0}% 0`;
        gt = setTimeout(step, g.d[gi]);
      };
      const showGirl = (k) => {
        gk = k;
        const g = girl[k];
        const im = new Image();
        im.src = `/pets/girl-${k}.webp`;
        im.decode()
          .then(() => {
            if (gk !== k) return;
            clearTimeout(gt);
            gi = 0;
            girlEl.style.backgroundImage = `url(${im.src})`;
            girlEl.style.backgroundSize = `${g.n * 100}% 100%`;
            girlEl.style.backgroundPosition = '0 0';
            gt = setTimeout(step, g.d[0]);
          })
          .catch(() => {});
      };
      let active = -1;
      const cells = all.list.map((a, n) => {
        const li = document.createElement('li');
        li.innerHTML = `<button type="button" data-cursor="hide" aria-label="${a.title}"><canvas></canvas><span>${a.title}</span></button>`;
        grid.append(li);
        createDeepy($('canvas', li), a.key, all);
        const pick = () => select(n);
        li.firstElementChild.addEventListener('pointerenter', pick);
        li.firstElementChild.addEventListener('click', pick);
        li.firstElementChild.addEventListener('focus', pick);
        return li;
      });
      function select(n) {
        if (n === active) return;
        cells[active]?.classList.remove('is-on');
        active = n;
        cells[n].classList.add('is-on');
        const a = all.list[n];
        big.set(a.key);
        showGirl(a.key);
        if (reduced) {
          title.textContent = a.title;
          keyEl.textContent = a.key;
          return;
        }
        gsap.to([title, keyEl], {
          opacity: 0,
          y: -6,
          duration: 0.18,
          ease: 'power2.in',
          overwrite: true,
          onComplete() {
            title.textContent = a.title;
            keyEl.textContent = a.key;
            gsap.fromTo([title, keyEl], { y: 8 }, { opacity: (i) => (i ? 0.5 : 1), y: 0, duration: 0.5, ease: 'power3.out', stagger: 0.05 });
          },
        });
      }
      select(0);
      // it runs through the states by itself until the pointer comes in to choose
      let inside = false;
      root.addEventListener('pointerenter', () => (inside = true));
      root.addEventListener('pointerleave', () => (inside = false));
      if (!reduced) setInterval(() => !inside && document.visibilityState === 'visible' && select((active + 1) % cells.length), 4200);
      if (!reduced) gsap.from(cells, { opacity: 0, y: 14, duration: 0.7, ease: 'power3.out', stagger: 0.025 });
      ScrollTrigger.refresh();
    },
    { rootMargin: '600px 0px' },
  ).observe(root);
}

// the little house is drawn line by line when it comes into view
if (!reduced) {
  const lines = $$('#house .house__lines path');
  lines.forEach((p) => {
    const len = p.getTotalLength() + 1;
    p.style.strokeDasharray = len;
    p.style.strokeDashoffset = len;
  });
  gsap.set('#house .house__smoke', { opacity: 0 });
  ScrollTrigger.create({
    trigger: '#house',
    start: 'top 80%',
    once: true,
    onEnter() {
      gsap.to(lines, { strokeDashoffset: 0, duration: 1.4, ease: 'power2.inOut', stagger: 0.09 });
      gsap.to('#house .house__glow', { opacity: 0.42, duration: 1.6, ease: 'power2.out', delay: 2.1, stagger: 0.25 });
      gsap.to('#house .house__smoke', { opacity: 1, duration: 1.2, delay: 2.2 });
    },
  });
}

// copy
{
  const toast = $('#toast');
  let timer;
  $$('[data-copy]').forEach((b) =>
    b.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(b.dataset.copy);
        toast.textContent = '安装命令已复制';
      } catch {
        toast.textContent = b.dataset.copy;
      }
      toast.classList.add('is-on');
      clearTimeout(timer);
      timer = setTimeout(() => toast.classList.remove('is-on'), 2200);
    }),
  );
}

// QR card: follows the pointer over a row; a click pins it to the middle of the screen
{
  const card = $('#qr-float');
  const img = $('img', card);
  const note = $('span', card);
  const xTo = gsap.quickTo(card, 'left', { duration: 0.6, ease: 'power3' });
  const yTo = gsap.quickTo(card, 'top', { duration: 0.6, ease: 'power3' });
  const load = (el) => {
    if (img.getAttribute('src') !== el.dataset.qr) img.src = el.dataset.qr;
    note.textContent = el.dataset.qrNote;
  };
  const unpin = () => card.classList.remove('is-pinned', 'is-on');
  $$('[data-qr]').forEach((el) => {
    if (fine) {
      el.addEventListener('pointerenter', (e) => {
        if (card.classList.contains('is-pinned')) return;
        load(el);
        gsap.set(card, { left: e.clientX + 150, top: e.clientY });
        card.classList.add('is-on');
      });
      el.addEventListener('pointermove', (e) => {
        if (card.classList.contains('is-pinned')) return;
        xTo(e.clientX + 150);
        yTo(e.clientY);
      });
      el.addEventListener('pointerleave', () => !card.classList.contains('is-pinned') && card.classList.remove('is-on'));
    }
    if (el.tagName === 'BUTTON')
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        if (card.classList.contains('is-pinned')) return unpin();
        load(el);
        card.classList.add('is-on', 'is-pinned');
      });
  });
  document.addEventListener('click', unpin);
  window.addEventListener('keydown', (e) => e.key === 'Escape' && unpin());
}

/* ── flowers, the painted canvas, and other small things ───── */
// flowers cut from flat colour: built in place, assembled piece by piece when first seen
{
  const makers = { lily, rose, blossom, ridge };
  $$('[data-flora]').forEach((el) => {
    el.innerHTML = makers[el.dataset.flora]();
    const svg = el.firstElementChild;
    if (reduced) return svg.classList.add('is-in');
    new IntersectionObserver(
      ([e], io) => {
        if (!e.isIntersecting) return;
        svg.classList.add('is-in');
        io.disconnect();
      },
      { threshold: 0.3 },
    ).observe(el);
  });
}

// the sun comes up over the far ridge as the page reaches its end
if (!reduced) gsap.fromTo('.fl-sun', { y: 96 }, { y: 0, ease: 'none', scrollTrigger: { trigger: '.foot__ridge', start: 'top bottom', end: 'bottom bottom', scrub: 0.6 } });
if (reduced) $('#hero-paint')?.remove();

// a whale passes under the water line as the lily goes by
{
  const line = $('.divider');
  line.insertAdjacentHTML('beforeend', whale());
  const w = $('.flora--whale', line);
  w.classList.add('is-in');
  if (!reduced) gsap.fromTo(w, { x: () => line.clientWidth * 0.86 }, { x: () => line.clientWidth * 0.36, ease: 'none', scrollTrigger: { trigger: line, start: 'top bottom', end: 'bottom top', scrub: 0.7, invalidateOnRefresh: true } });
  else gsap.set(w, { x: line.clientWidth * 0.6 });
}

// Ink. Three filters do the work: one roughens an edge the way ink creeps into paper, one
// breaks a stroke into the streaks of a nearly dry brush, one turns flat shapes into washes.
document.body.insertAdjacentHTML(
  'beforeend',
  `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
    <filter id="ink" x="-40%" y="-40%" width="180%" height="180%"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="3" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="16"/><feGaussianBlur stdDeviation="0.9"/></filter>
    <filter id="ink-dry" x="-8%" y="-80%" width="116%" height="260%"><feTurbulence type="fractalNoise" baseFrequency="0.03 0.75" numOctaves="2" seed="3" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="3.2" result="d"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -11 5.4" result="gaps"/><feComposite in="d" in2="gaps" operator="out"/></filter>
    <filter id="ink-wash" x="-10%" y="-30%" width="120%" height="160%"><feTurbulence type="fractalNoise" baseFrequency="0.004 0.011" numOctaves="4" seed="11" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="70"/><feGaussianBlur stdDeviation="5"/></filter>
  </defs></svg>`,
);
// a dry-brush mark before each section label, laid down when the label comes into view
$$('.label').forEach((el) => {
  el.insertAdjacentHTML('afterbegin', '<svg class="brush" viewBox="0 0 64 10" aria-hidden="true"><path d="M2 5.6C12 3 24 7.200 36 5S54 3.600 62 5.400"/></svg>');
  if (reduced) return el.classList.add('is-inked');
  new IntersectionObserver(
    ([e], io) => {
      if (!e.isIntersecting) return;
      el.classList.add('is-inked');
      io.disconnect();
    },
    { rootMargin: '0px 0px -10% 0px' },
  ).observe(el);
});
// washed hills behind the heading of the photographs, the kind the 山水志 pictures are of
$('#photos').insertAdjacentHTML(
  'afterbegin',
  `<svg class="inkhills" viewBox="0 0 1440 360" preserveAspectRatio="none" aria-hidden="true"><g filter="url(#ink-wash)">
    <polygon fill="rgb(28 27 25 / 0.10)" points="0,250 150,150 300,220 470,110 640,230 820,160 980,240 1160,120 1320,210 1440,150 1440,360 0,360"/>
    <polygon fill="rgb(28 27 25 / 0.15)" points="0,300 120,210 260,290 380,250 1060,300 1200,200 1330,270 1440,220 1440,360 0,360"/>
    <polygon fill="rgb(28 27 25 / 0.24)" points="0,340 90,260 200,330 1240,340 1350,270 1440,310 1440,360 0,360"/>
  </g></svg>`,
);
if (!reduced) gsap.fromTo('.inkhills', { yPercent: 10 }, { yPercent: -8, ease: 'none', scrollTrigger: { trigger: '#photos', start: 'top bottom', end: 'top top', scrub: true } });

// Chapters (wide screens): evenly spaced points, a line that fills, a ring that rides it.
if (matchMedia('(min-width: 901px)').matches) {
  const toc = $('#rail');
  const list = $('.toc__list', toc);
  const cur = $('#toc-cur');
  list.insertAdjacentHTML('beforeend', '<i class="toc__fill"></i><i class="toc__ring"></i>');
  const fillEl = $('.toc__fill', list);
  const ring = $('.toc__ring', list);
  const stops = [
    ['#hero', '首屏'],
    ['#about', '关于'],
    ['#go', 'DSH Go'],
    ['#tui', 'DSH-TUI'],
    ['#photos', '摄影'],
    ['#contact', '联系'],
    ['#foot', '落款'],
  ].map(([sel, name], n) => {
    const el = $(sel);
    const li = document.createElement('li');
    li.innerHTML = `<button type="button" data-cursor="hide" aria-label="到${name}"><span class="toc__name">${name}</span><i class="toc__dot"></i></button>`;
    li.firstElementChild.addEventListener('click', () => scrollTo(n === 0 ? 0 : el));
    list.insertBefore(li, fillEl);
    return { el, li, at: 0 };
  });
  const n = stops.length;
  $('#toc-all').textContent = String(n).padStart(2, '0');
  const measure = () => {
    const max = ScrollTrigger.maxScroll(window) || 1;
    for (const s of stops) s.at = Math.min(1, Math.max(0, (s.el.getBoundingClientRect().top + window.scrollY) / max));
  };
  ScrollTrigger.addEventListener('refresh', measure);
  measure();
  if (reduced) gsap.set(toc, { opacity: 1 });

  // the points swell toward the pointer, the nearest most, and show their names
  toc.addEventListener('pointermove', (e) => {
    for (const s of stops) {
      const r = s.li.getBoundingClientRect();
      const d = (e.clientY - (r.top + r.height / 2)) / 36;
      s.li.style.setProperty('--k', Math.exp(-d * d).toFixed(3));
    }
  });
  toc.addEventListener('pointerleave', () => stops.forEach((s) => s.li.style.setProperty('--k', 0)));

  let f = 0;
  let lastF = NaN;
  let active = -1;
  let flash = 0;
  let stretch = 0;
  // This runs every frame for as long as the page is open, so it does as little as it can: how
  // far the page scrolls is measured only when the layout changes (measuring it means laying the
  // page out), and nothing is read or written while the page is still and the rail has settled.
  let reach = 0;
  const span0 = () => (reach = ScrollTrigger.maxScroll(window) || 1);
  ScrollTrigger.addEventListener('refresh', span0);
  addEventListener('resize', span0, { passive: true });
  // (even asking where the page is scrolled to makes the browser lay it out if anything has
  // changed, so that is only asked after a scroll)
  let y = 0;
  let moved = true;
  addEventListener('scroll', () => (moved = true), { passive: true });
  ScrollTrigger.addEventListener('refresh', () => (moved = true));
  gsap.ticker.add(() => {
    if (!moved && Math.abs(stretch) < 0.002 && f === lastF) return;
    if (moved) y = window.scrollY;
    moved = false;
    if (!reach) span0();
    const p = Math.min(1, y / reach);
    let want = 0;
    for (let i = 0; i < n; i++) {
      const a = stops[i].at;
      const b = i < n - 1 ? stops[i + 1].at : 1.0001;
      if (p >= a) want = i + Math.min(1, (p - a) / Math.max(1e-6, b - a));
    }
    want = Math.min(want, n - 1);
    const before = f;
    f = reduced || Math.abs(want - f) < 0.0005 ? want : f + (want - f) * 0.14;
    lastF = f === before ? f : NaN; // still moving: come round again next frame
    // the ring stretches a little along the line while it is moving
    stretch += (Math.min(Math.abs(f - before) * 9, 0.55) - stretch) * 0.25;
    const span = (n - 1) * 32;
    fillEl.style.transform = `scaleY(${(f / (n - 1)).toFixed(4)})`;
    ring.style.transform = `translateY(${(f * 32).toFixed(2)}px) scale(${(1 - stretch * 0.35).toFixed(3)}, ${(1 + stretch).toFixed(3)})`;
    const a = Math.min(n - 1, Math.floor(f + 0.04));
    if (a === active) return;
    const up = a < active;
    active = a;
    stops.forEach((s, i) => {
      s.li.classList.toggle('is-on', i === a);
      s.li.classList.toggle('is-past', i < a);
      s.li.classList.toggle('is-flash', i === a);
    });
    clearTimeout(flash);
    flash = setTimeout(() => stops[a].li.classList.remove('is-flash'), 2200);
    // the number rolls over in the direction of travel
    if (reduced) cur.textContent = String(a + 1).padStart(2, '0');
    else
      gsap.to(cur, {
        y: up ? 8 : -8,
        opacity: 0,
        duration: 0.16,
        ease: 'power2.in',
        overwrite: true,
        onComplete() {
          cur.textContent = String(a + 1).padStart(2, '0');
          gsap.fromTo(cur, { y: up ? -8 : 8 }, { y: 0, opacity: 1, duration: 0.4, ease: 'power3.out' });
        },
      });
  });
}

// Photographs as a reel: positions are a single number, the index of the picture in front,
// which may sit between two pictures while it travels.
{
  const reel = $('#reel');
  const cards = $$('figure', reel);
  const n = cards.length;
  const idx = $('#reel-idx');
  const album = $('#reel-album');
  const note = $('#reel-note');
  const thumb = $('#reel-meter i');
  const state = { pos: 0 };
  let target = 0;
  let shown = -1;
  const wrap = (d) => ((((d + n / 2) % n) + n) % n) - n / 2; // the short way round
  const stepPx = () => Math.min(reel.clientWidth * 0.31, 470);
  const layout = () => {
    const step = stepPx();
    cards.forEach((c, i) => {
      const d = wrap(i - state.pos);
      const a = Math.abs(d);
      c.style.transform = `translate(-50%, -50%) translateX(${(d * step).toFixed(1)}px) translateZ(${(-a * 230).toFixed(1)}px) rotateY(${(-d * 15).toFixed(2)}deg) scale(${(1 - Math.min(a, 3) * 0.09).toFixed(3)})`;
      c.style.zIndex = String(100 - Math.round(a * 10));
      c.style.opacity = Math.max(0, 1 - Math.max(0, a - 1.7) * 1.1).toFixed(3);
      c.style.filter = a < 0.04 ? 'none' : `blur(${Math.min(a * 2.8, 7).toFixed(1)}px) saturate(${(1 - Math.min(a, 2) * 0.24).toFixed(2)})`;
      c.classList.toggle('is-front', a < 0.5);
    });
    const front = ((Math.round(state.pos) % n) + n) % n;
    if (front === shown) return;
    shown = front;
    const f = cards[front].dataset;
    const put = () => {
      idx.textContent = `${String(front + 1).padStart(2, '0')} / ${String(n).padStart(2, '0')}`;
      album.textContent = f.album;
      note.textContent = f.note;
    };
    thumb.style.width = `${100 / n}%`;
    thumb.style.transition = 'transform 900ms cubic-bezier(0.23, 1, 0.32, 1)';
    thumb.style.transform = `translateX(${front * 100}%)`;
    if (reduced || !album.textContent) return put();
    gsap.to([album, note], { opacity: 0, y: -5, duration: 0.16, overwrite: true, onComplete: () => (put(), gsap.fromTo([album, note], { y: 6 }, { opacity: (i) => (i ? 0.6 : 1), y: 0, duration: 0.5, ease: 'power3.out', stagger: 0.05 })) });
  };
  const go = (to, dur = 1.5) => {
    target = to;
    gsap.to(state, { pos: to, duration: reduced ? 0 : dur, ease: 'power3.inOut', onUpdate: layout, overwrite: true });
  };
  layout();
  window.addEventListener('resize', layout);

  // it moves on by itself while it is on screen and nobody is holding it
  let hold = false;
  let seen = false;
  new IntersectionObserver(([e]) => (seen = e.isIntersecting), { threshold: 0.4 }).observe(reel);
  reel.addEventListener('pointerenter', () => (hold = true));
  reel.addEventListener('pointerleave', () => (hold = false));
  if (!reduced) setInterval(() => seen && !hold && document.visibilityState === 'visible' && go(target + 1), 4600);

  // drag sideways; a click on a picture at the side brings it to the front
  let down = null;
  reel.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    down = { x: e.clientX, pos: state.pos, moved: false, card: e.target.closest('figure') };
    gsap.killTweensOf(state);
    reel.setPointerCapture(e.pointerId);
  });
  reel.addEventListener('pointermove', (e) => {
    if (!down) return;
    const dx = e.clientX - down.x;
    if (Math.abs(dx) > 6) down.moved = true;
    if (!down.moved) return;
    reel.classList.add('is-dragging');
    state.pos = down.pos - dx / stepPx();
    layout();
  });
  const up = () => {
    if (!down) return;
    reel.classList.remove('is-dragging');
    if (down.moved) go(Math.round(state.pos), 0.9);
    else if (down.card) go(target + wrap(cards.indexOf(down.card) - (((target % n) + n) % n)), 1.2);
    down = null;
  };
  reel.addEventListener('pointerup', up);
  reel.addEventListener('pointercancel', up);
  $$('.reel__nav button').forEach((b) => b.addEventListener('click', () => go(target + Number(b.dataset.dir), 1.2)));
}

// every strip gets a rail under it showing where you are along it
$$('.shots__track').forEach((track) => {
  const meter = document.createElement('div');
  meter.className = 'shots__meter';
  const thumb = document.createElement('i');
  meter.append(thumb);
  track.after(meter);
  const sync = () => {
    const max = track.scrollWidth - track.clientWidth;
    const share = Math.min(1, track.clientWidth / track.scrollWidth);
    thumb.style.width = `${share * 100}%`;
    thumb.style.transform = `translateX(${max > 0 ? (track.scrollLeft / max) * (meter.clientWidth * (1 - share)) : 0}px)`;
  };
  track.addEventListener('scroll', sync, { passive: true });
  window.addEventListener('resize', sync);
  window.addEventListener('load', sync);
  sync();
});

// how far down the page
if (!reduced) gsap.to('#progress', { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: 0.3 } });

if (fine && !reduced) {
  // the two product marks lean toward the pointer; the whale girl smiles while it is on her
  new Image().src = '/mark-tui-happy.png';
  $$('.work__logo').forEach((el) => {
    const rx = gsap.quickTo(el, 'rotationX', { duration: 0.5, ease: 'power3' });
    const ry = gsap.quickTo(el, 'rotationY', { duration: 0.5, ease: 'power3' });
    gsap.set(el, { transformPerspective: 500 });
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      ry(((e.clientX - r.left) / r.width - 0.5) * 34);
      rx(-((e.clientY - r.top) / r.height - 0.5) * 34);
    });
    el.addEventListener('pointerenter', () => {
      gsap.to(el, { scale: 1.1, duration: 0.5, ease: 'back.out(2.5)' });
      if (el.classList.contains('work__logo--px')) el.src = '/mark-tui-happy.png';
    });
    el.addEventListener('pointerleave', () => {
      gsap.to(el, { scale: 1, rotationX: 0, rotationY: 0, duration: 0.9, ease: 'elastic.out(1, 0.5)' });
      if (el.classList.contains('work__logo--px')) el.src = '/mark-tui.png';
    });
  });

  // photographs tip a couple of degrees toward the pointer
  $$('.pic, .photo__frame').forEach((el) => {
    gsap.set(el, { transformPerspective: 1100 });
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      gsap.to(el, { rotationY: ((e.clientX - r.left) / r.width - 0.5) * 3.2, rotationX: -((e.clientY - r.top) / r.height - 0.5) * 3.2, duration: 0.7, ease: 'power3.out', overwrite: 'auto' });
    });
    el.addEventListener('pointerleave', () => gsap.to(el, { rotationX: 0, rotationY: 0, duration: 1.1, ease: 'power3.out', overwrite: 'auto' }));
  });
}

// the house: a click switches the lights; the signature: a click writes it again
{
  let lit = true;
  $('#house').addEventListener('click', () => {
    lit = !lit;
    gsap.to('#house .house__glow', { opacity: lit ? 0.42 : 0, duration: lit ? 0.9 : 0.4, ease: 'power2.out', stagger: lit ? 0.18 : 0 });
  });
  const sig = $('#foot-sig');
  sig.style.cursor = 'pointer';
  sig.addEventListener('click', () => {
    if (reduced) return;
    const paths = $$('path', sig);
    gsap.killTweensOf(paths);
    gsap.set(paths, { opacity: 0 });
    drawTimeline(paths.map((path, i) => ({ path, at: 0 })).map((p, i, all) => ({ ...p, at: (i / all.length) * 2.75 })), 1.7);
  });
}

/* ── go ────────────────────────────────────────────────────── */
function start() {
  if (skipIntro) {
    document.documentElement.classList.add('no-intro');
    if (!reduced) prepareHero();
    revealHero();
    return;
  }
  // the signature takes a couple of seconds to write: the painting is planned meanwhile
  setTimeout(prepareHero, 500);
  document.body.classList.add('is-locked');
  lenis?.stop();
  window.scrollTo(0, 0);
  playIntro({
    reveal() {
      document.body.classList.remove('is-locked');
      lenis?.start();
      // the frame opens now, on a bare canvas; the painting waits for the smoke to clear (`done`).
      // The smoke is drawn over the whole screen, and it and the painting together were more
      // than a graphics card could keep up with: the first seconds of the painting stuttered.
      revealHero(false);
      ScrollTrigger.refresh();
    },
    done: paintHero,
  });
}
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
(document.fonts?.ready ?? Promise.resolve()).then(() => ScrollTrigger.refresh());
start();
