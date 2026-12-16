"""How much each bit of hair may swing sideways (layers.png blue channel).

The hairline stays put: a single picture has nothing under the hair to show, so
hair sliding off the forehead would drag the forehead along (a stretched band, a
dark line). The weight is 0 where the hair meets the face, ears or arms and grows
with the distance from them, so the fluffy top swings most. Outside the hair it
carries on a little so the outline moves cleanly; it is smoothed so nothing tears.
Run from v2/:  python tools/hair_sway_weight.py   (keeps app/layers_before_sway.png)
"""
import os
import numpy as np
from PIL import Image, ImageFilter

APP = os.path.join(os.path.dirname(__file__), '..', 'app')
src = os.path.join(APP, 'layers_before_sway.png')
if not os.path.exists(src):
    Image.open(os.path.join(APP, 'layers.png')).save(src)
lay = np.array(Image.open(src).convert('RGB'))
f = np.array(Image.open(os.path.join(APP, 'figure.png')).convert('RGBA')).astype(int)
H, W = f.shape[:2]
r, g, b, a = f[..., 0], f[..., 1], f[..., 2], f[..., 3]

head = np.zeros((H, W), bool)
head[: int(H * 0.45)] = True
skin = (g > 100) & (g > r + 40) & (a > 200) & head          # face, ears, arms near the head
hair = (g < 95) & (a > 20) & head & (lay[..., 0] > 60)       # the hair (head layer, dark)


def grow(m, px):
    im = Image.fromarray((m * 255).astype(np.uint8))
    for _ in range(px // 2):
        im = im.filter(ImageFilter.MaxFilter(5))
    return np.array(im) > 0


# distance from the skin, in steps of 4 px, up to 48 px
dist = np.full((H, W), 48.0)
m = skin.copy()
for d in range(0, 48, 4):
    newly = m & (dist == 48.0)
    dist[newly] = d
    m = grow(m, 4)
w = np.clip(dist / 44.0, 0, 1)
w = w * w * (3 - 2 * w)
region = grow(hair, 24) & ~skin
w = np.where(region, w, 0.0)
w = np.array(Image.fromarray((w * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(5))).astype(float) / 255
w = np.where(skin, 0.0, w)
w = np.array(Image.fromarray((w * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2)))
out = lay.copy()
out[..., 2] = w
Image.fromarray(out).save(os.path.join(APP, 'layers.png'))
print('hair px', int(hair.sum()), 'weight>0.5 px', int((w > 127).sum()))
