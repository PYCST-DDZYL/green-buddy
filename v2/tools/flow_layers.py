# Forward flow (rest -> frame t) of the reference GIF, split by layer: the head's
# own motion and the body's own motion, each spread smoothly beyond its pixels,
# then each pixel's path fitted with harmonics of the sway. The app inverts it.
import cv2, numpy as np, json
from PIL import Image, ImageSequence
NH=4; P=15.5
fr=[np.asarray(f.convert('RGB')) for f in ImageSequence.Iterator(Image.open('orig_green_wobble.gif'))]
T=len(fr); H,W=fr[0].shape[:2]
g=[cv2.cvtColor(x,cv2.COLOR_RGB2GRAY) for x in fr]
cut=np.asarray(Image.open('green_cut.png'))[...,3]
head=cv2.resize(np.load('head_mask.npy').astype(np.uint8),(W,H),interpolation=cv2.INTER_NEAREST)
fig=(cv2.resize(cut,(W,H),interpolation=cv2.INTER_AREA)>128).astype(np.uint8)
headE=cv2.erode(head,np.ones((7,7),np.uint8))
bodyE=cv2.erode(fig&(1-cv2.dilate(head,np.ones((9,9),np.uint8))),np.ones((5,5),np.uint8))
def spread(f,m):
    mm=m.astype(np.float32); res=f.copy(); done=mm>0
    for sig in (3,8,20,50,120):
        w=cv2.GaussianBlur(mm,(0,0),sig)
        est=np.dstack([cv2.GaussianBlur(f[...,c]*mm,(0,0),sig) for c in (0,1)])/np.maximum(w,1e-8)[...,None]
        take=(~done)&(w>1e-4); res[take]=est[take]; done|=take
    sm=np.dstack([cv2.GaussianBlur(res[...,c],(0,0),5) for c in (0,1)])
    k=cv2.GaussianBlur(mm,(0,0),2)[...,None]
    return res*k+sm*(1-k)
dis=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
FH=np.zeros((T,H,W,2),np.float32); FB=np.zeros((T,H,W,2),np.float32)
for t in range(1,T):
    F=dis.calc(g[0],g[t],None)
    FH[t]=spread(F,headE); FB[t]=spread(F,bodyE)
tt=np.arange(T); cols=[np.ones(T)]
for h in range(1,NH+1): cols+=[np.cos(2*np.pi*h*tt/P),np.sin(2*np.pi*h*tt/P)]
X=np.array(cols).T
def fit(Fs,sig):
    c,*_=np.linalg.lstsq(X,Fs.reshape(T,-1),rcond=None); c=c.reshape(len(cols),H,W,2)
    c=np.array([np.dstack([cv2.GaussianBlur(x[...,k],(0,0),sig) for k in (0,1)]) for x in c])
    lay=np.zeros((NH,H,W,4),np.float32)
    for h in range(NH): lay[h,...,0:2]=c[1+2*h]; lay[h,...,2:4]=c[2+2*h]
    return lay
LH=fit(FH,4.0); LB=fit(FB,2.0)
for name,L in (('head',LH),('body',LB)):
    np.clip(np.round(L*64),-32767,32767).astype('<i2').tofile(f'../app/warp_{name}.bin')
    print(name,'max px',round(float(np.abs(L).max()),1))
# where the logo is, and its lateral motion per harmonic (for the squash)
cut3=np.asarray(Image.open('green_cut.png'))[...,:3]
wht=((cut3.min(2)>215)&(np.asarray(Image.open('green_cut.png'))[...,3]>200)); ys,xs=np.nonzero(wht[900:,:]); ys=ys+900
lc=(xs.mean()/cut.shape[1], ys.mean()/cut.shape[0]); lr=((xs.max()-xs.min())/2/cut.shape[1],(ys.max()-ys.min())/2/cut.shape[0])
px,py=int(lc[0]*W),int(lc[1]*H)
logo=[[float(LB[h,py,px,0]),float(LB[h,py,px,2])] for h in range(NH)]
def pt(L,x,y):
    X=int(x/cut.shape[1]*W); Y=int(y/cut.shape[0]*H)
    return [[float(L[h,Y,X,0]),float(L[h,Y,X,1]),float(L[h,Y,X,2]),float(L[h,Y,X,3])] for h in range(NH)]
json.dump({'head':pt(LH,930,300),'butt':pt(LB,1000,1780),'w':W,'h':H,'nh':NH,'period':P,'scale':64,'refHz':2*1000/(31*40),
  'logo':{'u':lc[0],'v':lc[1],'ru':lr[0],'rv':lr[1],'x':logo}},open('../app/warp.json','w'),indent=1)
print('logo',lc,lr,logo)
