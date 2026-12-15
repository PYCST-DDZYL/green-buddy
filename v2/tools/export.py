# coef.npy (1 + 2*NH, H, W, 2) -> app/warp.bin: NH RGBA layers (a.xy, b.xy) as int16 (px * 64)
import numpy as np, json, os
from PIL import Image
coef=np.load('coef.npy'); K,H,W,_=coef.shape; NH=(K-1)//2
lay=np.zeros((NH,H,W,4),np.float32)
for h in range(NH):
    lay[h,...,0:2]=coef[1+2*h]; lay[h,...,2:4]=coef[2+2*h]
print('max px',float(np.abs(lay).max()))
q=np.clip(np.round(lay*64),-32767,32767).astype('<i2')
os.makedirs('../app',exist_ok=True)
q.tofile('../app/warp.bin')
json.dump({'w':W,'h':H,'nh':NH,'period':15.5,'scale':64,'refHz':2*1000/(31*40)},open('../app/warp.json','w'))
im=Image.open('green_cut.png'); bb=im.getchannel('A').getbbox(); print('bbox',bb, im.size)
im.resize((1200,round(1200*im.height/im.width)),Image.LANCZOS).save('../app/figure.png',optimize=True)
