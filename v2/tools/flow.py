# Measure how every pixel of the reference GIF moves relative to frame 0
# (frame 0 == the static picture), so the same motion can drive the HD cut-out.
import cv2, numpy as np
from PIL import Image, ImageSequence
fr=[np.asarray(f.convert('RGB')) for f in ImageSequence.Iterator(Image.open('orig_green_wobble.gif'))]
H,W=fr[0].shape[:2]
def mask(rgb):
    hsv=cv2.cvtColor(rgb,cv2.COLOR_RGB2HSV); s=hsv[...,1].astype(int); v=hsv[...,2].astype(int)
    m=(((s>70)&(v>40))|((v<120)&(s>25))).astype(np.uint8)
    m=cv2.morphologyEx(m,cv2.MORPH_OPEN,np.ones((3,3),np.uint8))
    m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((7,7),np.uint8))
    n,l,st,_=cv2.connectedComponentsWithStats(m); m=(l==np.argmax(st[1:,4])+1).astype(np.uint8)
    ff=m.copy(); z=np.zeros((H+2,W+2),np.uint8); cv2.floodFill(ff,z,(0,0),1); m|=(ff==0).astype(np.uint8)
    return m
def fill_out(f,m):
    # flow outside the figure: spread from inside (normalized convolution, coarse to fine)
    out=f.copy(); mm=m.astype(np.float32)
    acc=np.zeros_like(f); wsum=np.zeros(m.shape,np.float32)
    for sig in (4,10,25,60):
        w=cv2.GaussianBlur(mm,(0,0),sig)
        num=np.dstack([cv2.GaussianBlur(f[...,c]*mm,(0,0),sig) for c in (0,1)])
        est=num/np.maximum(w,1e-6)[...,None]
        take=(wsum<1e-3)&(w>1e-3)
        acc[take]=est[take]; wsum[take]=1
    out[m==0]=acc[m==0]
    return out
g=[cv2.cvtColor(x,cv2.COLOR_RGB2GRAY) for x in fr]
flows=[]
for t in range(len(fr)):
    if t==0: flows.append(np.zeros((H,W,2),np.float32)); continue
    f=cv2.calcOpticalFlowFarneback(g[t],g[0],None,0.5,5,21,5,7,1.5,cv2.OPTFLOW_FARNEBACK_GAUSSIAN)
    f=fill_out(f,mask(fr[t]))
    f=np.dstack([cv2.GaussianBlur(f[...,c],(0,0),2.0) for c in (0,1)])
    flows.append(f)
flows=np.array(flows)
# one 16-frame cycle: average the two cycles in the GIF
cyc=np.array([ (flows[k]+flows[k+16])/2 if k+16<len(flows) else flows[k] for k in range(16)])
np.save('flows_raw.npy',flows); np.save('cycle.npy',cyc)
# check: warp frame 0 by each flow, compare with the real frame
err=[]
gx,gy=np.meshgrid(np.arange(W,dtype=np.float32),np.arange(H,dtype=np.float32))
for t in range(len(fr)):
    w=cv2.remap(fr[0],gx+flows[t][...,0],gy+flows[t][...,1],cv2.INTER_LINEAR)
    err.append(np.abs(w.astype(int)-fr[t]).mean())
print('warp error per frame', [round(e,1) for e in err])
print('max |flow| px', float(np.abs(flows).max()))
