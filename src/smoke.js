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
  for (int i = 0; i < 12; i++) {
    float k = (float(i) + dither) / 12.;
    float kk = .22 + .78 * k;
    vec2 q = p;
    q.y -= e * kk * .4 * lift;
    q.x -= e * kk * .04;
    vec2 c = vec2(fbm(q * 4.6 + vec2(1.3, -t * 1.5)), fbm(q * 4.6 + vec2(8.1, -t * 1.5))) - .5;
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

export function createSmoke(canvas, { ink = [23 / 255, 22 / 255, 20 / 255] } = {}) {
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false });
  if (!gl) return null;
  const sh = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  let prog;
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  } catch (err) {
    console.warn('smoke shader', err);
    return null;
  }
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const uT = gl.getUniformLocation(prog, 'uT');
  const uRes = gl.getUniformLocation(prog, 'uRes');
  gl.uniform3fv(gl.getUniformLocation(prog, 'uInk'), ink);
  gl.uniform1i(gl.getUniformLocation(prog, 'uTex'), 0);
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.clearColor(0, 0, 0, 0);

  return {
    /** Rasterise the signature exactly where the SVG sits on screen. */
    capture(svg, frames) {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = Math.round(window.innerWidth * dpr);
      const h = Math.round(window.innerHeight * dpr);
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
      // power-of-two so WebGL1 can build mipmaps; the shader blurs by sampling coarser levels
      const c = document.createElement('canvas');
      c.width = 2048;
      c.height = 1024;
      const ctx = c.getContext('2d');
      const box = svg.viewBox.baseVal;
      const rect = svg.getBoundingClientRect();
      const k = rect.width / box.width;
      ctx.scale(c.width / window.innerWidth, c.height / window.innerHeight);
      ctx.translate(rect.left - box.x * k, rect.top - box.y * k);
      ctx.scale(k, k);
      ctx.fillStyle = '#000';
      for (const [, d] of frames) ctx.fill(new Path2D(d));
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.uniform2f(uRes, w, h);
    },
    render(t) {
      gl.uniform1f(uT, t);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    destroy() {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
