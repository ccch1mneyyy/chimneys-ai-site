// The signature turns to smoke: the strokes are drawn once into a texture, and the
// shader carries that texture upward through a noise field while it spreads and thins.
const VERT = `attribute vec2 p; varying vec2 vUv; void main(){ vUv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;

const FRAG = `
precision highp float;
uniform sampler2D uTex;
uniform float uT;
uniform vec2 uRes;
uniform vec3 uInk;
varying vec2 vUv;

float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y);
}
float fbm(vec2 p){
  float a = .5, s = 0.;
  for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= .5; }
  return s;
}
// the same with one octave fewer, for the wisps: at the size they are seen the last is not missed
float fbm3(vec2 p){
  float a = .5, s = 0.;
  for (int i = 0; i < 3; i++) { s += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= .5; }
  return s * 1.07;
}

void main(){
  float asp = uRes.x / uRes.y;
  vec2 p = vec2(vUv.x * asp, vUv.y);
  float t = uT;
  float e = t * t * (3. - 2. * t);

  // one flow field: a slow billow, and finer wisps that travel with the plume
  vec2 w1 = vec2(fbm(p * 2.1 + vec2(0., -t * .8)), fbm(p * 2.1 + vec2(4.7, 2.3 - t * .8))) - .5;
  float lift = .5 + fbm(p * 1.4 + 7.);
  float dither = hash(gl_FragCoord.xy + fract(t) * 91.7);

  // the ink leaves the page at different speeds; summing the copies draws the plume.
  // each copy is curled by the field where it has got to, so the far end wanders most
  float a = 0., ws = 0.;
  // (eight copies, shaken by the dither so that the steps between them do not show)
  for (int i = 0; i < 8; i++) {
    float k = (float(i) + dither) / 8.;
    float kk = .22 + .78 * k;
    vec2 q = p;
    q.y -= e * kk * .4 * lift;
    q.x -= e * kk * .04;
    vec2 c = vec2(fbm3(q * 4.6 + vec2(1.3, -t * 1.5)), fbm3(q * 4.6 + vec2(8.1, -t * 1.5))) - .5;
    q += (w1 * .22 + c * .13) * e * kk;
    float lod = min(log2(1. + e * (5. + kk * 30.)), 4.4);
    float w = 1. - .45 * k;
    a += texture2D(uTex, vec2(q.x / asp, q.y), lod).a * w;
    ws += w;
  }
  a /= ws;
  a = min(a * mix(1., 3.4, smoothstep(0., .5, t)), .82);
  a *= 1. - smoothstep(.36, 1., t);
  gl_FragColor = vec4(uInk * a, a);
}`;

// The shader is a heavy one, to compile and to run, and three things keep it off the page's back:
//  · it is compiled in the background where the browser can (KHR_parallel_shader_compile), and
//    nothing here asks whether it is done until it is (`ready`);
//  · `warm` sends the texture and draws once into a corner while nothing is showing, so the
//    graphics driver has finished with both before the frame they are first needed in;
//  · once the ink has begun to spread the smoke is drawn a little smaller than the page and
//    stretched: it is soft by then, and half the pixels cost half as much. (Smaller still and its
//    grain shows as blocks.)
export function createSmoke(canvas, { ink = [23 / 255, 22 / 255, 20 / 255] } = {}) {
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false });
  if (!gl) return null;
  const parallel = gl.getExtension('KHR_parallel_shader_compile');
  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    gl.attachShader(prog, s);
  }
  gl.linkProgram(prog);

  let state = 'compiling'; // then 'ready' or 'failed'
  let uT = null;
  let uRes = null;
  let taken = ''; // what the texture was last made from
  let page = [0, 0];
  let scale = 0;
  // the rest of the setup; asking for the link's result waits for the compiler if it is still at work
  const settle = () => {
    if (state !== 'compiling') return state === 'ready';
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.warn('smoke shader', gl.getProgramInfoLog(prog));
      state = 'failed';
      return false;
    }
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    uT = gl.getUniformLocation(prog, 'uT');
    uRes = gl.getUniformLocation(prog, 'uRes');
    gl.uniform3fv(gl.getUniformLocation(prog, 'uInk'), ink);
    gl.uniform1i(gl.getUniformLocation(prog, 'uTex'), 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.clearColor(0, 0, 0, 0);
    state = 'ready';
    return true;
  };
  // how many pixels the smoke is drawn with, as a share of the page's own
  const size = (k) => {
    if (k === scale) return;
    scale = k;
    const w = Math.max(2, Math.round(page[0] * k));
    const h = Math.max(2, Math.round(page[1] * k));
    canvas.width = w;
    canvas.height = h;
    gl.viewport(0, 0, w, h);
    gl.uniform2f(uRes, w, h);
  };
  const draw = (t) => {
    gl.uniform1f(uT, t);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  const api = {
    /** Resolves true once the shader is compiled (false if it would not compile), without holding the page up meanwhile. */
    ready() {
      return new Promise((resolve) => {
        const look = () => {
          if (state !== 'compiling' || !parallel || gl.getProgramParameter(prog, parallel.COMPLETION_STATUS_KHR)) resolve(settle());
          else requestAnimationFrame(look);
        };
        look();
      });
    },
    /** Rasterise the signature exactly where the SVG sits on screen. False if there is no shader to show it with. */
    capture(svg, frames) {
      if (!settle()) return false;
      const rect = svg.getBoundingClientRect();
      const key = [window.innerWidth, window.innerHeight, rect.left, rect.top, rect.width].map(Math.round).join();
      page = [window.innerWidth, window.innerHeight];
      scale = 0;
      // while the ink is still a signature it is drawn at the page's own size, to sit on the writing it replaces
      size(Math.min(window.devicePixelRatio || 1, 1));
      if (key === taken) return true;
      taken = key;
      // power-of-two so WebGL1 can build mipmaps; the shader blurs by sampling coarser levels
      const c = document.createElement('canvas');
      c.width = 2048;
      c.height = 1024;
      const ctx = c.getContext('2d');
      const box = svg.viewBox.baseVal;
      const k = rect.width / box.width;
      ctx.scale(c.width / window.innerWidth, c.height / window.innerHeight);
      ctx.translate(rect.left - box.x * k, rect.top - box.y * k);
      ctx.scale(k, k);
      ctx.fillStyle = '#000';
      for (const [, d] of frames) ctx.fill(new Path2D(d));
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
      gl.generateMipmap(gl.TEXTURE_2D);
      return true;
    },
    /** Sends the texture and draws once, unseen, so that the first frame that matters has nothing left to wait for. */
    warm(svg, frames) {
      if (!api.capture(svg, frames)) return;
      gl.viewport(0, 0, 4, 4);
      draw(0.5);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
    },
    render(t) {
      if (state !== 'ready') return;
      if (t > 0.13) size(0.7);
      draw(t);
    },
    destroy() {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
  return api;
}
