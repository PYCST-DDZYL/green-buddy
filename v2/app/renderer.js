'use strict'
// 绿色小人: one picture (figure.png, the green character cut out) bent by one
// smooth warp. The warp is the reference GIF's own motion: optical flow measured
// frame by frame against its first frame (which is this very picture), then each
// pixel's path fitted with a few harmonics of the sway (warp.bin). Played back
// at any speed and strength, it stays one continuous sheet: nothing can tear.

// The levels main.js sends: 0 闲着 .. 4 狂晃; anything else is treated as 闲着.
// amp 1 at refHz is the reference GIF exactly (快晃).
const LEVELS = [
  { amp: 0.22, hz: 0.55 }, // 0 闲着 · 轻轻摇
  { amp: 0.4, hz: 0.8 }, // 1 思考 · 慢晃
  { amp: 0.65, hz: 1.15 }, // 2 中晃
  { amp: 1.0, hz: 1 }, // 3 快晃 = 参考动图（hz 1 = its own speed）
  { amp: 1.0, hz: 1.35 }, // 4 狂晃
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
  uv = pos;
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
uniform vec2 pivot;
uniform vec4 logo;     // centre uv, radius uv
uniform vec2 squash;   // logo scale x, y
uniform vec2 logoShift; // grid px: the logo wobbles behind the belly (jelly)
uniform vec2 butt;     // grid px, bottom of the body
out vec4 color;
vec2 harm(sampler2D t, float c, float s, vec2 p) { vec4 v = texture(t, p); return v.xy * c + v.zw * s; }
vec2 FH(vec2 p) { return (harm(h0, kc.x, ks.x, p) + harm(h1, kc.y, ks.y, p) + harm(h2, kc.z, ks.z, p) + harm(h3, kc.w, ks.w, p)) * ampH; }
vec2 FB(vec2 p) { return (harm(b0, kc.x, ks.x, p) + harm(b1, kc.y, ks.y, p) + harm(b2, kc.z, ks.z, p) + harm(b3, kc.w, ks.w, p)) * ampB; }
float sstep(float a, float b, float x) { return smoothstep(a, b, x); }
// over the logo the measured flow is swapped for its smooth (affine) part,
// so the print moves as one piece and its white rim is never smeared
vec2 LC, LX, LY;
vec2 bodyFwd(vec2 p) {
  vec2 r = (p - logo.xy) / logo.zw;
  vec2 aff = LC + LX * r.x + LY * r.y;
  vec2 d = mix(FB(p), aff, 1.0 - sstep(1.05, 1.6, length(r))) / grid;
  // logo: squashed about its centre, fading out past its rim
  float w = 1.0 - sstep(0.85, 1.6, length(r));
  d += (p - logo.xy) * (squash - 1.0) * w;
  float wc = 1.0 - sstep(0.3, 1.5, length(r));
  d += logoShift / grid * wc;
  // the bottom lags behind and swings back (springy)
  d += butt / grid * sstep(0.62, 0.97, p.y);
  return d;
}
vec2 headFwd(vec2 p) {
  vec2 d = FH(p) / grid;
  vec2 v = (p - pivot) * vec2(aspect, 1.0);
  float c = cos(tilt), s = sin(tilt);
  d += (vec2(c * v.x - s * v.y, s * v.x + c * v.y) - v) / vec2(aspect, 1.0);
  d += hairOff / grid * texture(lay, p).b;
  vec2 e1 = (p - eyes.xy) * vec2(1.0, 1.0 / aspect), e2 = (p - eyes.zw) * vec2(1.0, 1.0 / aspect);
  float we = max(1.0 - sstep(eyeR.x, eyeR.y, length(e1)), 1.0 - sstep(eyeR.x, eyeR.y, length(e2)));
  d += eyeOff / grid * we;
  return d;
}
bool inside(vec2 p) { return p.x >= 0.0 && p.y >= 0.0 && p.x <= 1.0 && p.y <= 1.0; }
void main() {
  vec2 ex = vec2(logo.z, 0.0), ey = vec2(0.0, logo.w);
  LC = FB(logo.xy);
  LX = 0.5 * (FB(logo.xy + ex) - FB(logo.xy - ex));
  LY = 0.5 * (FB(logo.xy + ey) - FB(logo.xy - ey));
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

let meta = null
let figW = 1
let figH = 1
let ready = false
let box = { x0: 0, y0: 0, x1: 1, y1: 1 }
// Picture points (in the 1986 x 2000 source): iris centres, the neck pivot.
const SRC = { w: 1986, h: 2000, eyeL: [848, 340], eyeR: [1010, 313], pivot: [905, 560] }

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
function warpTextures(data, prefix) {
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
    gl.uniform1i(U(prefix + h), unit++)
  }
}
async function loadImage(src) {
  const img = new Image()
  img.src = src
  await img.decode()
  return img
}

async function load() {
  const [img, backImg, layImg] = await Promise.all(['figure.png', 'back.png', 'layers.png'].map(loadImage))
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
  warpTextures(w.head, 'h')
  warpTextures(w.body, 'b')
  gl.uniform2f(U('grid'), meta.w, meta.h)
  gl.uniform1f(U('aspect'), figW / figH)
  const uvx = p => [p[0] / SRC.w, p[1] / SRC.h]
  gl.uniform4f(U('eyes'), ...uvx(SRC.eyeL), ...uvx(SRC.eyeR))
  gl.uniform2f(U('eyeR'), 20 / SRC.w, 36 / SRC.w)
  gl.uniform2f(U('pivot'), ...uvx(SRC.pivot))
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
  const s = Math.min(W / bw, H / bh) * 0.88
  const x = (W - bw * s) / 2 - box.x0 * figW * s
  const y = H - bh * s - H * 0.03 - box.y0 * figH * s
  lay = { s, x, y }
  const cx = px => (px / W) * 2 - 1
  const cy = py => 1 - (py / H) * 2
  gl.uniform4f(U('rect'), cx(x), cy(y), cx(x + figW * s), cy(y + figH * s))
}
window.addEventListener('resize', () => {
  fit()
  placeGear()
})

// A point's displacement (grid px) at sway angle th, from its harmonics.
function at(H, th) {
  let x = 0, y = 0
  for (let h = 0; h < H.length; h++) {
    const c = Math.cos((h + 1) * th) - 1, s = Math.sin((h + 1) * th)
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
  logo: spring(2.6, 0.38),
  butt: spring(2.2, 0.28),
  eyeX: spring(1.6, 0.55), eyeY: spring(1.6, 0.55),
  tilt: spring(1.2, 0.7),
}
// Idle: now and then a slow look to one side and back (head tilts a little).
// Logo jelly: how much it squashes (fraction) and lags (grid px) as the belly swings.
const LOGO = { squash: 0.065, shift: 0.8, soft: 6 }
const IDLE = { gapMin: 6, gapMax: 13, len: 2.6, angle: 0.07 }
let idleWait = 4
// self-check demo: the main process steps time itself (fixed 30 fps), so a
// recording plays back at true speed
let demoNow = null
window.__demo = (t, idleNow) => { demoNow = t; if (idleNow) { idle = null; idleWait = 0 } }
let idle = null // { t, side }

let phase = 0
let amp = LEVELS[0].amp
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
  const sx = 1 - LOGO.squash * Math.tanh(lagL / LOGO.soft)
  const lShift = LOGO.shift * Math.tanh(lagL / LOGO.soft)
  // bottom: wobbles after the body
  const bLag = step(sp.butt, bx, dt) * 0.8
  // eyes: when shaken hard, they lag the head a little (a few px, no rolling)
  const exLag = step(sp.eyeX, headX, dt), eyLag = step(sp.eyeY, headY, dt)
  const lim = 1.3 // grid px (~5 px on the picture)
  const eX = Math.max(-lim, Math.min(lim, exLag * 0.35)) * busy
  const eY = Math.max(-lim * 0.6, Math.min(lim * 0.6, eyLag * 0.25)) * busy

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
  tiltT += fast * 0.035 * Math.sin(th * 2 + 0.6)
  step(sp.tilt, tiltT, dt)

  const kc = [1, 2, 3, 4].map(h => Math.cos(h * th) - 1)
  const ks = [1, 2, 3, 4].map(h => Math.sin(h * th))
  gl.uniform4f(U('kc'), ...kc)
  gl.uniform4f(U('ks'), ...ks)
  gl.uniform1f(U('ampB'), amp)
  gl.uniform1f(U('ampH'), ampH)
  gl.uniform2f(U('hairOff'), hairX, hairY)
  gl.uniform2f(U('eyeOff'), eX, eY)
  gl.uniform1f(U('tilt'), sp.tilt.x)
  gl.uniform2f(U('squash'), sx, 1 / sx)
  gl.uniform2f(U('logoShift'), lShift, 0)
  gl.uniform2f(U('butt'), bLag, 0)
  gl.clearColor(0, 0, 0, 0)
  gl.clear(gl.COLOR_BUFFER_BIT)
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  requestAnimationFrame(frame)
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
