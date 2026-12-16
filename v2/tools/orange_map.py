"""Copy the orange DA's motion onto SM, one level at a time ("teacher and pupil").

Input: the recordings from tools/orange_rec (rest.json, lv0..lv4.json): every mesh
vertex of the orange Live2D model on a fixed 30 fps clock.
For each level each vertex's path is fitted with 4 harmonics of the sway phase
(the orange's own phase, so speed and timing are the same). The fitted motion is
spread over the orange's picture (triangle by triangle, front mesh wins), carried
onto SM's picture by matching points (eyes, mouth, logo, the outline) and saved as
SM's warp: app/warp_lv<k>.bin (+ app/warp.json "levels").

Run from v2/:  python tools/orange_map.py <recordings dir>
"""
import json
import os
import sys

import numpy as np
from PIL import Image

REC = sys.argv[1]
APP = os.path.join(os.path.dirname(__file__), '..', 'app')
NH = 4
meta = json.load(open(os.path.join(APP, 'warp.json')))
GW, GH = meta['w'], meta['h']

# ---------------- the orange: rest pose, meshes, fitted motion ----------------
R = json.load(open(os.path.join(REC, 'rest.json')))
meshes = R['meshes']
ids = [m['id'] for m in meshes]
rest = [np.array(v, dtype=np.float64).reshape(-1, 2) for v in R['frames'][-1]['v']]
R0 = np.concatenate(rest)
start = np.cumsum([0] + [len(r) for r in rest])


def fit_level(lv):
    d = json.load(open(os.path.join(REC, f'lv{lv}.json')))
    ph = np.array([f['phase'] for f in d['frames']])
    V = np.stack([np.concatenate([np.array(x).reshape(-1, 2) for x in f['v']]) for f in d['frames']])
    D = (V - R0).reshape(len(ph), -1)
    cols = [np.ones_like(ph)]
    for h in range(1, NH + 1):
        cols += [np.cos(h * ph), np.sin(h * ph)]
    A = np.stack(cols, 1)
    X = np.linalg.lstsq(A, D, rcond=None)[0].reshape(1 + 2 * NH, -1, 2)
    # per vertex: [Cx, Cy, Sx, Sy] for each harmonic (the mean offset is dropped:
    # SM's picture is the middle of the swing)
    return np.stack([np.concatenate([X[1 + 2 * h], X[2 + 2 * h]], 1) for h in range(NH)])  # NH, N, 4


def logo_affine(lv):
    """The orange logo's own change of shape (stretch, squeeze, turn) as a 2x2
    matrix per frame, fitted over the print's vertices (centre removed), minus the
    identity, then fitted with harmonics of the phase: [NH][c00 c01 c10 c11 s00 s01 s10 s11].
    It is dimensionless, so it carries over to SM's logo as it is."""
    uv = np.array(meshes[0]['uv']).reshape(-1, 2)
    on = np.hypot((uv[:, 0] - 0.2563) / 0.0635, (uv[:, 1] - 0.6167) / 0.1187) < 1.05
    P0 = rest[0][on]
    X0 = P0 - P0.mean(0)
    xn = X0[:, 0] / np.abs(X0[:, 0]).max()  # -1 .. 1 across the print
    d = json.load(open(os.path.join(REC, f'lv{lv}.json')))
    ph = np.array([f['phase'] for f in d['frames']])
    # Y ~ A X0 + t * xn * X0: the 2x2 change of shape, plus t: one side bigger,
    # the other smaller (the print turning on the round belly, like 3D)
    M = []
    for f in d['frames']:
        P = np.array(f['v'][0]).reshape(-1, 2)[on]
        Y = P - P.mean(0)
        sol = np.linalg.lstsq(np.hstack([X0, xn[:, None] * X0]), Y, rcond=None)[0]  # 4 x 2
        A = sol[:2].T
        t = 0.5 * (sol[2, 0] + sol[3, 1])
        M.append(list((A - np.eye(2)).ravel()) + [t])
    M = np.array(M)
    cols = [np.ones_like(ph)]
    for h in range(1, NH + 1):
        cols += [np.cos(h * ph), np.sin(h * ph)]
    C = np.linalg.lstsq(np.stack(cols, 1), M, rcond=None)[0]
    A = [list(map(float, np.concatenate([C[1 + 2 * h, :4], C[2 + 2 * h, :4]]))) for h in range(NH)]
    T = [[float(C[1 + 2 * h, 4]), float(C[2 + 2 * h, 4])] for h in range(NH)]
    return A, T


# the picture the motion is spread over: orange local px, at half size
S = 0.5
OX0, OY0 = 0.0, -40.0
OW, OH = int(1020 * S), int(1060 * S)
front = [i for i, m in enumerate(meshes) if m['opacity'] > 0.9]
front.sort(key=lambda i: meshes[i]['order'])
tri_id = -np.ones((OH, OW), np.int64)
bary = np.zeros((OH, OW, 3))
tris = []  # global vertex indices
# the orange's texture: a mesh only counts where its picture is solid (the head
# mesh runs over the eyes, but is clear there: the eyes, which slide further
# when the head turns, are what shows)
TEX = np.array(Image.open(r'D:\Download\Github project\wobble-buddy\app\model\buddy.2048\texture_00.png').convert('RGBA'))[..., 3]
TH, TW = TEX.shape
for i in front:
    idx = np.array(meshes[i]['idx']).reshape(-1, 3)
    uvm = np.array(meshes[i]['uv']).reshape(-1, 2)
    for t in idx:
        g = t + start[i]
        P = (R0[g] - [OX0, OY0]) * S
        x0, y0 = np.floor(P.min(0)).astype(int)
        x1, y1 = np.ceil(P.max(0)).astype(int)
        x0, y0 = max(x0, 0), max(y0, 0)
        x1, y1 = min(x1, OW - 1), min(y1, OH - 1)
        if x1 < x0 or y1 < y0:
            continue
        X, Y = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
        (ax, ay), (bx, by), (cx, cy) = P
        den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
        if abs(den) < 1e-9:
            continue
        l0 = ((by - cy) * (X - cx) + (cx - bx) * (Y - cy)) / den
        l1 = ((cy - ay) * (X - cx) + (ax - cx) * (Y - cy)) / den
        l2 = 1 - l0 - l1
        inside = (l0 >= -1e-6) & (l1 >= -1e-6) & (l2 >= -1e-6)
        U_ = l0 * uvm[t[0], 0] + l1 * uvm[t[1], 0] + l2 * uvm[t[2], 0]
        V_ = l0 * uvm[t[0], 1] + l1 * uvm[t[1], 1] + l2 * uvm[t[2], 1]
        alpha = TEX[np.clip(((1 - V_) * TH).astype(int), 0, TH - 1), np.clip((U_ * TW).astype(int), 0, TW - 1)]
        inside &= alpha > 100
        if not inside.any():
            continue
        k = len(tris)
        tris.append(g)
        sl = (slice(y0, y1 + 1), slice(x0, x1 + 1))
        tri_id[sl][inside] = k  # later (front) meshes overwrite
        b = np.stack([l0, l1, l2], -1)
        bary[sl][inside] = b[inside]
tris = np.array(tris)
covered = tri_id >= 0
print('orange picture', OW, OH, 'covered', covered.mean().round(3))


def box(a, r, ax):
    a = np.moveaxis(a, ax, 0)
    p = np.pad(a, [(r + 1, r)] + [(0, 0)] * (a.ndim - 1), mode='edge')
    c = np.cumsum(p, 0)
    return np.moveaxis((c[2 * r + 1:] - c[:-2 * r - 1]) / (2 * r + 1), 0, ax)


def blur(a, s):
    r = max(1, int(round(s * 0.87)))
    for _ in range(3):
        a = box(box(a, r, 0), r, 1)
    return a


def spread(vals):
    """vals: N x C per vertex -> OH x OW x C image; outside the figure extended smoothly."""
    C = vals.shape[1]
    t = np.where(covered, tri_id, 0)
    g = tris[t]  # OH, OW, 3
    img = (vals[g] * bary[..., None]).sum(2)
    img[~covered] = 0
    # fill outside: normalised blurs at growing sizes (inside stays as it is)
    out = img.copy()
    have = covered.astype(np.float64)
    for s in (2, 4, 8, 16, 32, 64):
        num = blur(img * covered[..., None], s)
        den = blur(covered.astype(np.float64), s)[..., None]
        fill = num / np.maximum(den, 1e-6)
        w = (have == 0) & (den[..., 0] > 1e-3)
        out[w] = fill[w]
        have[w] = 1
    return out


# ---------------- matching points: SM picture px <-> orange local px ----------------
fig = np.array(Image.open(os.path.join(APP, 'figure.png')).convert('RGBA'))
FH_, FW_ = fig.shape[:2]
k = FW_ / 1986.0
G = {'eyeL': np.array([848, 340]) * k, 'eyeR': np.array([1010, 313]) * k, 'mouth': np.array([950, 477]) * k,
     'logo': np.array([meta['logo']['u'] * FW_, meta['logo']['v'] * FH_])}
c = lambda mid: rest[ids.index(mid)].mean(0)
uv0 = np.array(meshes[0]['uv']).reshape(-1, 2)
dl = np.hypot((uv0[:, 0] - 0.2563) / 0.0635, (uv0[:, 1] - 0.6167) / 0.1187)
O = {'eyeL': c('ArtMesh10'), 'eyeR': c('ArtMesh9'), 'mouth': c('ArtMesh7'), 'logo': rest[0][dl < 1].mean(0)}


def outline(mask, sx, sy, ox, oy):
    ys, xs = np.nonzero(mask)
    pts = {}
    i = np.argmin(xs); pts['left'] = (xs[i], ys[i])
    i = np.argmax(xs); pts['right'] = (xs[i], ys[i])
    i = np.argmax(ys); pts['bottom'] = (np.median(xs[ys >= ys.max() - 2]), ys.max())
    i = np.argmin(ys); pts['top'] = (np.median(xs[ys <= ys.min() + 2]), ys.min())
    y0, y1 = ys.min(), ys.max()
    for f in (0.35, 0.55, 0.75, 0.9):
        yy = int(y0 + f * (y1 - y0))
        row = np.nonzero(mask[yy])[0]
        pts[f'l{f}'] = (row.min(), yy)
        pts[f'r{f}'] = (row.max(), yy)
    return {n: np.array([(x + 0.5) / sx + ox, (y + 0.5) / sy + oy]) for n, (x, y) in pts.items()}


G.update(outline(fig[..., 3] > 128, 1, 1, 0, 0))
O.update(outline(covered, S, S, OX0, OY0))
names = list(G)
gp = np.array([G[n] for n in names])
op = np.array([O[n] for n in names])
for n in names:
    print(f'{n:7s} SM {G[n].round(0)}  orange {O[n].round(0)}')


def tps(src, dst, lam=1e-3):
    n = len(src)
    sc = np.ptp(src, 0).max()
    s = src / sc
    d2 = ((s[:, None] - s[None]) ** 2).sum(-1)
    K = np.where(d2 > 0, d2 * np.log(d2 + 1e-12), 0) + lam * np.eye(n)
    P = np.hstack([np.ones((n, 1)), s])
    A = np.zeros((n + 3, n + 3))
    A[:n, :n] = K; A[:n, n:] = P; A[n:, :n] = P.T
    b = np.zeros((n + 3, 2)); b[:n] = dst
    w = np.linalg.solve(A, b)

    def f(q):
        q = q / sc
        d2 = ((q[:, None] - s[None]) ** 2).sum(-1)
        U = np.where(d2 > 0, d2 * np.log(d2 + 1e-12), 0)
        return U @ w[:n] + np.hstack([np.ones((len(q), 1)), q]) @ w[n:]
    return f


to_orange = tps(gp, op)
# size ratio (orange px -> SM picture px), per axis, from the outlines
rx = (G['right'][0] - G['left'][0]) / (O['right'][0] - O['left'][0])
ry = (G['bottom'][1] - G['top'][1]) / (O['bottom'][1] - O['top'][1])
print('scale orange->SM picture', round(rx, 3), round(ry, 3))

# SM's warp grid: GW x GH over the picture; grid px = picture px * GW / FW_
gs = GW / FW_
gx, gy = np.meshgrid((np.arange(GW) + 0.5) / gs, (np.arange(GH) + 0.5) / (GH / FH_))
q = to_orange(np.stack([gx.ravel(), gy.ravel()], 1))
qx = np.clip((q[:, 0] - OX0) * S - 0.5, 0, OW - 1.001)
qy = np.clip((q[:, 1] - OY0) * S - 0.5, 0, OH - 1.001)
ix, iy = np.floor(qx).astype(int), np.floor(qy).astype(int)
fx, fy = (qx - ix)[:, None], (qy - iy)[:, None]


def sample(img):
    a = img[iy, ix] * (1 - fx) + img[iy, ix + 1] * fx
    b = img[iy + 1, ix] * (1 - fx) + img[iy + 1, ix + 1] * fx
    return a * (1 - fy) + b * fy


SCALE = 64
# SM's layers on the warp grid: the head (layers.png red) slides over the body,
# as the orange's head does; inside each layer the motion is smoothed so the
# picture (one sheet) is never torn where the orange has separate meshes
lay = np.array(Image.open(os.path.join(APP, 'layers.png')).convert('RGB').resize((GW, GH), Image.BILINEAR)).astype(np.float64) / 255
alpha = np.array(Image.open(os.path.join(APP, 'figure.png')).convert('RGBA').resize((GW, GH), Image.BILINEAR))[..., 3] / 255
backA = np.array(Image.open(os.path.join(APP, 'back.png')).convert('RGBA').resize((GW, GH), Image.BILINEAR))[..., 3] / 255
headM = (lay[..., 0] > 0.5) & (alpha > 0.3)
bodyM = (np.maximum(alpha, backA) > 0.3) & ~headM
SIG = {'head': 9.0, 'body': 7.0}  # grid px


def layer_field(g, M, sig):
    """smooth g (GH, GW, C) inside mask M, then carry it on smoothly outside"""
    m = M.astype(np.float64)[..., None]
    num = blur(g * m, sig)
    den = blur(m, sig)
    inner = num / np.maximum(den, 1e-6)
    out = np.where(M[..., None], inner, 0)
    have = M.copy()
    for s2 in (4, 8, 16, 32, 64):
        n2 = blur(out * have[..., None], s2)
        d2 = blur(have.astype(np.float64)[..., None], s2)
        w = (~have) & (d2[..., 0] > 1e-3)
        out[w] = (n2 / np.maximum(d2, 1e-6))[w]
        have = have | w
    return out


levels = []
packs = {'head': [], 'body': []}
for lv in range(5):
    Hc = fit_level(lv)  # NH, N, 4
    vals = Hc.transpose(1, 0, 2).reshape(len(R0), NH * 4)
    img = spread(vals)
    g = sample(img).reshape(GH, GW, NH * 4)
    # orange px -> SM grid px
    sc = np.tile([rx * gs, ry * gs, rx * gs, ry * gs], NH)
    g = g * sc
    fields = {n: layer_field(g, M, SIG[n]).reshape(GH, GW, NH, 4) for n, M in (('head', headM), ('body', bodyM))}
    for n in packs:
        packs[n].append(fields[n].transpose(2, 0, 1, 3))  # NH, GH, GW, 4

    def pt(f, u, v):
        return f[min(GH - 1, int(v * GH)), min(GW - 1, int(u * GW))]
    L = meta['logo']
    lA, lT = logo_affine(lv)
    levels.append({'logoA': lA, 'logoT': lT,
                   'head': pt(fields['head'], 940 * k / FW_, 320 * k / FH_).tolist(),
                   'butt': pt(fields['body'], 0.5, 0.9).tolist(),
                   'logo': pt(fields['body'], L['u'], L['v']).tolist()})
    print(f'lv{lv}: logo h1 x {levels[-1]["logo"][0][0]:.1f},{levels[-1]["logo"][0][2]:.1f}  head h1 x {levels[-1]["head"][0][0]:.1f},{levels[-1]["head"][0][2]:.1f}')
for n in packs:
    a = np.stack(packs[n])  # 5, NH, GH, GW, 4: smooth, so stored at half size
    h2, w2 = GH // 2, GW // 2
    a = a[:, :, :h2 * 2, :w2 * 2].reshape(5, NH, h2, 2, w2, 2, 4).mean((3, 5))
    q = np.clip(np.round(a * SCALE), -32767, 32767).astype(np.int16)
    q.tofile(os.path.join(APP, f'warp_orange_{n}.bin'))
for lv in range(5):
    f = os.path.join(APP, f'warp_lv{lv}.bin')
    if os.path.exists(f):
        os.remove(f)
meta['levels'] = levels
meta['orangeScale'] = SCALE
meta['orangeW'], meta['orangeH'], meta['orangeNH'] = GW // 2, GH // 2, NH
json.dump(meta, open(os.path.join(APP, 'warp.json'), 'w'))
print('saved warp_orange_head.bin, warp_orange_body.bin and warp.json levels')
