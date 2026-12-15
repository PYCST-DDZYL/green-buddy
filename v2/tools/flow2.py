# Per-frame DIS flow (frame t -> rest), spread outward from the figure, then
# each pixel's path fitted with harmonics of the 16-frame sway (smooth, looping).
import cv2, numpy as np, sys
from PIL import Image, ImageSequence
NH=int(sys.argv[1]) if len(sys.argv)>1 else 4
SIG=float(sys.argv[2]) if len(sys.argv)>2 else 2.0
fr=[np.asarray(f.convert('RGB')) for f in ImageSequence.Iterator(Image.open('orig_green_wobble.gif'))]
T=len(fr); H,W=fr[0].shape[:2]
g=[cv2.cvtColor(x,cv2.COLOR_RGB2GRAY) for x in fr]
def mask(rgb):
    hsv=cv2.cvtColor(rgb,cv2.COLOR_RGB2HSV); s=hsv[...,1].astype(int); v=hsv[...,2].astype(int)
    m=(((s>70)&(v>40))|((v<120)&(s>25))).astype(np.uint8)
    m=cv2.morphologyEx(m,cv2.MORPH_OPEN,np.ones((3,3),np.uint8))
    m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((7,7),np.uint8))
    n,l,st,_=cv2.connectedComponentsWithStats(m); m=(l==np.argmax(st[1:,4])+1).astype(np.uint8)
    ff=m.copy(); z=np.zeros((H+2,W+2),np.uint8); cv2.floodFill(ff,z,(0,0),1); m|=(ff==0).astype(np.uint8)
    return m
def fill_out(f,m):
    mm=cv2.erode(m,np.ones((5,5),np.uint8)).astype(np.float32)  # edge flow is unreliable
    res=f.copy(); done=mm>0
    for sig in (3,8,20,50,120):
        w=cv2.GaussianBlur(mm,(0,0),sig)
        est=np.dstack([cv2.GaussianBlur(f[...,c]*mm,(0,0),sig) for c in (0,1)])/np.maximum(w,1e-8)[...,None]
        take=(~done)&(w>1e-4)
        res[take]=est[take]; done|=take
    # blend the band at the edge so there is no step
    return res
dis=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
fl=np.zeros((T,H,W,2),np.float32)
for t in range(1,T):
    fl[t]=fill_out(dis.calc(g[t],g[0],None),mask(fr[t]))
P=float(sys.argv[3]) if len(sys.argv)>3 else 15.5; tt=np.arange(T)
cols=[np.ones(T)]
for h in range(1,NH+1): cols+=[np.cos(2*np.pi*h*tt/P),np.sin(2*np.pi*h*tt/P)]
X=np.array(cols).T
coef,*_=np.linalg.lstsq(X,fl.reshape(T,-1),rcond=None)
coef=coef.reshape(len(cols),H,W,2)
coef=np.array([np.dstack([cv2.GaussianBlur(c[...,k],(0,0),SIG) for k in (0,1)]) for c in coef])
def at(ph):  # ph in frames, any real number
    v=coef[0].copy(); k=1
    for h in range(1,NH+1):
        v+=coef[k]*np.cos(2*np.pi*h*ph/P)+coef[k+1]*np.sin(2*np.pi*h*ph/P); k+=2
    return v
rest=at(0.0)
for k in range(len(coef)): pass
np.save('coef.npy',coef)
flows=np.array([at(t)-rest for t in range(T)],np.float32)
np.save('flows_fit.npy',flows)
gx,gy=np.meshgrid(np.arange(W,dtype=np.float32),np.arange(H,dtype=np.float32))
hsv=cv2.cvtColor(fr[0],cv2.COLOR_RGB2HSV); m=cv2.erode((hsv[...,1]>70).astype(np.uint8),np.ones((15,15),np.uint8)).astype(bool)
print('err',[round(float(np.abs(cv2.remap(fr[0],gx+flows[t][...,0],gy+flows[t][...,1],1).astype(int)-fr[t])[m].mean()),1) for t in (2,3,6,11,19,27)])
