'use strict'
// 绿色小人: one picture (figure.png, the green character cut out) bent by one
// smooth warp. The warp is the reference GIF's own motion: optical flow measured
// frame by frame against its first frame (which is this very picture), then each
// pixel's path fitted with a few harmonics of the sway (warp.bin). Played back
// at any speed and strength, it stays one continuous sheet: nothing can tear.

// The levels main.js sends: 0 闲着 .. 4 狂晃; anything else is treated as 闲着.
// amp 1 at refHz is the reference GIF exactly (快晃).
const LEVELS = [
  // hw: how much of each harmonic of the reference sway is used. The 2nd is the
  // main swing; the others are the little catches in it, which look stiff and
  // jerky when played slowly, so the slow levels keep mostly the round swing.
  // Speeds are the orange buddy's: 0.33 / 0.52 / 0.75 / 1.2 / 1.9 sways a second
  // (the reference GIF's main swing runs 3.23 times a second at hz 1).
  // pud: how much pudding (soft body, bottom wobble, logo stretch): none when
  // calm, the most when shaken hard.
  { amp: 0.21, hz: 0.33 / 3.23, hw: [0.3, 1, 0.15, 0.1], pud: 0 }, // 0 闲着 · 轻轻摇
  { amp: 0.35, hz: 0.52 / 3.23, hw: [0.5, 1, 0.3, 0.2], pud: 0 }, // 1 思考 · 慢晃
  { amp: 0.47, hz: 0.75 / 3.23, hw: [0.7, 1, 0.6, 0.45], pud: 0.35 }, // 2 中晃
  { amp: 0.72, hz: 1.2 / 3.23, hw: [1, 1, 1, 1], pud: 1 }, // 3 快晃
  { amp: 1.0, hz: 1.9 / 3.23, hw: [1, 1, 0.85, 0.75], pud: 1.6 }, // 4 狂晃
]
let level = 0
let fx = { strength: 1, speed: 1 }
let paused = false

buddy.onLevel(lv => {
  const l = lv | 0
  level = l >= 0 && l < LEVELS.length ? l : 0
})
const caption = document.getElementById('caption')
buddy.onDemo(text => {
  caption.textContent = text
})
buddy.onAct(() => {})
buddy.onFx(next => {
  fx = { ...fx, ...next }
})
buddy.onPause(on => {
  paused = on
  if (!on) requestAnimationFrame(frame)
})

const canvas = document.getElementById('stage')
const gl = canvas.getContext('webgl2', { premultipliedAlpha: true, alpha: true, antialias: false, preserveDrawingBuffer: true })

const VS = `#version 300 es
in vec2 pos;
uniform vec4 rect;
out vec2 uv;
void main() {
  uv = mix(vec2(-0.14), vec2(1.14), pos); // a margin round the picture: swung parts may leave it
  gl_Position = vec4(mix(rect.x, rect.z, pos.x), mix(rect.y, rect.w, pos.y), 0.0, 1.0);
}`
// Three layers like a Live2D rig: back (body, arms, what is behind the head),
// head (face, hair, ears) over it, front (the belly) over the chin. Each layer
// moves by its own forward warp (measured from the reference GIF), inverted
// here by a few fixed-point steps, plus the spring extras (hair, logo, bottom,
// eyes, head tilt).
const FS = `#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D fig, back, lay;
uniform sampler2D h0, h1, h2, h3, b0, b1, b2, b3;
uniform vec4 kc, ks;
uniform float ampB, ampH;
uniform vec2 grid;     // warp grid size, px
uniform float aspect;  // picture width / height
uniform vec2 hairOff;  // grid px, weighted by lay.b
uniform vec2 eyeOff;   // grid px, inside the irises
uniform vec4 eyes;     // iris centres (uv): left.xy, right.xy
uniform vec2 eyeR;     // full-effect radius, fade-out radius (uv x)
uniform float tilt;    // head tilt, radians, about pivot
uniform float headTurn; // grid px: the head turns left / right, the face slides more than its outline
uniform vec3 headBox;  // head centre x, half width (uv x), centre y
uniform vec2 pivot;
uniform vec4 logo;     // centre uv, radius uv
uniform vec2 squash;   // logo scale x, y
uniform vec2 logoShift; // grid px: the logo wobbles behind the belly (jelly)
uniform vec2 butt;     // grid px, bottom of the body
uniform float hairRot; // radians: the whole head of hair swings (weighted by lay.b)
uniform vec2 hairPivot;
uniform float logoRot; // radians: the logo swings about its centre
uniform vec4 mouth;    // mouth centre uv, full-effect radius, fade radius (uv x)
uniform vec2 mouthS;   // mouth scale x, y
uniform vec2 jelly;    // pudding: top lags sideways (grid px), height squash (scale - 1)
uniform vec2 wave;     // grid px: the belly and the bottom trail the sway one after the other
uniform float logoSkew; // the logo leans as the wave passes through it
uniform float logoYaw;  // radians: the logo turns with the body like print on a ball (perspective)
uniform float lean;    // radians: the whole figure twists left / right about its bottom
uniform float anchor;  // grid px: holds the bottom back against the reference sway
uniform vec2 leanPivot;
uniform float turn;    // grid px: the body turns like a ball, its surface rolls sideways
uniform vec3 turnBox;  // centre x, half width (uv), top of the turning part (uv y)
out vec4 color;
vec2 harm(sampler2D t, float c, float s, vec2 p) { vec4 v = texture(t, p); return v.xy * c + v.zw * s; }
vec2 FA(vec2 p) { return harm(h0, kc.x, ks.x, p) + harm(h1, kc.y, ks.y, p) + harm(h2, kc.z, ks.z, p) + harm(h3, kc.w, ks.w, p); }
vec2 FZ(vec2 p) { return harm(b0, kc.x, ks.x, p) + harm(b1, kc.y, ks.y, p) + harm(b2, kc.z, ks.z, p) + harm(b3, kc.w, ks.w, p); }
// copy mode (the orange's motion): every level's warp in one texture array per
// layer (level * 4 + harmonic); two levels mixed by lmix while it changes level
uniform highp sampler2DArray HA, BA;
uniform float lmix, copyMode, la, lb;
uniform float logoT; // copy mode: the orange logo's one-side-bigger (per unit across the print)
uniform vec4 logoM; // copy mode: the orange logo's change of shape, m00 m01 m10 m11 (minus identity)
vec2 lvWarp(highp sampler2DArray t, float l, vec2 p) {
  float b = l * 4.0;
  vec4 v0 = texture(t, vec3(p, b)), v1 = texture(t, vec3(p, b + 1.0)), v2 = texture(t, vec3(p, b + 2.0)), v3 = texture(t, vec3(p, b + 3.0));
  return v0.xy * kc.x + v0.zw * ks.x + v1.xy * kc.y + v1.zw * ks.y + v2.xy * kc.z + v2.zw * ks.z + v3.xy * kc.w + v3.zw * ks.w;
}
vec2 copyWarp(highp sampler2DArray t, vec2 p) {
  vec2 a = lvWarp(t, la, p);
  return lmix < 0.002 ? a : mix(a, lvWarp(t, lb, p), lmix);
}
vec2 FH(vec2 p) { return (copyMode > 0.5 ? copyWarp(HA, p) : FA(p)) * ampH; }
vec2 FB(vec2 p) { return (copyMode > 0.5 ? copyWarp(BA, p) : FZ(p)) * ampB; }
float sstep(float a, float b, float x) { return smoothstep(a, b, x); }
// pudding: the top of the body trails the bottom and the whole thing settles
// a touch lower at each end of a swing; the head rides along at the neck
// the whole figure (body, arms, head alike) leans about the bottom middle
vec2 leanAt(vec2 p) {
  vec2 q = (p - leanPivot) * vec2(aspect, 1.0);
  float c = cos(lean), s = sin(lean);
  return (vec2(c * q.x - s * q.y, s * q.x + c * q.y) - q) / vec2(aspect, 1.0);
}
vec2 jellyAt(vec2 p) {
  float w = 1.0 - sstep(0.3, 0.97, p.y);
  return vec2(jelly.x / grid.x * w, (p.y - 0.97) * jelly.y);
}
// over the logo the measured flow is swapped for its smooth (affine) part,
// so the print moves as one piece and its white rim is never smeared
vec2 LC, LX, LY;
// the eyes move as one piece (the warp at each eye's centre): turning, they are
// carried along but never stretched (no one eye big, the other small)
vec2 E1, E2;
uniform float eyeRigid;
vec2 bodyFwd(vec2 p) {
  vec2 r = (p - logo.xy) / logo.zw;
  vec2 aff = LC + LX * r.x + LY * r.y;
  // copy mode: like the orange's print on a round belly, one side grows as the
  // other shrinks (swung left: left side small, right side big; and back)
  aff += logoT * r.x * vec2(r.x * logo.z * grid.x, r.y * logo.w * grid.y);
  vec2 d = mix(FB(p), aff, 1.0 - sstep(1.05, 1.6, length(r))) / grid;
  // logo: squashed and swung about its centre, fading out past its rim
  float w = 1.0 - sstep(0.85, 1.6, length(r));
  d += (p - logo.xy) * (squash - 1.0) * w;
  d.x += (p.y - logo.y) * logoSkew * w;
  {
    // 3D: the logo turns away like a picture on a ball. It narrows, and the
    // side turning away gets smaller while the near side stays big.
    float sa = sin(logoYaw), ca = cos(logoYaw);
    float den = 1.0 + r.x * sa / 1.6;
    vec2 r2 = vec2(r.x * ca, r.y) / den;
    d += (r2 - r) * logo.zw * w;
  }
  {
    vec2 q = (p - logo.xy) * vec2(aspect, 1.0);
    float a = logoRot * w, c = cos(a), s = sin(a);
    d += (vec2(c * q.x - s * q.y, s * q.x + c * q.y) - q) / vec2(aspect, 1.0);
  }
  float wc = 1.0 - sstep(0.3, 1.5, length(r));
  d += logoShift / grid * wc;
  // the twist bends at the waist: the upper body and head lean, the bottom stays
  d += jellyAt(p) + leanAt(p) * (1.0 - sstep(0.3, 0.72, p.y));
  d.x += anchor * sstep(0.5, 0.95, p.y) / grid.x;
  {
    // turning: the middle of the surface slides furthest, the outline stays
    float u = clamp((p.x - turnBox.x) / turnBox.y, -1.0, 1.0);
    // the logo rides the surface like a sticker: it slides as one piece (the
    // squeeze of the roll goes to the plain fur around it, not the print)
    float uL = clamp((logo.x - turnBox.x) / turnBox.y, -1.0, 1.0);
    u = mix(u, uL, 1.0 - sstep(0.9, 1.7, length(r)));
    float wy = sstep(turnBox.z, turnBox.z + 0.27, p.y) * (1.0 - sstep(0.78, 0.99, p.y)); // the bottom's outline stays put
    float wyL = sstep(turnBox.z, turnBox.z + 0.27, logo.y) * (1.0 - sstep(0.78, 0.99, logo.y));
    wy = mix(wy, wyL, 1.0 - sstep(0.9, 1.7, length(r)));
    // only the inside turns: fade to nothing at the body's own outline
    float inner = sstep(0.45, 0.98, textureLod(back, p, 6.5).a);
    d.x += turn * cos(1.5707963 * u) * wy * inner / grid.x;
  }
  // the flesh sloshes left and right: the belly trails the sway, the bottom
  // trails the belly (two pendulums in a chain, like the orange rig)
  float wb = sstep(0.4, 0.62, p.y);
  d.x += mix(wave.x, wave.y, sstep(0.55, 0.95, p.y)) * wb / grid.x;
  // the bottom lags behind and swings back (springy)
  d += butt / grid * sstep(0.62, 0.97, p.y);
  return d;
}
vec2 headFwd(vec2 p) {
  vec2 d = FH(p);
  if (eyeRigid > 0.5) {
    vec2 q1 = (p - eyes.xy) * vec2(1.0, 1.0 / aspect), q2 = (p - eyes.zw) * vec2(1.0, 1.0 / aspect);
    d = mix(d, E1, 1.0 - sstep(0.028, 0.06, length(q1)));
    d = mix(d, E2, 1.0 - sstep(0.028, 0.06, length(q2)));
  }
  d = d / grid + jellyAt(pivot) + leanAt(p);
  {
    float u = clamp((p.x - headBox.x) / headBox.y, -1.0, 1.0);
    float v = clamp((p.y - headBox.z) / (headBox.y * aspect), -1.0, 1.0);
    d.x += headTurn * cos(1.5707963 * u) * (1.0 - 0.35 * v * v) / grid.x;
  }
  vec2 v = (p - pivot) * vec2(aspect, 1.0);
  float c = cos(tilt), s = sin(tilt);
  d += (vec2(c * v.x - s * v.y, s * v.x + c * v.y) - v) / vec2(aspect, 1.0);
  d += hairOff / grid * texture(lay, p).b;
  {
    // the hair: swings as one piece about the middle of the head
    vec2 q = (p - hairPivot) * vec2(aspect, 1.0);
    // the fluffy top swings sideways, the higher the further; nothing moves up or
    // down. layers.png blue (tools/hair_sway_weight.py) is 0 where the hair meets
    // the face, ears and arms, so the hairline and the face stay as they are; the
    // colour and height terms keep it off the green face and below the brows
    float notFace = 1.0 - sstep(0.22, 0.42, textureLod(fig, p, 4.0).g);
    // squared: only the outer fluffy tips flick; the hair otherwise goes with the head as one piece
    float hw2 = texture(lay, p).b;
    float a = hairRot * hw2 * hw2 * notFace * (1.0 - sstep(hairPivot.y - 0.06, hairPivot.y + 0.01, p.y));
    d.x += a * max(0.0, -q.y) / aspect;
  }
  {
    // the mouth: a soft little stretch now and then
    vec2 m = (p - mouth.xy) * vec2(1.0, 1.0 / aspect);
    float wm = 1.0 - sstep(mouth.z, mouth.w, length(m));
    d += (p - mouth.xy) * (mouthS - 1.0) * wm;
  }
  vec2 e1 = (p - eyes.xy) * vec2(1.0, 1.0 / aspect), e2 = (p - eyes.zw) * vec2(1.0, 1.0 / aspect);
  float we = max(1.0 - sstep(eyeR.x, eyeR.y, length(e1)), 1.0 - sstep(eyeR.x, eyeR.y, length(e2)));
  d += eyeOff / grid * we;
  return d;
}
bool inside(vec2 p) { return p.x >= 0.0 && p.y >= 0.0 && p.x <= 1.0 && p.y <= 1.0; }
void main() {
  vec2 ex = vec2(logo.z, 0.0), ey = vec2(0.0, logo.w);
  E1 = FH(eyes.xy);
  E2 = FH(eyes.zw);
  LC = FB(logo.xy);
  LX = 0.5 * (FB(logo.xy + ex) - FB(logo.xy - ex));
  LY = 0.5 * (FB(logo.xy + ey) - FB(logo.xy - ey));
  if (copyMode > 0.5) {
    // the print changes shape exactly as the orange's does (its own recorded
    // stretch / squeeze / turn, a 2x2 matrix minus 1); the field only carries it
    LX = vec2(logoM.x, logoM.z) * logo.z * grid.x;
    LY = vec2(logoM.y, logoM.w) * logo.w * grid.y;
  }
  vec2 pb = uv, ph = uv;
  for (int i = 0; i < 10; i++) { pb += 0.75 * (uv - bodyFwd(pb) - pb); ph += 0.75 * (uv - headFwd(ph) - ph); }
  vec4 bk = inside(pb) ? texture(back, pb) : vec4(0.0);
  vec4 hd = inside(ph) ? texture(fig, ph) * texture(lay, ph).r : vec4(0.0);
  vec4 fr = inside(pb) ? texture(fig, pb) * texture(lay, pb).g : vec4(0.0);
  vec4 c = hd + bk * (1.0 - hd.a);
  color = fr + c * (1.0 - fr.a);
}`
function shader(type, src) {
  const s = gl.createShader(type)
  gl.shaderSource(s, src)
  gl.compileShader(s)
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s))
  return s
}
const prog = gl.createProgram()
gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS))
gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FS))
gl.linkProgram(prog)
if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog))
gl.useProgram(prog)
const U = n => gl.getUniformLocation(prog, n)

const M = 0.05
const buf = gl.createBuffer()
gl.bindBuffer(gl.ARRAY_BUFFER, buf)
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-M, -M, 1 + M, -M, -M, 1 + M, 1 + M, 1 + M]), gl.STATIC_DRAW)
const loc = gl.getAttribLocation(prog, 'pos')
gl.enableVertexAttribArray(loc)
gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)

// which face: 'open' (the original smile) or 'closed'
const MOUTH = new URLSearchParams(location.search).get('mouth') || 'open'
let meta = null
let figW = 1
let figH = 1
let ready = false
let box = { x0: 0, y0: 0, x1: 1, y1: 1 }
// Picture points (in the 1986 x 2000 source): iris centres, the neck pivot.
const SRC = { w: 1986, h: 2000, eyeL: [848, 340], eyeR: [1010, 313], pivot: [905, 560], hairPivot: [950, 330], mouth: [950, 477], head: [940, 320], headHalfW: 330 }

let unit = 0
function imageTexture(img, name, premult) {
  gl.activeTexture(gl.TEXTURE0 + unit)
  const t = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, t)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premult)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.uniform1i(U(name), unit++)
}
function warpTextures(data, prefix, keep) {
  const q = new Int16Array(data.buffer, data.byteOffset, data.byteLength / 2)
  const n = meta.w * meta.h * 4
  for (let h = 0; h < meta.nh; h++) {
    const f = new Float32Array(n)
    for (let i = 0; i < n; i++) f[i] = q[h * n + i] / meta.scale
    gl.activeTexture(gl.TEXTURE0 + unit)
    const t = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, meta.w, meta.h, 0, gl.RGBA, gl.FLOAT, f)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    if (keep) keep.push(t)
    gl.uniform1i(U(prefix + h), unit++)
  }
}
// copy mode: the orange's motion, all levels in one texture array per layer
let copyOn = false
function arrayTexture(data, name, W, H, layers, scale) {
  const q = new Int16Array(data.buffer, data.byteOffset, data.byteLength / 2)
  const f = new Float32Array(q.length)
  for (let i = 0; i < q.length; i++) f[i] = q[i] / scale
  gl.activeTexture(gl.TEXTURE0 + unit)
  const t = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, t)
  gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA16F, W, H, layers, 0, gl.RGBA, gl.FLOAT, f)
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.uniform1i(U(name), unit++)
}
async function loadImage(src) {
  const img = new Image()
  img.src = src
  await img.decode()
  return img
}

async function load() {
  const [img, backImg, layImg] = await Promise.all([MOUTH === 'closed' ? 'figure_closed.png' : 'figure.png', 'back.png', 'layers.png'].map(loadImage))
  figW = img.naturalWidth
  figH = img.naturalHeight
  {
    const c = document.createElement('canvas')
    const w = 200
    const h = Math.round((w * figH) / figW)
    c.width = w
    c.height = h
    const g = c.getContext('2d')
    g.drawImage(img, 0, 0, w, h)
    const a = g.getImageData(0, 0, w, h).data
    let x0 = w, y0 = h, x1 = 0, y1 = 0
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++)
        if (a[(y * w + x) * 4 + 3] > 40) {
          x0 = Math.min(x0, x)
          x1 = Math.max(x1, x)
          y0 = Math.min(y0, y)
          y1 = Math.max(y1, y)
        }
    box = { x0: x0 / w, y0: y0 / h, x1: (x1 + 1) / w, y1: (y1 + 1) / h }
  }
  imageTexture(img, 'fig', true)
  imageTexture(backImg, 'back', true)
  imageTexture(layImg, 'lay', false)
  const w = await buddy.warp()
  meta = w.meta
  if (w.orange && meta.levels) {
    // the orange's motion (the reference GIF's warps are not needed then)
    const L = 5 * meta.orangeNH
    arrayTexture(w.orange.head, 'HA', meta.orangeW, meta.orangeH, L, meta.orangeScale)
    arrayTexture(w.orange.body, 'BA', meta.orangeW, meta.orangeH, L, meta.orangeScale)
    // the 2D warp samplers are unused: point them at the picture's unit
    for (let h = 0; h < 4; h++) { gl.uniform1i(U('h' + h), 0); gl.uniform1i(U('b' + h), 0) }
    gl.uniform1f(U('copyMode'), 1)
    copyOn = true
  } else {
    warpTextures(w.head, 'h')
    warpTextures(w.body, 'b')
    gl.uniform1f(U('copyMode'), 0)
  }
  gl.uniform2f(U('grid'), meta.w, meta.h)
  gl.uniform1f(U('aspect'), figW / figH)
  const uvx = p => [p[0] / SRC.w, p[1] / SRC.h]
  gl.uniform4f(U('eyes'), ...uvx(SRC.eyeL), ...uvx(SRC.eyeR))
  gl.uniform2f(U('eyeR'), 20 / SRC.w, 36 / SRC.w)
  gl.uniform2f(U('pivot'), ...uvx(SRC.pivot))
  gl.uniform2f(U('hairPivot'), ...uvx(SRC.hairPivot))
  gl.uniform3f(U('headBox'), SRC.head[0] / SRC.w, SRC.headHalfW / SRC.w, SRC.head[1] / SRC.h)
  gl.uniform2f(U('leanPivot'), 0.5, 0.97)
  gl.uniform3f(U('turnBox'), (box.x0 + box.x1) / 2, (box.x1 - box.x0) / 2 + 0.01, 0.33)
  gl.uniform4f(U('mouth'), ...uvx(SRC.mouth), 60 / SRC.w, 125 / SRC.w)
  const L = meta.logo
  gl.uniform4f(U('logo'), L.u, L.v, L.ru, L.rv)
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  ready = true
  fit()
  modelReady = true
  setTimeout(placeGear, 300)
  requestAnimationFrame(frame)
}

let lay = { s: 1, x: 0, y: 0 }
function fit() {
  const W = window.innerWidth
  const H = window.innerHeight
  if (!W || !H) return
  const dpr = window.devicePixelRatio || 1
  canvas.width = Math.round(W * dpr)
  canvas.height = Math.round(H * dpr)
  gl.viewport(0, 0, canvas.width, canvas.height)
  const bw = (box.x1 - box.x0) * figW
  const bh = (box.y1 - box.y0) * figH
  const s = Math.min(W / bw, H / bh) * 0.82
  // a touch right of centre: flat out it leans further to the left
  const x = (W - bw * s) / 2 + W * 0.025 - box.x0 * figW * s
  const y = H - bh * s - H * 0.03 - box.y0 * figH * s
  lay = { s, x, y }
  const cx = px => (px / W) * 2 - 1
  const cy = py => 1 - (py / H) * 2
  const mx = 0.14 * figW * s, my = 0.14 * figH * s
  gl.uniform4f(U('rect'), cx(x - mx), cy(y - my), cx(x + figW * s + mx), cy(y + figH * s + my))
}
window.addEventListener('resize', () => {
  fit()
  placeGear()
})

// A point's displacement (grid px) at sway angle th, from its harmonics.
function at(H, th) {
  let x = 0, y = 0
  for (let h = 0; h < H.length; h++) {
    const c = (Math.cos((h + 1) * th) - 1) * hw[h], s = Math.sin((h + 1) * th) * hw[h]
    x += H[h][0] * c + H[h][2] * s
    y += H[h][1] * c + H[h][3] * s
  }
  return [x, y]
}
// A damped spring that follows a target: what lags behind and swings back.
function spring(f, z) {
  return { x: 0, v: 0, k: (2 * Math.PI * f) ** 2, c: 2 * z * 2 * Math.PI * f }
}
function step(sp, target, dt) {
  const n = 4
  for (let i = 0; i < n; i++) {
    const a = -sp.k * (sp.x - target) - sp.c * sp.v
    sp.v += (a * dt) / n
    sp.x += (sp.v * dt) / n
  }
  return sp.x - target // how far behind it is
}
const sp = {
  hairX: spring(2.6, 0.32), hairY: spring(2.6, 0.32),
  logo: spring(2.6, 0.3),
  hair: spring(3.6, 0.2),
  jelly: spring(2.4, 0.32),
  wave1: spring(2.6, 0.28), wave2: spring(2.6, 0.28),
  lean: spring(3.0, 0.45),
  turn: spring(5.0, 0.6),
  mouth: spring(3.2, 0.3),
  butt: spring(2.2, 0.28),
  eyeX: spring(1.6, 0.55), eyeY: spring(1.6, 0.55),
  tilt: spring(1.2, 0.7),
}
// Idle: now and then a slow look to one side and back (head tilts a little).
// Logo jelly: how much it squashes (fraction) and lags (grid px) as the belly swings.
const LOGO = { squash: 0.025, shift: 1.8, rot: 0.03, soft: 6, fastBoost: 0 }
// Now and then the logo and the mouth give a little wobble on their own.
const KICK = { logoMin: 3, logoMax: 8, mouthMin: 4, mouthMax: 10 }
let logoWait = 2, mouthWait = 3
// The hair: a mass on a spring riding on the head; it lags and swings back.
// Pudding body: how far the top trails (grid px) and how much it settles.
const JELLY = { gain: 0.25, max: 3.5, squash: 0 }
// Sloshing flesh: how far the belly / bottom trail (fraction of their lag), and the logo lean.
const WAVE = { gain: 0.12, max: 6, skew: 0.015 }
// Twist: the figure leans with the sway (radians per grid px of sway), more when shaken hard.
const LEAN = { k: 0.0095, fast: 2.0 }
// The bottom: keep this much of the reference's sideways sway (the orange keeps almost none).
const ANCHOR = { keep: 0.3 }
// Turning like the orange rig: how far the belly surface rolls (per grid px of sway).
const TURN = { k: 12, max: 32, fast: 2.4, yaw: 0.35, yawSoft: 22 }
// Head and eyes, like the orange rig: the head turns and tilts with the sway,
// the eyes wander a little behind it (grid px; ~4 px on the picture per grid px).
const HEAD = { turn: 9, tilt: 0.2, fast: 0.5, eyeX: 1.4, eyeY: 0.45 }
const HAIR = { gain: 0.014, max: 0.1 }
const IDLE = { gapMin: 6, gapMax: 13, len: 2.6, angle: 0.07 }
let idleWait = 4
// self-check demo: the main process steps time itself (fixed 30 fps), so a
// recording plays back at true speed
let demoNow = null
window.__demo = (t, idleNow) => { demoNow = t; if (idleNow) { idle = null; idleWait = 0 } }
let idle = null // { t, side }

let phase = 0
let amp = LEVELS[0].amp
const hw = LEVELS[0].hw.slice()
let pud = 0
let hz = LEVELS[0].hz
let fast = 0 // eased: how much of the "really fast" look is on (level 4)
let busy = 0 // eased: level 3 and up (eyes react)
let last = performance.now()
function frame(now) {
  if (paused || !ready) return
  if (demoNow !== null) now = demoNow
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000))
  last = now
  if (canvas.width !== Math.round(window.innerWidth * (window.devicePixelRatio || 1))) fit()
  const Lv = LEVELS[level]
  const k = 1 - Math.exp(-dt * 2.2)
  amp += (Lv.amp * (fx.strength ?? 1) - amp) * k
  hz += (Lv.hz * (fx.speed ?? 1) - hz) * k
  for (let h = 0; h < 4; h++) hw[h] += (Lv.hw[h] - hw[h]) * k
  pud += (Lv.pud - pud) * k
  fast += ((level >= 4 ? 1 : 0) - fast) * (1 - Math.exp(-dt * 1.5))
  busy += ((level >= 3 ? 1 : 0) - busy) * (1 - Math.exp(-dt * 1.5))
  phase = (phase + dt * meta.refHz * hz * meta.period) % (meta.period * 1000)
  const th = (2 * Math.PI * phase) / meta.period
  const ampH = amp * (1 + 0.18 * fast)

  // where the head, logo and bottom are being carried by the sway
  const hp = at(meta.head, th)
  const headX = hp[0] * ampH, headY = hp[1] * ampH
  const lx = at(meta.logo.x.map(([a, b]) => [a, 0, b, 0]), th)[0] * amp
  const bx = at(meta.butt, th)[0] * amp

  // hair: lags the head and flicks back
  // (the hair moves with the head as one piece: no separate flick)
  const hairX = 0, hairY = 0
  // logo: squashes across as the belly surface swings (keeps its area)
  const lagL = step(sp.logo, lx, dt)
  const lk = Math.tanh(lagL / LOGO.soft)
  const sx = 1 - LOGO.squash * (0.55 + 0.45 * pud) * (1 + LOGO.fastBoost * fast) * lk
  const lShift = LOGO.shift * lk
  const lRot = -LOGO.rot * (1 + 0.4 * fast) * lk
  if ((logoWait -= dt) <= 0) {
    sp.logo.v += (Math.random() < 0.5 ? -1 : 1) * (14 + Math.random() * 10)
    logoWait = KICK.logoMin + Math.random() * (KICK.logoMax - KICK.logoMin)
  }
  // hair: rides on the head, lags behind and swings back; faster sway, faster swing
  const lagH = step(sp.hair, headX, dt)
  const hRot = HAIR.max * Math.tanh((lagH * HAIR.gain) / HAIR.max)
  // mouth: bounces a touch with the head, and now and then on its own
  const lagM = step(sp.mouth, headY * 0.6, dt)
  if ((mouthWait -= dt) <= 0) {
    sp.mouth.v += (Math.random() < 0.5 ? -1 : 1) * (6 + Math.random() * 5)
    mouthWait = KICK.mouthMin + Math.random() * (KICK.mouthMax - KICK.mouthMin)
  }
  const my = 1 + 0.07 * Math.tanh(lagM / 2.5)
  // pudding body
  const lagJ = step(sp.jelly, lx, dt)
  const jx = JELLY.max * Math.tanh((lagJ * JELLY.gain) / JELLY.max) * pud
  const jy = -JELLY.squash * Math.tanh(Math.abs(lagJ) / 6) * pud
  // sloshing: belly follows the sway, bottom follows the belly
  step(sp.wave1, lx, dt)
  step(sp.wave2, sp.wave1.x, dt)
  const cap = v => WAVE.max * Math.tanh((v * WAVE.gain) / WAVE.max) * pud
  const w1 = cap(sp.wave1.x - lx), w2 = cap(sp.wave2.x - lx)
  const lSkew = (w2 - w1) * WAVE.skew
  // the sway measured from rest has an offset; centre it so the twist and the
  // turn go as far left as right
  const lxc = lx + meta.logo.x.reduce((m, [a], h) => m + a * hw[h], 0) * amp
  step(sp.lean, lxc, dt)
  // flat out (level 4) the orange throws its whole body about: lean and turn grow
  const leanA = LEAN.k * (1 + LEAN.fast * fast) * sp.lean.x
  // centred like lxc, so holding the bottom back does not shift it to one side
  const bxc = bx + meta.butt.reduce((m, H, h) => m + H[0] * hw[h], 0) * amp
  const anchorPx = -(1 - ANCHOR.keep) * bxc
  step(sp.turn, lxc, dt)
  const tMax = TURN.max * (1 + TURN.fast * fast)
  const turnPx = tMax * Math.tanh((TURN.k * (1 + TURN.fast * fast) * sp.turn.x) / tMax)
  const yaw = TURN.yaw * Math.tanh(turnPx / TURN.yawSoft)
  const S = (window.__stats ||= {}); for (const [k, v] of [['L', lagL], ['J', lagJ], ['W1', sp.wave1.x - lx], ['W2', sp.wave2.x - lx], ['H', lagH], ['M', lagM], ['hx', headX], ['T', turnPx], ['Y', yaw], ['lx', lx], ['lxc', lxc]]) S[k] = Math.max(S[k] || 0, Math.abs(v))
  // bottom: wobbles after the body
  const bLag = step(sp.butt, bx, dt) * (0.05 + 0.15 * pud)
  // eyes: when shaken hard, they lag the head a little (a few px, no rolling)
  // the main swing's angle: sin(sw) follows the logo's sideways sway
  const [L2a, L2b] = meta.logo.x[1]
  const sw = 2 * th + Math.atan2(L2a, L2b)
  const headTurnPx = HEAD.turn * amp * (1 + HEAD.fast * fast) * Math.sin(sw - 0.3)
  const eX = HEAD.eyeX * amp * Math.sin(sw - 0.8)
  const eY = HEAD.eyeY * amp * Math.sin(2 * sw + 0.6)

  // idle look-around, only while calm
  let tiltT = 0
  if (level <= 1) {
    if (!idle && (idleWait -= dt) <= 0) idle = { t: 0, side: Math.random() < 0.5 ? -1 : 1 }
  }
  if (idle) {
    idle.t += dt
    const u = idle.t / IDLE.len
    tiltT = idle.side * IDLE.angle * Math.sin(Math.PI * Math.min(1, u)) * (level <= 1 ? 1 : 0)
    if (u >= 1 || level > 1) {
      idle = null
      idleWait = IDLE.gapMin + Math.random() * (IDLE.gapMax - IDLE.gapMin)
    }
  }
  // at full tilt the head also rocks a little with the sway
  // with the sway the head tilts too (direct: a slow spring would swallow it)
  const swayTilt = HEAD.tilt * amp * (1 + HEAD.fast * fast) * Math.sin(sw - 0.6)
  step(sp.tilt, tiltT, dt)

  const kc = [1, 2, 3, 4].map(h => (Math.cos(h * th) - 1) * hw[h - 1])
  const ks = [1, 2, 3, 4].map(h => Math.sin(h * th) * hw[h - 1])
  gl.uniform4f(U('kc'), ...kc)
  gl.uniform4f(U('ks'), ...ks)
  gl.uniform1f(U('ampB'), amp)
  gl.uniform1f(U('ampH'), ampH)
  gl.uniform2f(U('hairOff'), hairX, hairY)
  gl.uniform2f(U('eyeOff'), eX, eY)
  gl.uniform1f(U('tilt'), sp.tilt.x + swayTilt)
  gl.uniform1f(U('headTurn'), headTurnPx)
  gl.uniform2f(U('squash'), sx, 1 / sx)
  gl.uniform2f(U('logoShift'), lShift, 0)
  gl.uniform1f(U('logoRot'), lRot)
  gl.uniform1f(U('hairRot'), hRot)
  gl.uniform2f(U('jelly'), jx, jy)
  gl.uniform2f(U('wave'), w1, w2)
  gl.uniform1f(U('logoSkew'), lSkew)
  gl.uniform1f(U('lean'), leanA)
  gl.uniform1f(U('anchor'), anchorPx)
  gl.uniform1f(U('turn'), turnPx)
  gl.uniform1f(U('logoYaw'), yaw)
  gl.uniform2f(U('mouthS'), 1 / Math.sqrt(my), my)
  gl.uniform2f(U('butt'), bLag, 0)
  if (copyOn) copyFrame(dt)
  gl.clearColor(0, 0, 0, 0)
  gl.clear(gl.COLOR_BUFFER_BIT)
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  requestAnimationFrame(frame)
}

// Copy mode: SM moves exactly as the orange does (its recorded motion, its own
// speeds and its own easing between levels); only the eyes and the mouth are SM's.
const ORANGE = { hz: [0.33, 0.52, 0.75, 1.2, 1.9], amp: [0.2, 0.33, 0.45, 0.68, 0.95] }
// On top of the orange's motion: the hair trails the head (radians per grid px
// of lag, the lag in sway phase), the logo's 3D turn (radians; grid px for half of it).
// logo: how much of the orange logo's own change of shape is used (1 = all; on
// SM's larger print the body around it adds some, so a little less matches the orange)
// taper: the orange logo's one-side-bigger (3D on the round belly); its rays make
// it show more than on SM's print, so SM takes 2.5x to look as strong
const COPY = { hair: 0.0045, hairMax: 0.1, hairLag: 0.9, logo: 0.75, taper: 2.5 }
let oPhase = 0, oHz = ORANGE.hz[0], oLv = 0
function copyFrame(dt) {
  const k = 1 - Math.pow(0.02, dt) // the orange eases its sway this fast
  oLv += (level - oLv) * k
  oHz += (ORANGE.hz[level] * (fx.speed ?? 1) - oHz) * (1 - Math.pow(0.05, dt))
  oPhase = (oPhase + 2 * Math.PI * oHz * dt) % (2 * Math.PI * 1000)
  // self-check: play the orange's recorded phase exactly (side-by-side frames)
  if (window.__lockPhase != null) { oPhase = window.__lockPhase; oLv = level }
  const a = Math.min(4, Math.floor(oLv)), b = Math.min(4, a + 1), m = oLv - a
  gl.uniform1f(U('la'), a)
  gl.uniform1f(U('lb'), b)
  gl.uniform1f(U('lmix'), m)
  const th = oPhase
  gl.uniform4f(U('kc'), Math.cos(th), Math.cos(2 * th), Math.cos(3 * th), Math.cos(4 * th))
  gl.uniform4f(U('ks'), Math.sin(th), Math.sin(2 * th), Math.sin(3 * th), Math.sin(4 * th))
  const st = fx.strength ?? 1
  gl.uniform1f(U('ampB'), st)
  gl.uniform1f(U('ampH'), st)
  // nothing of SM's own made-up sway: the warp is the whole motion
  for (const n of ['tilt', 'headTurn', 'logoRot', 'logoSkew', 'lean', 'anchor', 'turn']) gl.uniform1f(U(n), 0)
  for (const n of ['logoShift', 'jelly', 'wave', 'butt', 'hairOff']) gl.uniform2f(U(n), 0, 0)
  gl.uniform2f(U('squash'), 1, 1)
  gl.uniform1f(U('eyeRigid'), 0) // the user preferred the face as the warp leaves it
  // where the head and the logo are being carried, from the same recorded motion
  const lvAt = (key, t) => {
    let x = 0
    for (const [l, w] of [[a, 1 - m], [b, m]]) {
      const H = meta.levels[l][key]
      for (let h = 0; h < H.length; h++) x += w * (H[h][0] * Math.cos((h + 1) * t) + H[h][2] * Math.sin((h + 1) * t))
    }
    return x * st
  }
  // the hair: trails the head and swings after it, the fluffy top most
  // (a turn about the middle of the head moves the top of the hair the furthest)
  const hx = lvAt('head', th), hLag = lvAt('head', th - COPY.hairLag)
  gl.uniform1f(U('hairRot'), COPY.hairMax * Math.tanh((COPY.hair * (hLag - hx)) / COPY.hairMax))
  // the logo changes shape exactly as the orange's does (recorded per level);
  // no made-up 3D turn on top
  gl.uniform1f(U('logoYaw'), 0)
  const LM = [0, 0, 0, 0]
  for (const [l, w] of [[a, 1 - m], [b, m]]) {
    const H = meta.levels[l].logoA
    if (!H) continue
    for (let h = 0; h < H.length; h++) {
      const c = Math.cos((h + 1) * th), sn = Math.sin((h + 1) * th)
      for (let j = 0; j < 4; j++) LM[j] += w * st * COPY.logo * (H[h][j] * c + H[h][4 + j] * sn)
    }
  }
  gl.uniform4f(U('logoM'), ...LM)
  let LT = 0
  for (const [l, w] of [[a, 1 - m], [b, m]]) {
    const H = meta.levels[l].logoT
    if (!H) continue
    for (let h = 0; h < H.length; h++) LT += w * st * COPY.taper * (H[h][0] * Math.cos((h + 1) * th) + H[h][1] * Math.sin((h + 1) * th))
  }
  gl.uniform1f(U('logoT'), LT)
  // the eyes wander as the orange's do (a little, behind the sway)
  const oa = ORANGE.amp[a] + (ORANGE.amp[b] - ORANGE.amp[a]) * m
  gl.uniform2f(U('eyeOff'), HEAD.eyeX * oa * Math.sin(th - 0.8), HEAD.eyeY * oa * Math.sin(2 * th + 0.6))
}

// ---- only the figure itself takes the mouse -------------------------------------
let modelReady = false
let over = false
let lastX = -1
let lastY = -1
const gear = document.getElementById('gear')
const px = new Uint8Array(4)
function modelAt(x, y) {
  const dpr = window.devicePixelRatio || 1
  gl.readPixels(Math.round(x * dpr), Math.round(canvas.height - 1 - y * dpr), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px)
  return px[3] > 40
}
function onModel(x, y) {
  if (!modelReady || x < 0 || y < 0 || x >= window.innerWidth || y >= window.innerHeight) return false
  const d = 2
  return [[0, 0], [d, 0], [-d, 0], [0, d], [0, -d]].some(([dx, dy]) => modelAt(x + dx, y + dy))
}
function nearGear(x, y) {
  const b = gear.getBoundingClientRect()
  return Math.hypot(x - (b.left + b.width / 2), y - (b.top + b.height / 2)) < 70
}
function setOver(on) {
  if (on === over) return
  if (on) placeGear()
  over = on
  document.body.classList.toggle('over', on)
  buddy.hover(on)
}
let leaveTimer = null
function track(x, y, target) {
  lastX = x
  lastY = y
  if (dragging) return
  const on = target === gear || onModel(x, y)
  if (on) {
    clearTimeout(leaveTimer)
    leaveTimer = null
    setOver(true)
  } else if (over && !nearGear(x, y)) {
    clearTimeout(leaveTimer)
    leaveTimer = null
    setOver(false)
  } else if (over && !leaveTimer) {
    leaveTimer = setTimeout(() => {
      leaveTimer = null
      if (!dragging && !(gear.matches(':hover') || onModel(lastX, lastY))) setOver(false)
    }, 350)
  }
}
window.addEventListener('mousemove', e => track(e.clientX, e.clientY, e.target))
function left() {
  lastX = lastY = -1
  clearTimeout(leaveTimer)
  leaveTimer = null
  if (!dragging) setOver(false)
}
document.addEventListener('mouseleave', left)
window.addEventListener('mouseout', e => {
  if (!e.relatedTarget) left()
})
buddy.onLeave(() => {
  over = false
  document.body.classList.remove('over')
  lastX = lastY = -1
})
setInterval(() => {
  if (over && !dragging && lastX >= 0) track(lastX, lastY, gear.matches(':hover') ? gear : null)
}, 300)

// The gear: just right of the head, at a fixed spot (it doesn't follow the sway).
function placeGear() {
  if (!modelReady) return
  const gx = lay.x + 0.74 * figW * lay.s
  const gy = lay.y + 0.08 * figH * lay.s
  const size = 26
  gear.style.left = `${Math.round(Math.max(2, Math.min(window.innerWidth - size - 2, gx)))}px`
  gear.style.top = `${Math.round(Math.max(2, gy))}px`
  gear.style.right = 'auto'
}

// ---- drag / zoom / menu -------------------------------------------------------
let dragging = false
canvas.addEventListener('mousedown', e => {
  if (e.button !== 0 || !over || !onModel(e.offsetX, e.offsetY)) return
  dragging = true
  canvas.classList.add('dragging')
  buddy.dragStart({ x: e.screenX, y: e.screenY })
})
window.addEventListener('mousemove', e => {
  if (dragging) buddy.dragMove({ x: e.screenX, y: e.screenY })
})
window.addEventListener('mouseup', () => {
  if (!dragging) return
  dragging = false
  canvas.classList.remove('dragging')
  buddy.dragEnd()
  track(lastX, lastY, null)
})
canvas.addEventListener('wheel', e => {
  e.preventDefault()
  if (!over || !onModel(e.offsetX, e.offsetY)) return
  buddy.zoom(e.deltaY < 0 ? 1 : -1)
  setTimeout(placeGear, 120)
}, { passive: false })
canvas.addEventListener('contextmenu', e => {
  e.preventDefault()
  if (over && onModel(e.offsetX, e.offsetY)) buddy.menu()
})
gear.addEventListener('click', e => {
  e.stopPropagation()
  buddy.menu()
})

load().catch(e => {
  document.body.textContent = '绿色小人加载失败：' + (e && e.message ? e.message : e)
})
