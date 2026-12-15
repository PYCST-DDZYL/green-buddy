# Turn the noisy optical flow into a smooth, periodic warp:
#  - keep only reliable flow (inside the figure, forward/backward consistent, textured)
#  - fit a regularized bilinear control grid per frame (no tears, no streaks)
#  - fit each grid node's path over time with a few harmonics of the sway period
import cv2, numpy as np, sys
from PIL import Image, ImageSequence
G=int(sys.argv[1]) if len(sys.argv)>1 else 21
LAM=float(sys.argv[2]) if len(sys.argv)>2 else 30.0
NH=int(sys.argv[3]) if len(sys.argv)>3 else 3
CT=float(sys.argv[4]) if len(sys.argv)>4 else 1.5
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
gx,gy=np.meshgrid(np.arange(W,dtype=np.float32),np.arange(H,dtype=np.float32))
xs=np.linspace(0,W-1,G); ys=np.linspace(0,H-1,G)
def basis(px,py):
    # bilinear weights of points onto the G x G grid -> (N, G*G) as index/weight lists
    fx=px/(W-1)*(G-1); fy=py/(H-1)*(G-1)
    ix=np.clip(np.floor(fx).astype(int),0,G-2); iy=np.clip(np.floor(fy).astype(int),0,G-2)
    ax=fx-ix; ay=fy-iy
    idx=[iy*G+ix,iy*G+ix+1,(iy+1)*G+ix,(iy+1)*G+ix+1]
    w=[(1-ax)*(1-ay),ax*(1-ay),(1-ax)*ay,ax*ay]
    return idx,w
# Laplacian regularizer (second differences in x and y)
R=[]
for j in range(G):
    for i in range(1,G-1):
        r=np.zeros(G*G); r[j*G+i-1]=1; r[j*G+i]=-2; r[j*G+i+1]=1; R.append(r)
for j in range(1,G-1):
    for i in range(G):
        r=np.zeros(G*G); r[(j-1)*G+i]=1; r[j*G+i]=-2; r[(j+1)*G+i]=1; R.append(r)
R=np.array(R); RtR=R.T@R
grad=cv2.Laplacian(cv2.GaussianBlur(g[0],(0,0),1),cv2.CV_32F)
nodes=np.zeros((T,G*G,2))
dis=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
for t in range(1,T):
    B=dis.calc(g[t],g[0],None)   # frame t -> rest
    F=dis.calc(g[0],g[t],None)   # rest -> frame t
    Fb=cv2.remap(F,gx+B[...,0],gy+B[...,1],cv2.INTER_LINEAR)
    cons=np.linalg.norm(B+Fb,axis=2)
    m=mask(fr[t]).astype(bool)
    ok=m&(cons<CT)
    # subsample
    yy,xx=np.nonzero(ok); sel=np.arange(0,len(yy),3); yy,xx=yy[sel],xx[sel]
    wgt=1.0/(1.0+cons[yy,xx])
    idx,w=basis(xx.astype(float),yy.astype(float))
    N=len(yy); A=np.zeros((N,G*G))
    for k in range(4): np.add.at(A,(np.arange(N),idx[k]),w[k])
    Aw=A*wgt[:,None]
    M=Aw.T@A+LAM*N/1000*RtR
    for c in (0,1):
        nodes[t,:,c]=np.linalg.solve(M+1e-6*np.eye(G*G),Aw.T@B[yy,xx,c])
    print(t,N,round(float(cons[m].mean()),2),end=' | ',flush=True)
print()
np.save('nodes_spatial.npy',nodes)
# temporal: harmonics of a 16-frame period, rest frame 0 pinned at 0 displacement
P=16.0; tt=np.arange(T)
cols=[np.ones(T)]
for h in range(1,NH+1): cols+= [np.cos(2*np.pi*h*tt/P), np.sin(2*np.pi*h*tt/P)]
X=np.array(cols).T
coef,*_=np.linalg.lstsq(X,nodes.reshape(T,-1),rcond=None)
coef[0]=0  # no constant offset: the rest pose is the picture itself
# shift so frame 0 is exactly rest
np.save('warp_coef.npy',coef.reshape(len(cols),G,G,2))
fit=(X@coef).reshape(T,G,G,2)
fit-=fit[0]
np.save('warp_nodes.npy',fit)
def dense(n):
    return np.dstack([cv2.resize(n[...,c].astype(np.float32),(W,H),interpolation=cv2.INTER_LINEAR) for c in (0,1)])
# bilinear upsample of node grid (align corners)
def dense_ac(n):
    fx=gx/(W-1)*(G-1); fy=gy/(H-1)*(G-1)
    return np.dstack([cv2.remap(n[...,c].astype(np.float32),fx,fy,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE) for c in (0,1)])
flows=np.array([dense_ac(fit[t]) for t in range(T)])
np.save('flows_fit.npy',flows)
err=[]
for t in range(T):
    w=cv2.remap(fr[0],gx+flows[t][...,0],gy+flows[t][...,1],cv2.INTER_LINEAR)
    err.append(round(float(np.abs(w.astype(int)-fr[t]).mean()),1))
print('err',err)
