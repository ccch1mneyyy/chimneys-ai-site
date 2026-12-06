import gsap from 'gsap';
import { signature } from './signature.js';
import { createSmoke } from './smoke.js';

/**
 * Fill an <svg> with the signature. It comes as pieces of ink in the order the pen laid them
 * down, so writing it is a matter of letting each piece appear at its own moment.
 */
export function buildSignature(svg) {
  svg.setAttribute('viewBox', `0 0 ${signature.w} ${signature.h}`);
  const ns = 'http://www.w3.org/2000/svg';
  return signature.frames.map(([at, d]) => {
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', d);
    path.style.opacity = 0;
    svg.appendChild(path);
    return { path, at };
  });
}

/** Timeline that writes the signature at the pace it was signed, scaled to `total` seconds. */
export function drawTimeline(parts, total = 2.3) {
  const k = total / signature.end;
  const tl = gsap.timeline();
  for (const { path, at } of parts) tl.to(path, { opacity: 1, duration: 0.09, ease: 'none' }, at * k);
  return tl;
}

/**
 * Plays the opening: write the name, let it turn to smoke, hand over to the page.
 * `reveal` is called as the smoke starts to lift so the page arrives underneath it.
 */
export function playIntro({ reveal, done }) {
  const root = document.getElementById('intro');
  const svg = document.getElementById('intro-sig');
  const canvas = document.getElementById('smoke');
  const count = document.getElementById('intro-count');
  const parts = buildSignature(svg);
  const smoke = createSmoke(canvas);
  // while the signature is written the shader is compiled and warmed, out of sight
  smoke?.ready().then((ok) => ok && requestAnimationFrame(() => smoke.warm(svg, signature.frames)));
  const seen = sessionStorage.getItem('intro-seen') === '1';
  sessionStorage.setItem('intro-seen', '1');

  const toSmoke = () => {
    // (no shader after all: the writing simply fades, as its own tween is already doing)
    if (!smoke.capture(svg, signature.frames)) return;
    smoke.render(0);
    canvas.style.display = 'block';
  };

  // ?smoke=0.4 holds one frame of the smoke, for looking at it closely
  const still = new URLSearchParams(location.search).get('smoke');
  if (still && smoke) {
    requestAnimationFrame(() => {
      toSmoke();
      smoke.render(Number(still));
    });
    return null;
  }

  const state = { n: 0, t: 0 };
  const tl = gsap.timeline({
    delay: 0.35,
    onComplete() {
      root.remove();
      canvas.remove();
      smoke?.destroy();
      done?.();
    },
  });

  const draw = drawTimeline(parts, 2.3);
  tl.add(draw, 0);
  tl.to(
    state,
    {
      n: 100,
      duration: draw.duration(),
      ease: 'none',
      onUpdate: () => (count.textContent = String(Math.round(state.n)).padStart(3, '0')),
    },
    0,
  );
  tl.addLabel('lift', '>+0.5');
  tl.to(root.querySelectorAll('.intro__meta'), { opacity: 0, duration: 0.5, ease: 'power2.out' }, 'lift-=0.2');

  if (smoke) {
    // the crisp ink gives way to the smoke over a few frames rather than switching
    tl.call(toSmoke, null, 'lift');
    tl.to(svg, { opacity: 0, duration: 0.22, ease: 'none' }, 'lift');
    tl.to(state, { t: 1, duration: 2.7, ease: 'none', onUpdate: () => smoke.render(state.t) }, 'lift');
  } else {
    tl.to(svg, { opacity: 0, y: -24, filter: 'blur(10px)', duration: 1.2, ease: 'power2.out' }, 'lift');
  }
  tl.to(root, { backgroundColor: 'rgba(243,241,236,0)', duration: 1.1, ease: 'power2.inOut' }, 'lift+=0.15');
  tl.call(() => reveal?.(), null, 'lift+=0.55');
  tl.set(root, { pointerEvents: 'none' }, 'lift+=0.6');

  if (seen) tl.timeScale(1.5);
  const hurry = () => tl.timeScale(3.2);
  for (const ev of ['pointerdown', 'keydown', 'wheel', 'touchstart']) {
    window.addEventListener(ev, hurry, { once: true, passive: true });
  }
  return tl;
}
