// Deepy, the pixel whale from DSH-TUI. Frames are 42×30 palette-indexed pixels with their
// own durations, taken from the terminal asset pack; nothing is interpolated between them.
import core from './assets/deepy.json';

const [W, H] = core.size;
const PAL = Object.fromEntries(
  Object.entries(core.palette).map(([k, v]) => [k, [parseInt(v.slice(1, 3), 16), parseInt(v.slice(3, 5), 16), parseInt(v.slice(5, 7), 16)]]),
);

/** `data` defaults to the handful of animations the two scenes use; the full set loads later. */
export function createDeepy(canvas, initial = 'idle', data = core) {
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(W, H);
  let key = initial;
  let base = initial;
  let i = 0;
  let acc = 0;
  let last = 0;
  let raf = 0;
  let visible = false;

  const paint = () => {
    const r = data.animations[key][i].r;
    for (let p = 0; p < W * H; p++) {
      const c = PAL[r[p]];
      const o = p * 4;
      if (c) {
        img.data[o] = c[0];
        img.data[o + 1] = c[1];
        img.data[o + 2] = c[2];
        img.data[o + 3] = 255;
      } else img.data[o + 3] = 0;
    }
    ctx.putImageData(img, 0, 0);
  };

  const tick = (now) => {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(now - (last || now), 100);
    last = now;
    acc += dt;
    const frames = data.animations[key];
    if (acc < frames[i].d) return;
    acc = 0;
    i += 1;
    if (i >= frames.length) {
      i = 0;
      if (key !== base) key = base; // a one-shot finished: back to the resting loop
    }
    paint();
  };

  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    cancelAnimationFrame(raf);
    last = 0;
    if (visible) raf = requestAnimationFrame(tick);
  }).observe(canvas);

  paint();
  return {
    /** Switch the resting loop. */
    set(next) {
      if (base === next) return;
      base = next;
      key = next;
      i = 0;
      acc = 0;
      paint();
    },
    /** Play an animation once, then return to the resting loop. */
    once(k) {
      if (key === k) return;
      key = k;
      i = 0;
      acc = 0;
      paint();
    },
  };
}

// "DEEPSEEK HARNESS" as the TUI's launch banner draws it: tall block letters, lighter to the right.
const GLYPHS = {
  D: '111010011001100110011110',
  E: '111110001110100010001111',
  P: '111010011001111010001000',
  S: '011110000110000100011110',
  K: '100110101100110010101001',
  H: '100110011111100110011001',
  A: '011010011001111110011001',
  R: '111010011001111010101001',
  N: '100111011101101110111001',
};

export function drawBanner(canvas) {
  const rows = ['DEEPSEEK', 'HARNESS'];
  const w = 8 * 5 - 1;
  canvas.width = w;
  canvas.height = 13;
  const ctx = canvas.getContext('2d');
  rows.forEach((word, row) => {
    [...word].forEach((ch, n) => {
      const g = GLYPHS[ch];
      for (let y = 0; y < 6; y++)
        for (let x = 0; x < 4; x++) {
          if (g[y * 4 + x] !== '1') continue;
          const px = n * 5 + x;
          const k = px / (w - 1);
          const mix = (a, b) => Math.round(a + (b - a) * k * k);
          ctx.fillStyle = `rgb(${mix(96, 226)},${mix(132, 234)},${mix(232, 255)})`;
          ctx.fillRect(px, row * 7 + y, 1, 1);
        }
    });
  });
}
