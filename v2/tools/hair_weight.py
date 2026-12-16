# How much each spot moves with the hair (layers.png blue channel): the whole
# head of hair as one piece, 1 on the hair, fading smoothly to 0 over the
# forehead and temples so the face never tears. Run inside v2/.
from PIL import Image
import numpy as np, cv2
fig = np.asarray(Image.open('app/figure.png').convert('RGBA'))
lay = np.asarray(Image.open('app/layers.png')).copy()
hsv = cv2.cvtColor(fig[..., :3], cv2.COLOR_RGB2HSV)
h, s, v = [hsv[..., i].astype(int) for i in range(3)]
green = (h > 55) & (h < 105) & (s > 50)
brown = ((h < 35) | (h > 160)) & (v < 150) & (fig[..., 3] > 60) & ~green
brown[260:] = False                      # below the ears: arm bands, not hair
brown &= lay[..., 0] > 100               # only on the head layer
n, lab, st, _ = cv2.connectedComponentsWithStats(brown.astype(np.uint8))
keep = 1 + np.argmax(st[1:, 4])          # the big mass of hair (not the brows)
hair = (lab == keep).astype(np.uint8)
hair = cv2.morphologyEx(hair, cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8))
# reach a little past the hair outline so its edge moves with it
W = cv2.GaussianBlur(cv2.dilate(hair, np.ones((35, 35), np.uint8)).astype(np.float32), (0, 0), 10)
W = np.clip(W * 1.25, 0, 1)
# the face (skin, eyes, brows) stays put: fade the weight out over it
face = (lay[..., 0] > 100) & ~cv2.dilate(hair, np.ones((5, 5), np.uint8)).astype(bool)
face_s = cv2.GaussianBlur(face.astype(np.float32), (0, 0), 7)
W = W * (1 - np.clip(face_s * 1.4, 0, 1) * (1 - hair))
W = cv2.GaussianBlur(W, (0, 0), 3)
lay[..., 2] = (np.clip(W, 0, 1) * 255).astype(np.uint8)
Image.fromarray(lay).save('app/layers.png')
ys, xs = np.nonzero(hair)
print('hair box', xs.min(), ys.min(), xs.max(), ys.max(), 'px', hair.sum())
