// Pictures built from flat pieces of colour, after the manner of paper cut-outs: a water lily,
// a rose, a branch of cherry blossom with a sparrow on it, a whale, and a line of hills at
// sunrise. Everything is generated here so the pieces can be counted, ordered and brought in
// one after another.

const C = {
  rose: ['#7f2f3f', '#a8485a', '#c97c7f', '#e3b0aa', '#f0d3cb'],
  leaf: ['#2c463d', '#48695a', '#7c9c84', '#a9bfa8'],
  lily: ['#b97886', '#d9a3a8', '#edcdc8', '#f6e6df'],
  water: ['#aabbd2', '#c9d5e3'],
  gold: '#d6ae63',
  bark: ['#3b302c', '#5c4b43'],
  blossom: ['#d992a0', '#ecc0c4', '#f6dedc'],
  bird: ['#5f4b40', '#9a7f6a', '#eadfce'],
  whale: ['#40599f', '#5b78c8', '#8aa2e2', '#e3eaf7'],
  far: ['#cdd5df', '#dbe1e8'],
  mid: ['#9fb0bf', '#b6c3ce'],
  sun: ['#e2814d', '#efa474'],
  cloth: ['#f6f1e7', '#d9d2c3'],
};

let order = 0;
const piece = (inner, cls = '') => `<g class="fl ${cls}" style="--i:${order++}">${inner}</g>`;
const poly = (pts, fill) => `<polygon points="${pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')}" fill="${fill}"/>`;
const turn = (cx, cy, deg) => {
  const r = (deg * Math.PI) / 180;
  return (x, y) => [cx + x * Math.cos(r) - y * Math.sin(r), cy + x * Math.sin(r) + y * Math.cos(r)];
};
/** A petal: a kite standing on its base point, cut down the middle into two tones. */
const petal = (cx, cy, len, wid, deg, c1, c2, belly = 0.45) => {
  const T = turn(cx, cy, deg);
  const b = T(0, 0);
  const tip = T(0, -len);
  return poly([b, T(-wid / 2, -len * belly), tip], c1) + poly([b, T(wid / 2, -len * belly), tip], c2);
};
/** A lily pad: a flat ellipse with a wedge cut out, lighter on its far half. */
const pad = (cx, cy, rx, ry, notch, c1, c2) => {
  const ring = (from, to) => {
    const pts = [[cx, cy]];
    for (let a = from; a <= to + 0.01; a += 20) pts.push([cx + rx * Math.cos((a * Math.PI) / 180), cy + ry * Math.sin((a * Math.PI) / 180)]);
    return pts;
  };
  return poly(ring(notch + 22, notch + 180), c1) + poly(ring(notch + 180, notch + 338), c2);
};
/** A disc as a many-sided polygon. */
const disc = (cx, cy, r, fill, n = 28) => poly(Array.from({ length: n }, (_, k) => [cx + r * Math.cos((k / n) * Math.PI * 2), cy + r * Math.sin((k / n) * Math.PI * 2)]), fill);

/* ── water lily ─────────────────────────────────────────── */
const lilyBloom = (cx, cy, k) => {
  const rows = [
    [[-74, 74, -46, 46, -18, 18], 74, 34, C.lily[0], C.lily[1]],
    [[-56, 56, -28, 28, 0], 58, 30, C.lily[1], C.lily[2]],
    [[-16, 16], 44, 24, C.lily[2], C.lily[3]],
  ];
  return rows.map(([angles, len, wid, c1, c2]) => angles.map((a) => petal(cx, cy, len * k, wid * k, a, c1, c2))).flat();
};

export function lily() {
  order = 0;
  let s = '';
  const waterY = 149;
  for (const [x, y, w] of [[18, 150, 70], [250, 164, 96], [120, 176, 54], [300, 138, 40], [36, 170, 30]]) s += piece(`<rect x="${x}" y="${y}" width="${w}" height="2.2" rx="1.1" fill="${C.water[0]}"/>`);
  // what the water gives back: the bloom again, flattened and faint
  s += piece(`<g opacity="0.17" transform="matrix(1 0 0 -0.42 0 ${waterY * 1.42})">${lilyBloom(176, 138, 1).join('')}</g>`);
  s += piece(pad(92, 150, 58, 15, 200, C.leaf[0], C.leaf[1]));
  s += piece(pad(262, 146, 46, 12, 320, C.leaf[1], C.leaf[2]));
  s += piece(pad(186, 160, 34, 9, 250, C.leaf[0], C.leaf[2]));
  s += piece(pad(322, 156, 22, 6, 160, C.leaf[2], C.leaf[3]));
  for (const p of lilyBloom(176, 138, 1)) s += piece(p);
  s += piece(poly([[167, 138], [176, 123], [185, 138]], C.gold));
  // a second, smaller bloom on the far pad, and a bud still closed
  s += piece(lilyBloom(266, 142, 0.42).join('') + poly([[262.5, 142], [266, 136], [269.5, 142]], C.gold));
  s += piece(petal(74, 140, 38, 20, -8, C.lily[0], C.lily[1]) + petal(74, 140, 30, 14, 10, C.lily[1], C.lily[2]));
  return `<svg class="flora flora--lily" viewBox="0 0 360 190" aria-hidden="true">${s}</svg>`;
}

/* ── whale: the animal both projects are named after, swimming under the water line ── */
export function whale() {
  order = 0;
  let s = '';
  const W = C.whale;
  s += piece(poly([[98, 30], [113, 16], [109, 29], [116, 41], [98, 35]], W[0])); // flukes
  s += piece(poly([[8, 31], [28, 15], [62, 10], [90, 20], [100, 32], [88, 44], [52, 49], [22, 45]], W[1])); // body
  s += piece(poly([[28, 15], [62, 10], [90, 20], [58, 23]], W[2])); // light on the back
  s += piece(poly([[22, 45], [52, 49], [88, 44], [70, 37], [34, 37]], W[3])); // belly
  s += piece(poly([[48, 41], [58, 54], [64, 41]], W[0])); // fin
  s += piece(poly([[24, 27], [28, 27], [28, 31], [24, 31]], '#1f2c55')); // eye
  s += `<g class="fl-spout">${[[30, 6, 2], [36, 1, 2.4], [24, 2, 1.8]].map(([x, y, r]) => disc(x, y, r, C.water[0], 10)).join('')}</g>`;
  return `<svg class="flora flora--whale" viewBox="0 -4 120 62" aria-hidden="true">${s}</svg>`;
}

/* ── rose ───────────────────────────────────────────────── */
export function rose() {
  order = 0;
  let s = '';
  const [cx, cy] = [112, 104];
  s += piece(poly([[108, 170], [116, 170], [124, 330], [115, 330]], C.leaf[0]));
  // thorns, a side shoot with a bud
  s += piece(poly([[112, 206], [104, 200], [112, 214]], C.leaf[0]) + poly([[120, 288], [128, 283], [120, 296]], C.leaf[0]));
  s += piece(poly([[117, 246], [120, 250], [158, 212], [155, 209]], C.leaf[0]));
  s += piece(petal(157, 211, 30, 16, 28, C.rose[0], C.rose[1]) + petal(157, 211, 24, 11, 46, C.rose[1], C.rose[2]) + petal(157, 211, 16, 12, 10, C.leaf[1], C.leaf[0]));
  s += piece(petal(114, 232, 76, 40, -58, C.leaf[0], C.leaf[1], 0.5));
  s += piece(petal(118, 268, 68, 36, 56, C.leaf[1], C.leaf[2], 0.5));
  s += piece(petal(116, 300, 46, 26, -64, C.leaf[1], C.leaf[2], 0.5));
  for (const a of [150, 180, 210]) s += piece(petal(cx, cy + 58, 34, 20, a, C.leaf[1], C.leaf[0]));
  // the bloom: rings of facets, each ring turned a little against the last
  const rings = [
    [84, 8, 0, [0, 1]],
    [68, 7, 24, [1, 2]],
    [52, 7, 50, [0, 2]],
    [37, 6, 12, [1, 3]],
    [23, 5, 40, [2, 3]],
    [11, 4, 10, [3, 4]],
  ];
  for (const [r, n, rot, tones] of rings) {
    let ring = '';
    for (let k = 0; k < n; k++) {
      const a0 = ((rot + (360 / n) * k) * Math.PI) / 180;
      const a1 = ((rot + (360 / n) * (k + 1)) * Math.PI) / 180;
      const wob = k % 2 ? 0.93 : 1.04;
      ring += poly([[cx, cy], [cx + r * wob * Math.cos(a0), cy + r * wob * Math.sin(a0)], [cx + r * Math.cos(a1), cy + r * Math.sin(a1)]], C.rose[tones[k % 2]]);
    }
    s += piece(ring);
  }
  return `<svg class="flora flora--rose" viewBox="0 0 224 334" aria-hidden="true">${s}</svg>`;
}

/* ── cherry blossom, with a sparrow ─────────────────────── */
export function blossom() {
  order = 0;
  let s = '';
  // the branch comes in from the top right and thins as it goes
  s += piece(poly([[440, 6], [440, 22], [300, 78], [296, 66]], C.bark[0]));
  s += piece(poly([[300, 78], [296, 66], [176, 60], [178, 70]], C.bark[1]));
  s += piece(poly([[178, 70], [176, 60], [70, 112], [74, 118]], C.bark[0]));
  s += piece(poly([[258, 68], [264, 72], [228, 132], [224, 130]], C.bark[1]));
  s += piece(poly([[352, 50], [358, 46], [384, 104], [380, 106]], C.bark[1]));
  s += piece(poly([[134, 84], [138, 88], [108, 150], [105, 148]], C.bark[1]));
  const flower = (x, y, r, rot) => {
    let f = '';
    for (let k = 0; k < 5; k++) f += petal(x, y, r, r * 0.95, rot + 72 * k, C.blossom[k % 2 ? 1 : 2], C.blossom[k % 2 ? 0 : 1], 0.62);
    return f + poly([[x - 3, y - 3], [x + 3, y - 3], [x + 3, y + 3], [x - 3, y + 3]], C.gold);
  };
  for (const [x, y, r, rot] of [[296, 62, 24, 10], [224, 134, 21, 40], [176, 56, 19, 0], [116, 92, 22, 24], [382, 108, 20, 60], [70, 118, 17, 12], [338, 40, 15, 30], [106, 152, 18, 50], [408, 30, 14, 0]]) s += piece(flower(x, y, r, rot));
  for (const [x, y] of [[250, 96], [150, 72], [316, 92], [96, 104], [128, 128], [366, 76]]) s += piece(petal(x, y, 13, 10, 20, C.blossom[0], C.blossom[1], 0.6));
  // a sparrow on the middle of the branch
  const B = C.bird;
  s += piece(
    poly([[212, 54], [196, 48], [200, 58]], B[0]) + // tail
      poly([[210, 56], [232, 46], [244, 56], [226, 66]], B[1]) + // body
      poly([[218, 60], [240, 58], [228, 66]], B[2]) + // belly
      poly([[216, 54], [232, 50], [226, 61]], B[0]) + // wing
      poly([[234, 42], [244, 43], [246, 52], [236, 52]], B[1]) + // head
      poly([[244, 45], [251, 47], [244, 49]], C.gold) + // beak
      poly([[239, 45], [241, 45], [241, 47], [239, 47]], '#1f1a17') + // eye
      poly([[224, 65], [225, 65], [225, 71], [224, 71]], B[0]) +
      poly([[230, 65], [231, 65], [231, 71], [230, 71]], B[0]),
    'fl-bird',
  );
  // petals that have let go
  let fall = '';
  for (const [x, y, d, t] of [[210, 170, 0, 9], [130, 150, 2.4, 11], [300, 150, 4.8, 10], [180, 120, 6.2, 12], [70, 160, 1.2, 13], [350, 130, 3.6, 12]]) {
    fall += `<g class="fl-fall" style="--d:${d}s;--t:${t}s" transform="translate(${x} ${y})">${petal(0, 0, 13, 11, 30, C.blossom[1], C.blossom[0], 0.6)}</g>`;
  }
  return `<svg class="flora flora--blossom" viewBox="0 0 440 300" aria-hidden="true">${s}${fall}</svg>`;
}

/* ── hills at sunrise, with a figure under a parasol ────── */
export function ridge() {
  order = 0;
  let s = '';
  const line = (pts, fill) => poly([...pts, [1440, 300], [0, 300]], fill);
  // the sun is its own layer: main.js lifts it over the far ridge as the page reaches its end
  const sun = `<g class="fl-sun">${disc(1010, 168, 50, C.sun[1], 36)}${disc(1010, 168, 38, C.sun[0], 32)}</g>`;
  // thin bars of cloud that catch the light
  let clouds = '';
  for (const [x, y, w, c] of [[880, 118, 120, C.blossom[1]], [1040, 98, 170, C.blossom[2]], [960, 140, 70, C.sun[1]], [1150, 132, 90, C.blossom[1]], [300, 96, 140, C.far[1]], [470, 122, 80, C.far[0]]]) {
    clouds += piece(`<rect x="${x}" y="${y}" width="${w}" height="3.4" rx="1.7" fill="${c}"/>`);
  }
  const far = [[0, 212], [110, 172], [250, 202], [380, 150], [520, 198], [660, 160], [800, 206], [940, 178], [1090, 202], [1230, 158], [1340, 190], [1440, 176]];
  const mid = [[0, 242], [160, 198], [300, 234], [470, 190], [640, 240], [820, 214], [1000, 246], [1180, 206], [1320, 238], [1440, 216]];
  const near = [[0, 272], [200, 240], [420, 264], [640, 246], [860, 272], [1100, 250], [1300, 270], [1440, 256]];
  s += clouds;
  s += sun;
  s += piece(line(far, C.far[0]));
  // the lit side of each far peak
  s += piece([[250, 202, 380, 150, 420, 300], [520, 198, 660, 160, 700, 300], [1090, 202, 1230, 158, 1270, 300]].map(([a, b, c, d, e, f]) => poly([[a, b], [c, d], [e, f], [a, f]], C.far[1])).join(''));
  s += piece(`<rect x="0" y="206" width="1440" height="16" fill="#f3f1ec" opacity="0.55"/>`); // mist lying in the valley
  s += piece(line(mid, C.mid[0]));
  s += piece([[0, 242, 160, 198, 210, 300], [300, 234, 470, 190, 520, 300], [1000, 246, 1180, 206, 1230, 300]].map(([a, b, c, d, e, f]) => poly([[a, b], [c, d], [e, f], [a, f]], C.mid[1])).join(''));
  s += piece(line(near, C.leaf[1]));
  s += piece([[0, 272, 200, 240, 260, 300], [420, 264, 640, 246, 700, 300], [860, 272, 1100, 250, 1160, 300]].map(([a, b, c, d, e, f]) => poly([[a, b], [c, d], [e, f], [a, f]], C.leaf[2])).join(''));
  // pines on the right-hand rise
  for (const [x, y, k] of [[1150, 252, 1], [1178, 254, 0.75], [1124, 254, 0.6]]) {
    s += piece(poly([[x, y - 46 * k], [x - 13 * k, y - 14 * k], [x + 13 * k, y - 14 * k]], C.leaf[0]) + poly([[x, y - 30 * k], [x - 17 * k, y + 2 * k], [x + 17 * k, y + 2 * k]], C.leaf[0]) + poly([[x - 1.6, y], [x + 1.6, y], [x + 1.6, y + 8], [x - 1.6, y + 8]], C.bark[0]));
  }
  // a figure on the near hill, in white, under a green parasol
  const [fx, fy] = [318, 252];
  let fig = '';
  fig += poly([[fx - 9, fy], [fx + 10, fy], [fx + 4, fy - 26], [fx - 3, fy - 26]], C.cloth[0]); // skirt
  fig += poly([[fx + 2, fy], [fx + 10, fy], [fx + 4, fy - 26]], C.cloth[1]); // its shaded side
  fig += poly([[fx - 3, fy - 26], [fx + 4, fy - 26], [fx + 3, fy - 38], [fx - 2, fy - 38]], C.cloth[0]); // bodice
  fig += poly([[fx - 3, fy - 30], [fx - 16, fy - 24], [fx - 14, fy - 21], [fx - 2, fy - 26]], C.blossom[2]); // scarf, blown back
  fig += disc(fx + 0.5, fy - 42, 4, '#e3c3a2', 10); // head
  fig += poly([[fx - 5, fy - 44], [fx + 6, fy - 44], [fx + 3, fy - 48], [fx - 2, fy - 48]], C.bird[0]); // hat
  fig += poly([[fx + 3, fy - 34], [fx + 4.2, fy - 34], [fx + 15.2, fy - 56], [fx + 14, fy - 56]], C.bark[0]); // parasol stick
  const fan = [];
  for (let k = 0; k <= 6; k++) fan.push([fx + 15 + 22 * Math.cos(Math.PI + (k / 6) * Math.PI), fy - 56 + 12 * Math.sin(Math.PI + (k / 6) * Math.PI)]);
  for (let k = 0; k < 6; k++) fig += poly([[fx + 15, fy - 55], fan[k], fan[k + 1]], C.leaf[k % 2 ? 2 : 3]);
  s += piece(fig);
  // birds, far off
  let birds = '';
  for (const [x, y, k, d] of [[700, 96, 1, 0], [736, 84, 0.8, 0.7], [668, 110, 0.7, 1.3]]) {
    birds += `<g class="fl-wing" style="--d:${d}s">${poly([[x - 9 * k, y - 4 * k], [x, y], [x + 9 * k, y - 4 * k], [x, y + 2 * k]], '#6c7a88')}</g>`;
  }
  return `<svg class="flora flora--ridge" viewBox="0 60 1440 240" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${s}${birds}</svg>`;
}
