"""Behind the head (back.png): a soft shadow between the arms instead of a flat slab.

When the head sways and tilts, what was behind it shows. The old fill was a dark
rectangle with a hard square top; this one keeps its shadow colour but gets a
rounded top that dips between the hands and fades in softly, plus fur grain.
Above that curve it is clear, so a tilted head shows nothing behind it.
Run from v2/:  python tools/back_fill.py   (keeps app/back_slab.png as the original)
"""
import os
import numpy as np
from PIL import Image, ImageFilter

APP = os.path.join(os.path.dirname(__file__), '..', 'app')


def _box(a, r, ax):
    # running mean of width 2r+1 along one axis (edges padded)
    a = np.moveaxis(a, ax, 0)
    p = np.pad(a, [(r + 1, r)] + [(0, 0)] * (a.ndim - 1), mode='edge')
    c = np.cumsum(p, 0)
    return np.moveaxis((c[2 * r + 1:] - c[:-2 * r - 1]) / (2 * r + 1), 0, ax)


def blur(a, s):
    # three box passes ~ a Gaussian of sigma s (numpy only)
    a = np.asarray(a, dtype=np.float32)
    r = max(1, int(round(s * 0.87)))
    for _ in range(3):
        a = _box(_box(a, r, 0), r, 1)
    return a


src = os.path.join(APP, 'back_slab.png')
if not os.path.exists(src):
    Image.open(os.path.join(APP, 'back.png')).save(src)
b = np.array(Image.open(src).convert('RGBA')).astype(np.float32)
f = np.array(Image.open(os.path.join(APP, 'figure.png')).convert('RGBA')).astype(np.float32)
l = np.array(Image.open(os.path.join(APP, 'layers.png')).convert('RGB')).astype(np.float32)
H, W = b.shape[:2]

# the slab: where back differs from the picture (the head was cut out there)
slab = (np.abs(b[..., :3] - f[..., :3]).sum(-1) > 30) & (b[..., 3] > 128)
slab = np.array(Image.fromarray((slab * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5))) > 0
ys, xs = np.nonzero(slab)
x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
xc, hw = (x0 + x1) / 2, (x1 - x0) / 2

under_head = blur(l[..., 0] > 128, 3) > 0.02  # at rest the head hides all of this
X, Y = np.meshgrid(np.arange(W), np.arange(H))
u = np.clip((X - xc) / hw, -1, 1)
# rounded top: just under the hands' tops at the sides, dips in the middle; soft edge
top = y0 + 36 + 48 * (1 - u ** 2) ** 1.5
alpha_top = np.clip((Y - top) / 16, 0, 1)
alpha_top = alpha_top * alpha_top * (3 - 2 * alpha_top)

# keep the slab's own shadow colour; a touch darker near its new top, fur grain
rng = np.random.default_rng(7)
n = rng.normal(0, 1, (H, W)).astype(np.float32)
n = 0.6 * n + 0.4 * blur(n, 1.2) * 3
dark = 1 - 0.18 * np.clip(1 - (Y - top) / 40, 0, 1)
col = np.clip(b[..., :3] * (dark * (1 + 0.05 * n))[..., None], 0, 255)

out = b.copy()
m = slab | (under_head & (Y < y1))
out[..., :3] = np.where(slab[..., None], col, b[..., :3])
out[..., 3] = np.where(m, b[..., 3] * alpha_top, b[..., 3])
Image.fromarray(out.clip(0, 255).astype(np.uint8)).save(os.path.join(APP, 'back.png'))
print('slab', x0, x1, y0, y1, 'pixels', int(m.sum()))
