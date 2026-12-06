import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { createDeepy, drawBanner } from './deepy.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

function beats(list, at) {
  const items = $$('li', list);
  let on = 0;
  return (time) => {
    let n = 0;
    at.forEach((t, i) => time >= t && (n = i));
    if (n === on) return;
    on = n;
    items.forEach((li, i) => li.classList.toggle('is-on', i === n));
  };
}

/** DSH Go: the conversation on the phone advances with the scroll. */
export function phoneScene({ reduced }) {
  const section = $('#go');
  const stage = $('.work__stage', section);
  const phone = $('#phone');
  const pet = createDeepy($('#p-pet'), 'idle');
  const send = $('#p-send');
  const hint = $('#p-hint');
  const stateEl = $('#p-state');
  const setBeat = beats($('#go-beats'), [0, 3.4, 6.6]);
  const bar = $('.work__progress b', section);

  const user = $('[data-p="user"]', section);
  const steps = $$('[data-p="step"]', section);
  const stepsBox = $('#p-steps');
  const done = $('[data-p="done"]', section);
  const ans = $$('[data-p="ans"]', section);
  const files = $('[data-p="files"]', section);

  if (reduced) {
    gsap.set(stepsBox, { display: 'none' });
    gsap.set(done, { height: 'auto' });
    return;
  }

  gsap.set([user, ...steps, ...ans, files], { opacity: 0 });
  gsap.set(done, { opacity: 0 });
  gsap.set(phone, { rotateX: 8, rotateY: -16, transformPerspective: 1600 });

  // arrives turned away, the way a product photo opens
  gsap.fromTo(
    phone,
    { yPercent: 23, rotateX: 26, rotateY: -38, rotateZ: 5, opacity: 0.2 },
    {
      yPercent: 0,
      rotateX: 8,
      rotateY: -16,
      rotateZ: 0,
      opacity: 1,
      ease: 'none',
      immediateRender: false,
      scrollTrigger: { trigger: stage, start: 'top bottom', end: 'top top', scrub: true },
    },
  );

  let busy = null;
  const setBusy = (b) => {
    if (b === busy) return;
    busy = b;
    send.classList.toggle('is-busy', b);
    hint.textContent = b ? '生成中 · 可直接插话' : '给 DSH 发消息…';
    stateEl.textContent = b ? '生成中' : '本机';
  };
  let mood = 'idle';
  const setMood = (m) => {
    if (m === mood) return;
    const prev = mood;
    mood = m;
    if (m === 'idle' && prev === 'typing') {
      pet.set('idle');
      pet.once('happy');
    } else pet.set(m);
  };

  // state that follows the playhead hangs off the timeline, not the trigger: with a
  // smoothed scrub the playhead keeps moving after the last scroll event
  const tl = gsap.timeline({
    defaults: { ease: 'power2.out' },
    onUpdate() {
      const t = tl.time();
      bar.style.transform = `scaleX(${tl.progress().toFixed(4)})`;
      setBeat(t);
      setBusy(t > 0.9 && t < 7.9);
      setMood(t > 0.9 && t < 7.9 ? 'typing' : 'idle');
    },
    scrollTrigger: { trigger: stage, start: 'top top', end: '+=280%', pin: true, scrub: 0.6 },
  });

  tl.to(phone, { rotateY: 12, rotateX: 3, duration: 10, ease: 'none' }, 0);
  tl.fromTo(phone, { '--glare': '100%' }, { '--glare': '0%', duration: 10, ease: 'none' }, 0);
  tl.fromTo(user, { opacity: 0, scale: 0.86, y: 14 }, { opacity: 1, scale: 1, y: 0, duration: 0.6 }, 0.3);
  steps.forEach((li, i) => tl.fromTo(li, { opacity: 0, x: -10 }, { opacity: 1, x: 0, duration: 0.5 }, 1.2 + i * 0.72));
  // the work folds away into one line, as it does in the app
  tl.to(stepsBox, { height: 0, opacity: 0, marginBottom: '-0.8em', duration: 0.6, ease: 'power2.inOut' }, 5.0);
  tl.to(done, { height: '1.5em', opacity: 1, duration: 0.6, ease: 'power2.inOut' }, 5.0);
  ans.forEach((el, i) => tl.fromTo(el, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.5 }, 5.6 + i * 0.36));
  tl.fromTo(files, { opacity: 0, y: 24, scale: 0.97 }, { opacity: 1, y: 0, scale: 1, duration: 0.7 }, 7.5);
  tl.to({}, { duration: 1.2 }, 8.8);
}

/** DSH-TUI: one session in the terminal, typed and answered as you scroll. */
export function terminalScene({ reduced }) {
  const section = $('#tui');
  const stage = $('.work__stage', section);
  const term = $('#term');
  const whale = createDeepy($('#t-whale'), 'idle');
  drawBanner($('#t-logo'));
  $('#t-whale').addEventListener('click', () => whale.once('tickle'));

  const typed = $('#t-typed');
  const text = typed.dataset.text;
  const setBeat = beats($('#tui-beats'), [0, 3.6, 6.8]);
  const bar = $('.work__progress b', section);
  const ctx = $('#t-ctx');
  const ctxN = $('#t-ctxn');
  const tpsN = $('#t-tpsn');
  const members = Object.fromEntries($$('.t-member', section).map((m) => [m.dataset.m, m]));
  const tasks = $$('#t-tasks li');
  const runN = $('#t-run');
  const idleN = $('#t-idle');
  const taskN = $('#t-task');

  if (reduced) {
    typed.textContent = text;
    return;
  }

  const blocks = [1, 2, 3, 4].map((n) => $(`[data-t="${n}"]`, section));
  const rows = (n) => $$('[data-t="d"]', blocks[n - 1]);
  gsap.set(blocks, { opacity: 0 });
  gsap.set($$('[data-t="d"]', section), { opacity: 0 });

  gsap.fromTo(
    term,
    { y: 120, rotateX: 16, scale: 0.88, opacity: 0.15, transformPerspective: 1800 },
    {
      y: 0,
      rotateX: 0,
      scale: 1,
      opacity: 1,
      ease: 'none',
      immediateRender: false,
      scrollTrigger: { trigger: stage, start: 'top bottom', end: 'top top', scrub: true },
    },
  );

  let shown = -1;
  let mood = '';
  const moodAt = (t) => (t < 0.2 ? 'idle' : t < 3.0 ? 'thinking' : t < 6.7 ? 'typing' : 'idle');
  const sync = (t) => {
    // typing: whole characters only, so it reads as keystrokes rather than a wipe
    const n = Math.round(gsap.utils.clamp(0, 1, (t - 0.2) / 2.0) * text.length);
    if (n !== shown) {
      shown = n;
      typed.textContent = text.slice(0, n);
    }
    const m = moodAt(t);
    if (m !== mood) {
      if (m === 'idle' && mood === 'typing') {
        whale.set('idle');
        whale.once('happy');
      } else whale.set(m);
      mood = m;
    }
    const run = { reviewer: t > 2.4 && t < 7.2, tester: t > 3.1 && t < 6.4, scribe: t > 6.6 && t < 8.4 };
    let running = 0;
    for (const [k, el] of Object.entries(members)) {
      el.classList.toggle('is-run', run[k]);
      $('em', el).textContent = run[k] ? '运行中' : '空闲';
      if (run[k]) running++;
    }
    runN.textContent = running;
    idleN.textContent = 3 - running;
    const doneAt = [4.9, 6.3, 7.2, 8.0, 8.5];
    const startAt = [2.4, 5.0, 2.6, 6.3, 6.6];
    let nDone = 0;
    tasks.forEach((li, i) => {
      const d = t >= doneAt[i];
      li.classList.toggle('is-done', d);
      li.classList.toggle('is-doing', !d && t >= startAt[i]);
      if (d) nDone++;
    });
    taskN.textContent = nDone;
    const live = t > 2.4 && t < 6.7;
    tpsN.textContent = live ? Math.round(58 + 10 * Math.sin(t * 5.1) + 6 * Math.sin(t * 13.7)) : t >= 6.7 ? 68 : 0;
    const c = 0.12 + gsap.utils.clamp(0, 1, (t - 2.2) / 5) * 0.2;
    ctx.style.transform = `scaleX(${c.toFixed(3)})`;
    ctxN.textContent = Math.round(c * 100);
    setBeat(t);
  };

  const tl = gsap.timeline({
    defaults: { ease: 'power2.out', duration: 0.35 },
    onUpdate() {
      bar.style.transform = `scaleX(${tl.progress().toFixed(4)})`;
      sync(tl.time());
    },
    scrollTrigger: { trigger: stage, start: 'top top', end: '+=280%', pin: true, scrub: 0.6 },
  });
  tl.to(blocks[0], { opacity: 1 }, 2.4);
  tl.to(blocks[1], { opacity: 1 }, 3.0);
  rows(2).forEach((el, i) => tl.to(el, { opacity: 1, duration: 0.2 }, 3.25 + i * 0.15));
  tl.to(blocks[2], { opacity: 1 }, 5.1);
  rows(3).forEach((el, i) => tl.to(el, { opacity: 1, duration: 0.2 }, 5.45 + i * 0.36));
  tl.to(blocks[3], { opacity: 1 }, 6.7);
  tl.to({}, { duration: 1.2 }, 8.8);
  sync(0);
}

export { ScrollTrigger };
