# Closed-mouth version of the figure: the open mouth (teeth, tongue, dark
# inside) is filled with the face's own fur, and a soft closed smile is drawn
# along the lips. Run inside v2/: python tools/mouth_closed.py
from PIL import Image
import numpy as np, cv2

f = np.asarray(Image.open('app/figure.png').convert('RGBA')).copy()
x0, y0, x1, y1 = 480, 230, 680, 340
c = f[y0:y1, x0:x1, :3].astype(np.float32)
hsv = cv2.cvtColor(f[y0:y1, x0:x1, :3], cv2.COLOR_RGB2HSV)
h, s = hsv[..., 0].astype(int), hsv[..., 1].astype(int)
green = (h > 60) & (h < 100) & (s > 60)
n, lab, st, _ = cv2.connectedComponentsWithStats((~green).astype(np.uint8))
# the mouth: the blob in the middle of the crop (not the belly at the bottom)
cand = [i for i in range(1, n) if st[i, 4] > 500 and st[i, 1] + st[i, 3] < 95]
mouth = (lab == cand[0]).astype(np.uint8)
mx, my, mw, mh = st[cand[0], :4]

# lip line: a smooth smile curve a little below the upper lip, corner to corner
xs = np.arange(mx, mx + mw)
top = np.array([np.nonzero(mouth[:, x])[0].min() for x in xs], float)
bot = np.array([np.nonzero(mouth[:, x])[0].max() for x in xs], float)
pf = np.polyfit(xs, top + (bot - top) * 0.32, 3)

yy, xx = np.mgrid[0:c.shape[0], 0:c.shape[1]].astype(np.float32)
# skin colour: average of nearby *green* pixels only (never the belly or teeth)
hole = cv2.dilate(mouth, np.ones((5, 5), np.uint8), iterations=3)
others = ((~green) & (mouth == 0)).astype(np.uint8)  # belly etc.
known = (green & (hole == 0) & (cv2.dilate(others, np.ones((25, 25), np.uint8)) == 0)).astype(np.float32)
# fill everything that is not plain face fur from the fur around it
unk = (1 - known).astype(np.uint8) * 255
base = cv2.inpaint(f[y0:y1, x0:x1, :3], unk, 15, cv2.INPAINT_TELEA).astype(np.float32)
base = cv2.GaussianBlur(base, (0, 0), 4)
# fur grain: noise with the same fineness and strength as the face's own fur
hf = c - cv2.GaussianBlur(c, (0, 0), 2.5)
sd = hf[known > 0].std(0)
rng = np.random.default_rng(7)
nz = cv2.GaussianBlur(rng.standard_normal(c.shape[:2]).astype(np.float32), (0, 0), 0.9)
nz = nz / nz.std()
lum = c.mean(2, keepdims=True)
grain = nz[..., None] * sd[None, None, :] * 1.0
fill = base + grain

L = np.polyval(pf, xx)
d = yy - L
u = np.clip((xx - mx + 3) / (mw + 6), 0, 1)
inx = (xx >= mx - 3) & (xx < mx + mw + 3)
taper = np.where(inx, np.sin(np.pi * u) ** 0.6, 0)
dark = np.exp(-(d / 2.1) ** 2) * 0.42 * taper * (0 if __import__('os').environ.get('NOLINE') else 1)          # the closed lips
crease = np.exp(-((d + 3.0) / 3.0) ** 2) * 0.10 * taper  # soft shade above
under = np.exp(-((d - 4.5) / 3.0) ** 2) * 0.06 * taper   # lower lip a touch lighter
fill = fill * (1 - dark[..., None] - crease[..., None]) * (1 + under[..., None])

w = np.clip(cv2.GaussianBlur(hole.astype(np.float32), (0, 0), 2.5) * 1.6, 0, 1)
w = np.maximum(w, np.clip((dark + crease) * 2.0, 0, 1))[..., None]
out = c * (1 - w) + fill * w
f[y0:y1, x0:x1, :3] = np.clip(out, 0, 255).astype(np.uint8)
import os
if os.environ.get('NOLINE'):
    pass
Image.fromarray(f).save(os.environ.get('OUT', 'app/figure_closed.png'))
print('mouth box', mx + x0, my + y0, mw, mh)
