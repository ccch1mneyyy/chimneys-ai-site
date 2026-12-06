// Paints a photograph in oils, the way the Impressionists laid colour down. The canvas is toned
// first; a soft wash goes over it; then marks that get smaller pass by pass, each taking its
// colour from the photograph and wandering from it a little, running along edges where there are
// any and lying flat, like marks on water, where there are none; last, small touches that only
// go where the picture has an edge to find. The passes overlap, so the picture sharpens by
// degrees and never all at once.
//
// The paint has body. Every crisp stroke carries the marks of the bristles that drew it, a
// light along the edge that faces the lamp (upper left) and a shadow under the other.
//
// On the first screen this is how the photograph arrives: when the last stroke is down the
// painting is pulled out of focus and the photograph comes into focus in its place (see
// main.js). On the card (card.js) the painting is the picture, and stays.

const mulberry = (seed) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// Sizes are for a canvas 1600 wide. `layer` is which sheet the pass is painted on (0 the soft
// wash, 1 a little soft, 2 crisp); `from` and `to` are when it starts and ends, as parts of the
// whole; `wander` is how far a stroke's colour strays; `reach` how far apart the two points lie
// that its direction is read from (broad strokes follow the big shapes, small ones the fine).
const PASSES = [
  { n: 230, len: 240, wid: 124, layer: 0, from: 0.0, to: 0.12, wander: 0.12, reach: 6 },
  { n: 640, len: 118, wid: 48, layer: 1, from: 0.05, to: 0.23, wander: 0.14, reach: 4 },
  { n: 1300, len: 68, wid: 25, layer: 1, from: 0.15, to: 0.36, wander: 0.14, reach: 3 },
  { n: 2600, len: 42, wid: 13.5, layer: 2, from: 0.26, to: 0.52, wander: 0.13, reach: 3 },
  { n: 5000, len: 24, wid: 7.6, layer: 2, from: 0.4, to: 0.72, wander: 0.11, reach: 2 },
  { n: 5600, len: 14, wid: 4.4, layer: 2, from: 0.55, to: 0.92, wander: 0.08, reach: 1 },
  { n: 2600, len: 9.5, wid: 2.9, layer: 2, from: 0.7, to: 1.0, wander: 0.05, reach: 1, edges: true },
];
const TOTAL = PASSES.reduce((a, p) => a + p.n, 0);
const SHEETS = [0.1, 0.3, 1]; // how large each sheet is kept; the small ones come back up soft

/**
 * Loads the picture to sample from and returns a painter for `canvas`.
 * `width` is how many pixels wide the canvas is made (the strokes scale with it).
 */
export async function createPainter(canvas, src, { width = 1600 } = {}) {
  const img = new Image();
  img.src = src;
  await img.decode();
  const sw = 320;
  const sh = Math.round((img.height / img.width) * sw);
  const off = document.createElement('canvas');
  off.width = sw;
  off.height = sh;
  const octx = off.getContext('2d', { willReadFrequently: true });
  octx.drawImage(img, 0, 0, sw, sh);
  const px = octx.getImageData(0, 0, sw, sh).data;
  const lum = new Float32Array(sw * sh);
  const sum = [0, 0, 0];
  for (let i = 0; i < sw * sh; i++) {
    lum[i] = px[i * 4] * 0.3 + px[i * 4 + 1] * 0.59 + px[i * 4 + 2] * 0.11;
    for (let c = 0; c < 3; c++) sum[c] += px[i * 4 + c];
  }
  const ground = `rgb(${sum.map((v) => Math.round(v / (sw * sh))).join(',')})`;
  const at = (x, y) => lum[Math.min(sh - 1, Math.max(0, y)) * sw + Math.min(sw - 1, Math.max(0, x))];

  const W = width;
  const H = Math.round((sh / sw) * W);
  const unit = W / 1600;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const sheets = SHEETS.map((k) => {
    const c = document.createElement('canvas');
    c.width = Math.ceil(W * k);
    c.height = Math.ceil(H * k);
    const x = c.getContext('2d');
    x.scale(c.width / W, c.height / H);
    x.lineCap = 'round';
    return { c, x };
  });

  // where the last touches go: the strongest edges among a great many places tried
  const edgeSpots = (rnd, n) => {
    const tried = [];
    for (let i = 0; i < n * 3.4; i++) {
      const x = rnd() * W;
      const y = rnd() * H;
      const sx = Math.floor((x / W) * sw);
      const sy = Math.floor((y / H) * sh);
      tried.push([Math.hypot(at(sx + 1, sy) - at(sx - 1, sy), at(sx, sy + 1) - at(sx, sy - 1)), x, y]);
    }
    tried.sort((a, b) => b[0] - a[0]);
    const kept = tried.slice(0, n);
    for (let i = kept.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [kept[i], kept[j]] = [kept[j], kept[i]];
    }
    return kept;
  };

  const tone = (r, g, b, k, a) => `rgba(${Math.round(Math.min(255, r * k))},${Math.round(Math.min(255, g * k))},${Math.round(Math.min(255, b * k))},${a})`;

  const paint = (rnd, p, spot) => {
    const x = spot ? spot[1] : rnd() * W;
    const y = spot ? spot[2] : rnd() * H;
    const sx = Math.floor((x / W) * sw);
    const sy = Math.floor((y / H) * sh);
    const o = (sy * sw + sx) * 4;
    const gx = at(sx + p.reach, sy) - at(sx - p.reach, sy);
    const gy = at(sx, sy + p.reach) - at(sx, sy - p.reach);
    const edge = Math.hypot(gx, gy);
    const a = (edge > 9 ? Math.atan2(gy, gx) + Math.PI / 2 : 0) + (rnd() - 0.5) * (edge > 9 ? 0.45 : 0.32);
    const len = p.len * unit * (0.6 + rnd() * 0.8);
    const wid = p.wid * unit * (0.7 + rnd() * 0.6);
    const k = 1 + (rnd() - 0.5) * p.wander; // lighter or darker than the photograph
    const warm = (rnd() - 0.5) * p.wander * 150;
    const r = px[o] * k + warm;
    const g = px[o + 1] * k;
    const b = px[o + 2] * k - warm;
    const ux = Math.cos(a);
    const uy = Math.sin(a);
    const x0 = x - (ux * len) / 2;
    const y0 = y - (uy * len) / 2;
    const x1 = x + (ux * len) / 2;
    const y1 = y + (uy * len) / 2;
    const c = sheets[p.layer].x;
    c.strokeStyle = tone(r, g, b, 1, p.layer === 2 ? 0.9 : 0.94);
    c.lineWidth = wid;
    c.beginPath();
    c.moveTo(x0, y0);
    c.lineTo(x1, y1);
    c.stroke();
    if (p.layer !== 2 || wid < 2.2 * unit) return;
    // The stroke's own relief. (nx, ny) is across it, turned to the side the light comes from.
    let nx = -uy;
    let ny = ux;
    if (nx + ny > 0) {
      nx = -nx;
      ny = -ny;
    }
    const line = (d, w, style, trim = 0.08) => {
      c.strokeStyle = style;
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(x0 + ux * len * trim + nx * d, y0 + uy * len * trim + ny * d);
      c.lineTo(x1 - ux * len * trim + nx * d, y1 - uy * len * trim + ny * d);
      c.stroke();
    };
    // bristle marks: a few thin runs along the stroke, some lighter and some darker than it
    const hairs = wid > 9 * unit ? 4 : wid > 5 * unit ? 3 : 2;
    for (let h = 0; h < hairs; h++) {
      const d = ((h + 0.5) / hairs - 0.5) * wid * 0.72 + (rnd() - 0.5) * wid * 0.1;
      line(d, Math.max(0.6, wid / (hairs * 3.2)), tone(r, g, b, rnd() < 0.5 ? 1.13 : 0.88, 0.34), 0.04 + rnd() * 0.12);
    }
    // the lit edge and the shaded one: paint standing a little proud of the canvas
    line(wid * 0.4, Math.max(0.6, wid * 0.13), tone(r + 26, g + 24, b + 20, 1.12, 0.3));
    line(-wid * 0.42, Math.max(0.6, wid * 0.14), tone(r, g, b, 0.68, 0.3));
  };

  // the three sheets laid one on the other over the toned canvas
  const show = (toned) => {
    ctx.clearRect(0, 0, W, H);
    ctx.globalAlpha = toned;
    ctx.fillStyle = ground;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    for (const s of sheets) ctx.drawImage(s.c, 0, 0, W, H);
  };

  const begin = (seed) => {
    const rnd = mulberry(seed);
    for (const s of sheets) s.x.clearRect(0, 0, W, H);
    return PASSES.map((p) => ({ p, done: 0, rnd: mulberry(Math.floor(rnd() * 1e9)), spots: null }));
  };
  // brings every pass up to where it should be at `t` (0 to 1); returns how many strokes are down
  const advance = (work, t) => {
    let down = 0;
    for (const w of work) {
      const { p } = w;
      const part = Math.min(1, Math.max(0, (t - p.from) / (p.to - p.from)));
      const want = Math.round(p.n * part);
      if (p.edges && want > 0 && !w.spots) w.spots = edgeSpots(w.rnd, p.n);
      while (w.done < want) paint(w.rnd, p, w.spots?.[w.done]), w.done++;
      down += w.done;
    }
    return down;
  };

  return {
    /**
     * Paints the whole picture over `seconds`, reporting progress from 0 to 1. The pace is
     * tied to the clock rather than to frames, so a slow machine paints in bigger gulps
     * instead of taking longer.
     */
    play({ seconds = 5.2, seed = 7, onProgress } = {}) {
      return new Promise((resolve) => {
        const work = begin(seed);
        const t0 = performance.now();
        const frame = (now) => {
          const t = Math.min(1, (now - t0) / (seconds * 1000));
          const down = advance(work, t);
          show(Math.min(1, t / 0.07));
          onProgress?.(down / TOTAL);
          if (t < 1) requestAnimationFrame(frame);
          else resolve();
        };
        requestAnimationFrame(frame);
      });
    },
    /** The finished painting at once, for a still. */
    finish({ seed = 7 } = {}) {
      advance(begin(seed), 1);
      show(1);
    },
  };
}
