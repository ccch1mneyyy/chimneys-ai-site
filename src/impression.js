// Paints a photograph in oils.
//
// How it decides where to paint is the old painterly-rendering idea (Hertzmann, 1998): work from
// a big brush down to a small one, and at each size look at where the canvas is still furthest
// from the photograph and put the strokes there. So the sky gets a quiet wash and is left alone,
// and the small brushes spend themselves on the figure, the pavilion and the far shore, which is
// how a person would paint it.
//
// It begins quietly: a toned canvas, then a wash of short level strokes that come up slowly and
// out of focus. The picture gathers itself before anything in it is sharp. Only the brushes after
// the wash are brushes in earnest: each of their strokes follows the edge it finds, is drawn as a
// body with a row of bristles over it (each a slightly different mix of the colour, each starting
// and lifting at its own place, so a stroke's ends are ragged), and leaves its thickness in a
// second picture, which a small shader lights from the upper left over the weave of the canvas.
// Without WebGL the colour is shown as it is.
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

// The plan is worked out on a picture PLAN_W wide. For each brush: its radius there; the most
// strokes it may make; how wrong (0–441, distance in colour) a patch must be before it gets one;
// the fewest and most steps a stroke takes (a step is one radius long); and its share of the time.
const PLAN_W = 480;
//
// The picture is begun quietly. The three big brushes lay a wash: their strokes are short, nearly
// level and nearly straight (`bend` is how far a stroke may lean toward the edge it finds), they
// come up slowly instead of landing, and they are kept on small sheets (`soft` says which) that
// come back up out of focus, so nothing in the first seconds has a hard edge or a ridge. Bristles,
// curves and the thickness of paint belong to the brushes after them. The first of those goes
// over the whole canvas (cover: its strokes are spaced that many radii apart), so that when the
// picture is done there is brushwork everywhere and none of the wash is left showing out of focus.
const BRUSHES = [
  { r: 20, cap: 240, tol: 0, steps: [2, 4], time: 0.15, soft: 0, bend: 0.18 },
  { r: 10.5, cap: 760, tol: 9, steps: [2, 5], time: 0.14, soft: 1, bend: 0.28 },
  { r: 5.8, cap: 1700, tol: 12, steps: [2, 6], time: 0.14, soft: 2, bend: 0.42 },
  { r: 3.3, cap: 3800, tol: 0, steps: [3, 7], time: 0.2, bend: 0.62, cover: 1.55 },
  { r: 1.9, cap: 3400, tol: 15, steps: [3, 9], time: 0.15, bend: 0.7 },
  { r: 1.15, cap: 3200, tol: 17, steps: [2, 9], time: 0.13, bend: 0.7 },
  { r: 0.72, cap: 2000, tol: 20, steps: [2, 8], time: 0.1, bend: 0.7 },
];
const SOFT = [0.1, 0.25, 0.5]; // how large the wash's sheets are kept

const VERT = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
const FRAG = `precision mediump float;
varying vec2 v;
uniform sampler2D uW, uC, uH;
uniform vec2 uPx, uRes;
uniform float uFade;
// how thick the paint lies here, with the weave of the canvas showing through under it
float height(vec2 q){
  vec2 w = q * uRes * 0.62;
  return texture2D(uH, q).r + 0.003 * sin(w.x) * sin(w.y);
}
void main(){
  // the wash (kept small, so it comes up soft) with the crisp strokes laid over it
  vec4 c = texture2D(uC, v);
  vec3 col = c.rgb + texture2D(uW, v).rgb * (1. - c.a);
  float hx = height(v + vec2(uPx.x, 0.)) - height(v - vec2(uPx.x, 0.));
  float hy = height(v + vec2(0., uPx.y)) - height(v - vec2(0., uPx.y));
  vec3 n = normalize(vec3(-hx * 1.15, -hy * 1.15, 1.));
  vec3 l = normalize(vec3(-0.55, 0.62, 0.62));
  vec3 h = normalize(l + vec3(0., 0., 1.));
  float shade = clamp(1. + (dot(n, l) - l.z) * 0.72, 0.6, 1.45);
  float shine = max(0., pow(max(dot(n, h), 0.), 42.) - pow(h.z, 42.)) * 0.24;
  gl_FragColor = vec4(col * shade + vec3(1., 0.97, 0.92) * shine * c.a, 1.) * uFade;
}`;

/**
 * Loads the picture to sample from and returns a painter for `canvas`.
 * `width` is how many pixels wide the canvas is made (the strokes scale with it).
 */
export async function createPainter(canvas, src, { width = 1600 } = {}) {
  const img = new Image();
  img.src = src;
  await img.decode();
  const pw = PLAN_W;
  const ph = Math.round((img.height / img.width) * pw);
  const W = width;
  const H = Math.round((ph / pw) * W);
  const K = W / pw;
  canvas.width = W;
  canvas.height = H;

  const sheet = (w, h, scale = 1) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const x = c.getContext('2d', { willReadFrequently: scale === 0 });
    if (scale > 0) x.scale(scale, scale);
    x.lineCap = 'round';
    x.lineJoin = 'round';
    return { c, x };
  };
  // the wash on its small sheets and gathered at half size over the toned canvas; the crisp strokes;
  // the paint's thickness. The shader puts them together, so no full-size picture is ever redrawn here.
  const wash = SOFT.map((k) => sheet(Math.ceil(W * k), Math.ceil(H * k), k));
  const half = sheet(Math.ceil(W / 2), Math.ceil(H / 2), 0.5);
  const crisp = sheet(W, H, 1);
  const relief = sheet(Math.ceil(W / 2), Math.ceil(H / 2), 0.5);
  // which of them have changed since they were last sent to the shader
  const stale = { wash: true, crisp: true, relief: true };

  // ── what is shown: colour and relief through the lighting shader, or the colour alone ──
  let gl = null;
  let flat = null;
  try {
    gl = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false });
  } catch {}
  let uFade = null;
  let texW = null;
  let texC = null;
  let texH = null;
  if (gl) {
    const sh = (type, text) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, text);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    const tex = (unit) => {
      const t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
      for (const [k, val] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, val);
      return t;
    };
    texC = tex(0);
    texH = tex(1);
    texW = tex(2);
    gl.uniform1i(gl.getUniformLocation(prog, 'uC'), 0);
    gl.uniform1i(gl.getUniformLocation(prog, 'uH'), 1);
    gl.uniform1i(gl.getUniformLocation(prog, 'uW'), 2);
    gl.uniform2f(gl.getUniformLocation(prog, 'uPx'), 1 / relief.c.width, 1 / relief.c.height);
    gl.uniform2f(gl.getUniformLocation(prog, 'uRes'), W, H);
    uFade = gl.getUniformLocation(prog, 'uFade');
    gl.viewport(0, 0, W, H);
  } else flat = canvas.getContext('2d');

  // Only what has changed is sent again: the wash stops changing a third of the way in, and from
  // then on a frame costs the crisp sheet and the relief, nothing more.
  const send = (unit, t, c) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
  };
  const show = (fade) => {
    if (!gl) {
      flat.clearRect(0, 0, W, H);
      flat.globalAlpha = fade;
      flat.imageSmoothingEnabled = true;
      flat.drawImage(half.c, 0, 0, W, H);
      flat.drawImage(crisp.c, 0, 0);
      stale.wash = stale.crisp = stale.relief = false;
      return;
    }
    if (stale.wash) send(2, texW, half.c);
    if (stale.crisp) send(0, texC, crisp.c);
    if (stale.relief) send(1, texH, relief.c);
    stale.wash = stale.crisp = stale.relief = false;
    gl.uniform1f(uFade, fade);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  // ── the photograph as each brush sees it: the bigger the brush, the less detail ──
  const scratch = sheet(pw, ph, 0);
  const seen = (r) => {
    const x = scratch.x;
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.imageSmoothingEnabled = true;
    x.imageSmoothingQuality = 'high';
    if (r < 1.4) x.drawImage(img, 0, 0, pw, ph);
    else {
      const sw = Math.max(6, Math.round(pw / (r * 0.85)));
      const sh = Math.max(4, Math.round(ph / (r * 0.85)));
      const small = sheet(sw, sh, 0);
      small.x.imageSmoothingQuality = 'high';
      small.x.drawImage(img, 0, 0, sw, sh);
      x.drawImage(small.c, 0, 0, pw, ph);
    }
    const data = x.getImageData(0, 0, pw, ph).data;
    const lum = new Float32Array(pw * ph);
    for (let i = 0; i < pw * ph; i++) lum[i] = data[i * 4] * 0.3 + data[i * 4 + 1] * 0.59 + data[i * 4 + 2] * 0.11;
    return { data, lum };
  };

  // ── the plan: every stroke, in the order it will be painted ──
  const plan = async (seed) => {
    const rnd = mulberry(seed);
    const sim = sheet(pw, ph, 0);
    sim.x.lineCap = 'round';
    sim.x.lineJoin = 'round';
    const first = seen(BRUSHES[0].r * 2.4).data;
    const sum = [0, 0, 0];
    for (let i = 0; i < pw * ph; i++) for (let c = 0; c < 3; c++) sum[c] += first[i * 4 + c];
    const ground = sum.map((v) => Math.round(v / (pw * ph)));
    sim.x.fillStyle = `rgb(${ground})`;
    sim.x.fillRect(0, 0, pw, ph);
    const strokes = [];
    let clock = 0;
    // The page gets its turn every few milliseconds: the plan is worked out in the gaps between
    // frames, never in a piece long enough to hold one up (the opening is being drawn meanwhile).
    const pause = () => new Promise((r) => (typeof requestIdleCallback === 'function' ? requestIdleCallback(r, { timeout: 120 }) : setTimeout(r)));
    let since = performance.now();
    for (const [bi, B] of BRUSHES.entries()) {
      const ref = seen(B.r);
      const cur = sim.x.getImageData(0, 0, pw, ph).data;
      const off = (x, y) => (Math.min(ph - 1, Math.max(0, Math.round(y))) * pw + Math.min(pw - 1, Math.max(0, Math.round(x)))) * 4;
      const dist = (a, i, b, j) => Math.hypot(a[i] - b[j], a[i + 1] - b[j + 1], a[i + 2] - b[j + 2]);
      const L = (x, y) => ref.lum[off(x, y) / 4];
      // where this brush is wanted: in each patch its own size, the spot furthest from the photograph
      const grid = Math.max(1, Math.round(B.r * (B.cover ?? 1)));
      const wanted = [];
      for (let gy = 0; gy < ph; gy += grid) {
        for (let gx = 0; gx < pw; gx += grid) {
          let total = 0;
          let count = 0;
          let worst = -1;
          let wx = gx;
          let wy = gy;
          for (let y = gy; y < Math.min(ph, gy + grid); y++) {
            for (let x = gx; x < Math.min(pw, gx + grid); x++) {
              const i = (y * pw + x) * 4;
              const d = dist(cur, i, ref.data, i);
              total += d;
              count++;
              if (d > worst) (worst = d), (wx = x), (wy = y);
            }
          }
          // the first brush covers the canvas whatever it finds, from somewhere in each patch; so
          // does the first crisp one (cover), or the wash would be left showing, soft, between strokes
          if (bi === 0 || B.cover) wanted.push([rnd(), gx + rnd() * grid, gy + rnd() * grid]);
          else if (total / count > B.tol) wanted.push([total / count, wx, wy]);
        }
      }
      wanted.sort((a, b) => b[0] - a[0]);
      const chosen = wanted.slice(0, B.cap);
      for (let i = chosen.length - 1; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        [chosen[i], chosen[j]] = [chosen[j], chosen[i]];
      }
      const step = Math.max(B.r, 1.3);
      const reach = Math.max(1, Math.round(B.r * 0.5));
      const made = [];
      await pause();
      since = performance.now();
      for (const [, sx, sy] of chosen) {
        if (performance.now() - since > 4) {
          await pause();
          since = performance.now();
        }
        let x = sx;
        let y = sy;
        const o = off(x, y);
        // the colour on the brush: the photograph's here, mixed a little warm or cool, light or dark
        // (the wash hardly strays at all, or it would come out patchy)
        const quiet = B.soft !== undefined;
        const k = 1 + (rnd() - 0.5) * (quiet ? 0.05 : B.cover ? 0.075 : 0.12);
        const warm = (rnd() - 0.5) * (quiet ? 5 : B.cover ? 9 : 14);
        const rgb = [ref.data[o] * k + warm, ref.data[o + 1] * k, ref.data[o + 2] * k - warm];
        const pts = [[x, y]];
        let dx = 0;
        let dy = 0;
        const tilt = (rnd() - 0.5) * 0.2;
        const turn = rnd() < 0.5 ? 1 : -1;
        for (let s = 1; s <= B.steps[1]; s++) {
          const i = off(x, y);
          // stop once the canvas here is already nearer the photograph than this colour would be
          if (s > B.steps[0] && dist(ref.data, i, cur, i) < Math.hypot(ref.data[i] - rgb[0], ref.data[i + 1] - rgb[1], ref.data[i + 2] - rgb[2])) break;
          const gx = L(x + reach, y) - L(x - reach, y);
          const gy = L(x, y + reach) - L(x, y - reach);
          const mag = Math.hypot(gx, gy);
          let nx;
          let ny;
          if (mag < 4.6) {
            // nothing to follow: keep going as it was, or lie nearly level
            if (s > B.steps[0] + 1) break;
            nx = dx || Math.cos(tilt) * turn;
            ny = dy || Math.sin(tilt) * turn;
          } else {
            // along the edge, but only as far as this brush bends: the rest of the way it lies level
            const ex = (-gy / mag) * turn;
            const ey = (gx / mag) * turn;
            nx = ex * B.bend + Math.cos(tilt) * (ex < 0 ? -1 : 1) * (1 - B.bend);
            ny = ey * B.bend + Math.sin(tilt) * (1 - B.bend);
            if (dx * nx + dy * ny < 0) (nx = -nx), (ny = -ny);
            if (dx || dy) {
              // a brush doesn't turn on the spot
              nx = nx * 0.6 + dx * 0.4;
              ny = ny * 0.6 + dy * 0.4;
            }
            const m = Math.hypot(nx, ny) || 1;
            nx /= m;
            ny /= m;
          }
          x += nx * step;
          y += ny * step;
          if (x < -B.r || y < -B.r || x > pw + B.r || y > ph + B.r) break;
          pts.push([x, y]);
          dx = nx;
          dy = ny;
        }
        if (pts.length < 2) pts.push([x + Math.cos(tilt) * step, y + Math.sin(tilt) * step]);
        sim.x.strokeStyle = `rgb(${rgb.map((v) => Math.round(Math.max(0, Math.min(255, v))))})`;
        sim.x.lineWidth = B.r * 2;
        sim.x.beginPath();
        sim.x.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) sim.x.lineTo(pts[i][0], pts[i][1]);
        sim.x.stroke();
        made.push({ brush: bi, r: B.r, soft: B.soft, pts, rgb, seed: Math.floor(rnd() * 1e9) });
      }
      // when each goes down: evenly through this brush's share of the time, then shaken a little
      // so that one brush is taken up before the last is quite put down
      for (const [i, s] of made.entries()) s.at = clock + (B.time * (i + rnd())) / made.length + (rnd() - 0.5) * 0.035;
      clock += B.time;
      strokes.push(...made);
      await pause();
      since = performance.now();
    }
    for (const s of strokes) s.at = Math.min(1, Math.max(0, s.at / clock));
    strokes.sort((a, b) => a.at - b.at);
    return { ground, strokes };
  };

  // ── putting a stroke down ──
  const shade = (rgb, k, a) => `rgba(${Math.round(Math.max(0, Math.min(255, rgb[0] * k)))},${Math.round(Math.max(0, Math.min(255, rgb[1] * k)))},${Math.round(Math.max(0, Math.min(255, rgb[2] * k)))},${a})`;
  // A stroke of the wash: the colour and nothing else, on its small sheet. `alpha` is how much of
  // it goes down this time; it is laid a little at a time, so it comes up rather than lands.
  const tint = (S, alpha) => {
    const c = wash[S.soft].x;
    c.strokeStyle = shade(S.rgb, 1, alpha);
    c.lineWidth = S.r * K * 2;
    c.beginPath();
    c.moveTo(S.pts[0][0] * K, S.pts[0][1] * K);
    for (let i = 1; i < S.pts.length; i++) c.lineTo(S.pts[i][0] * K, S.pts[i][1] * K);
    c.stroke();
  };
  // A crisp stroke: a body, and a row of bristles over it.
  //
  // This is where the time goes, so it is kept lean. Paths are straight from point to point (the
  // points are already close together); small strokes get two bristles, the smallest none; and
  // only the two larger crisp brushes leave furrows in the relief, since a furrow thinner than the
  // relief's own pixels would not show.
  const run = (c, P, N, a, b, d) => {
    c.beginPath();
    c.moveTo(P[a][0] + N[a][0] * d, P[a][1] + N[a][1] * d);
    for (let i = a + 1; i <= b; i++) c.lineTo(P[i][0] + N[i][0] * d, P[i][1] + N[i][1] * d);
    c.stroke();
  };
  const lay = (S) => {
    const rnd = mulberry(S.seed);
    const R = S.r * K;
    // the path at the canvas's size, with a point between every two so that bristles can start and stop along it
    const P = [];
    for (let i = 0; i < S.pts.length; i++) {
      const [x, y] = S.pts[i];
      if (i) P.push([((S.pts[i - 1][0] + x) / 2) * K, ((S.pts[i - 1][1] + y) / 2) * K]);
      P.push([x * K, y * K]);
    }
    const last = P.length - 1;
    const N = P.map((_, i) => {
      const a = P[Math.max(0, i - 1)];
      const b = P[Math.min(last, i + 1)];
      const m = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [-(b[1] - a[1]) / m, (b[0] - a[0]) / m];
    });
    const c = crisp.x;
    const h = relief.x;
    stale.crisp = stale.relief = true;
    // the body: the colour laid in, and the relief under it levelled
    // (a little short at both ends: the bristles run on past it and make the ragged ends)
    const tiny = R < 1.6;
    const [b0, b1] = !tiny && last >= 4 ? [1, last - 1] : [0, last];
    c.strokeStyle = shade(S.rgb, 1, 0.88);
    c.lineWidth = R * 2;
    run(c, P, N, b0, b1, 0);
    h.strokeStyle = 'rgb(104,104,104)';
    h.lineWidth = R * 2;
    run(h, P, N, b0, b1, 0);
    if (tiny) return;
    const furrows = S.brush <= 4;
    const n = R < 4.2 ? 2 : Math.max(3, Math.min(14, Math.round(R * 0.42)));
    const each = (R * 2) / n;
    for (let j = 0; j < n; j++) {
      const across = (j + 0.5) / n - 0.5; // −½ … ½
      if (n > 3 && rnd() < 0.09) continue; // one that ran dry
      // bristles near the edge come down later and lift sooner, which rounds and frays the ends
      const fray = 0.1 + Math.abs(across) * 0.5;
      const a = Math.min(last - 1, Math.floor(rnd() * fray * last));
      const b = Math.max(a + 1, last - Math.floor(rnd() * fray * last));
      const d = across * R * 1.86 + (rnd() - 0.5) * each * 0.5;
      c.strokeStyle = shade(S.rgb, 1 + (rnd() - 0.5) * 0.2, 0.7);
      c.lineWidth = each * (0.9 + rnd() * 0.7);
      run(c, P, N, a, b, d);
      if (!furrows) continue;
      // thickness: bristles leave furrows and ridges, and paint piles up along a stroke's edges
      // (the first crisp brush lies thin)
      const g = Math.round(96 + rnd() * (S.brush === 3 ? 28 : 58) + (j === 0 || j === n - 1 ? (S.brush === 3 ? 6 : 14) : 0));
      h.strokeStyle = `rgba(${g},${g},${g},0.9)`;
      h.lineWidth = each * (0.7 + rnd() * 0.5);
      run(h, P, N, a, b, d);
    }
  };

  let toned = [0, 0, 0];
  const begin = (ground) => {
    toned = ground;
    for (const s of [...wash, crisp]) s.x.clearRect(0, 0, W, H);
    relief.x.fillStyle = 'rgb(96,96,96)';
    relief.x.fillRect(0, 0, W, H);
    stale.wash = stale.crisp = stale.relief = true;
  };
  // The toned canvas with the wash gathered over it, at half size. Coming back up from its small
  // sheets is what softens the wash; the shader brings it the rest of the way.
  const gather = () => {
    const m = half.x;
    m.fillStyle = `rgb(${toned})`;
    m.fillRect(0, 0, W, H);
    m.imageSmoothingEnabled = true;
    m.imageSmoothingQuality = 'high';
    for (const s of wash) m.drawImage(s.c, 0, 0, W, H);
    stale.wash = true;
  };

  // the plan for a seed is worked out once, and may be asked for ahead of time
  let planned = null;
  const planFor = (seed) => (planned?.seed === seed ? planned : (planned = { seed, made: plan(seed) })).made;

  return {
    /** Works the plan out now, so that `play` can begin at once when it is called. */
    prepare({ seed = 7 } = {}) {
      return planFor(seed).then(() => {});
    },
    /**
     * Paints the whole picture over `seconds`, reporting progress from 0 to 1. The pace is
     * tied to the clock rather than to frames, so a slow machine paints in bigger gulps
     * instead of taking longer. The picture is redrawn some thirty times a second, not sixty:
     * paint going on at thirty is as smooth as paint gets, and it halves the work.
     */
    async play({ seconds = 5.4, seed = 7, onProgress } = {}) {
      const { ground, strokes } = await planFor(seed);
      begin(ground);
      gather();
      return new Promise((resolve) => {
        let done = 0;
        // strokes of the wash on their way up: each takes about half a second to arrive
        const rising = [];
        const t0 = performance.now();
        let shown = -1e9;
        const frame = (now) => {
          const t = Math.min(1, (now - t0) / (seconds * 1000));
          if (now - shown >= 30 || t >= 1) {
            const dt = Math.min(120, now - Math.max(shown, t0));
            shown = now;
            while (done < strokes.length && strokes[done].at <= t) {
              const S = strokes[done++];
              if (S.soft !== undefined) rising.push({ S, left: 520 });
              else lay(S);
            }
            if (rising.length) {
              // however many frames there are, the same share of a stroke is down after the same time
              const alpha = 1 - Math.exp(-dt / 190);
              for (let i = rising.length - 1; i >= 0; i--) {
                const r = rising[i];
                r.left -= dt;
                const last = r.left <= 0 || t >= 1;
                tint(r.S, last ? 0.6 : alpha);
                if (last) rising.splice(i, 1);
              }
              gather();
            }
            const fade = Math.min(1, (now - t0) / 900);
            if (stale.wash || stale.crisp || fade < 1 || t >= 1) show(fade);
            onProgress?.(done / strokes.length);
          }
          if (t < 1) requestAnimationFrame(frame);
          else resolve();
        };
        requestAnimationFrame(frame);
      });
    },
    /** The finished painting at once, for a still. */
    async finish({ seed = 7 } = {}) {
      const { ground, strokes } = await planFor(seed);
      begin(ground);
      for (const s of strokes) s.soft !== undefined ? tint(s, 1) : lay(s);
      gather();
      show(1);
    },
  };
}
