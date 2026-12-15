import cv2, numpy as np, sys
from PIL import Image, ImageSequence
flows=np.load(sys.argv[1]) if len(sys.argv)>1 else np.load('flows_raw.npy')
ref=[np.asarray(f.convert('RGB')) for f in ImageSequence.Iterator(Image.open('orig_green_wobble.gif'))]
cut=np.asarray(Image.open('green_cut.png'))
HH,WW=cut.shape[:2]; H,W=ref[0].shape[:2]; s=WW/W
gx,gy=np.meshgrid(np.arange(WW,dtype=np.float32),np.arange(HH,dtype=np.float32))
out=[];crops=[]
for t in range(len(ref)):
    f=cv2.resize(flows[t%len(flows)],(WW,HH),interpolation=cv2.INTER_CUBIC)*s
    w=cv2.remap(cut,gx+f[...,0],gy+f[...,1],cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT)
    bg=np.full((HH,WW,3),200,np.uint8); a=w[...,3:4]/255.0
    comp=(w[...,:3]*a+bg*(1-a)).astype(np.uint8)
    small=cv2.resize(comp,(W,H),interpolation=cv2.INTER_AREA)
    out.append(Image.fromarray(np.hstack([ref[t],small])))
    crops.append(comp[0:1300,0:1986])
out[0].save('check.gif',save_all=True,append_images=out[1:],duration=40,loop=0)
sel=[crops[i] for i in (2,3,6,10,18,26)]
sheet=np.vstack([np.hstack(sel[:3]),np.hstack(sel[3:])])
Image.fromarray(sheet).resize((sheet.shape[1]//2,sheet.shape[0]//2)).save('check_zoom.png')
