# Split the cut-out into layers like the orange rig: back (body + arms, the part
# behind the head filled in), head (face, hair, ears) and front (the belly, over
# the chin). Writes the layer pictures for the app.
import cv2, numpy as np
from PIL import Image
cut=np.asarray(Image.open('green_cut.png')); H,W=cut.shape[:2]
rgb=cut[...,:3].copy(); A=cut[...,3].copy()
_m=cv2.morphologyEx((A>128).astype(np.uint8),cv2.MORPH_OPEN,np.ones((5,5),np.uint8))
_n,_l,_st,_=cv2.connectedComponentsWithStats(_m); _keep=(_l==np.argmax(_st[1:,4])+1).astype(np.uint8)
_top=cv2.morphologyEx(_keep,cv2.MORPH_OPEN,np.ones((13,13),np.uint8))
_keep[:220]=_top[:220]  # the tips of the curls on top read as specks when small
_keep=cv2.GaussianBlur(cv2.dilate(_keep,np.ones((3,3),np.uint8)).astype(np.float32),(0,0),1.2)
A=(A*_keep).astype(np.uint8)
# edge colour clean-up: the cut-out's rim carries some of the old background;
# give rim pixels the colour of the figure just inside them
inner=cv2.erode((A>250).astype(np.uint8),np.ones((7,7),np.uint8)).astype(np.float32)
num=np.dstack([cv2.GaussianBlur(rgb[...,c].astype(np.float32)*inner,(0,0),3) for c in range(3)])
den=cv2.GaussianBlur(inner,(0,0),3)[...,None]
rim=(A>0)&(inner==0)&(den[...,0]>1e-3)
rgb[rim]=np.clip(num[rim]/den[rim],0,255).astype(np.uint8)
hsv=cv2.cvtColor(rgb,cv2.COLOR_RGB2HSV); s=hsv[...,1].astype(int); v=hsv[...,2].astype(int)
# belly: the big cream patch
cream=((s<60)&(v>170)&(A>128)).astype(np.uint8)
cream=cv2.morphologyEx(cream,cv2.MORPH_OPEN,np.ones((9,9),np.uint8))
n,l,st,_=cv2.connectedComponentsWithStats(cream); belly=(l==np.argmax(st[1:,4])+1).astype(np.uint8)
ff=belly.copy(); z=np.zeros((H+2,W+2),np.uint8); cv2.floodFill(ff,z,(0,0),1); belly|=(ff==0).astype(np.uint8)
# head outline (hair, face, both ears), traced on the picture
poly=np.array([(606,330),(603,250),(632,180),(690,115),(770,62),(870,28),(975,18),(1045,38),(1088,92),(1108,160),
 (1112,240),(1128,300),(1146,330),(1150,390),(1130,430),(1108,460),(1090,500),(1060,540),(1000,575),(900,580),
 (800,575),(745,540),(715,512),(672,500),(640,470),(628,420),(632,385),(612,355)],np.int32)
head=np.zeros((H,W),np.uint8); cv2.fillPoly(head,[poly],1)
# hair reaching past the outline (top and sides): dark pixels touching it
hh=hsv[...,0].astype(int)
isgreen=(hh>55)&(hh<100)&(s>70)
band=(s<70)&(v<110)  # the dark grey cuffs on the arms (neutral, not brown)
brown=((hh<35)|(hh>160))&(s>=70)
hair=((~isgreen)&(~band)&brown&(A>40)&(cream==0)).astype(np.uint8)&cv2.dilate(head,np.ones((41,41),np.uint8))
hair[400:]=0  # below the ears the dark bits are the arm bands
hair[700:]=0
head=head|hair
head=head&(1-cv2.dilate(belly,np.ones((3,3),np.uint8)))&(A>0)
head=cv2.morphologyEx(head,cv2.MORPH_OPEN,np.ones((3,3),np.uint8))
headA=cv2.GaussianBlur(head.astype(np.float32),(0,0),1.0)*(A/255.0)
frontA=cv2.GaussianBlur(cv2.dilate(belly,np.ones((5,5),np.uint8)).astype(np.float32),(0,0),1.5)*(A/255.0)
hrow=np.clip((240-np.arange(H)[:,None])/130.0,0,1); hrow=hrow*hrow*(3-2*hrow)
hairW=cv2.GaussianBlur(head.astype(np.float32),(0,0),10)*hrow
# back: fill under the head, only inside the hull of the body without the head
# (the arms' tops), with the shadowed green behind a head; above stays clear.
bodyonly=((A>128)&(head==0)).astype(np.uint8)
cnts,_=cv2.findContours(bodyonly,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE)
hull=np.zeros((H,W),np.uint8); cv2.fillPoly(hull,[cv2.convexHull(np.vstack(cnts))],1)
hh=hsv[...,0].astype(int); isgreen0=(hh>55)&(hh<100)&(s>70)
fur0=((isgreen0&(v>60))|((s<70)&(v<110)))&(A>200)&(head==0)
hole=cv2.dilate(head,np.ones((31,31),np.uint8))&(1-belly)&hull
hole=hole&(1-cv2.erode(fur0.astype(np.uint8),np.ones((3,3),np.uint8)))  # keep real fur, fill the rest
hole=cv2.morphologyEx(hole,cv2.MORPH_CLOSE,np.ones((7,7),np.uint8))&(1-belly)
hole=cv2.dilate(hole,np.ones((5,5),np.uint8))&(1-belly)&hull&(1-fur0.astype(np.uint8)|hole)
hole[:200]=0  # above the hands' tops there is nothing behind the hair
ring0=cv2.dilate(head,np.ones((31,31),np.uint8))&(1-head)&(1-belly)
hole=hole|(ring0&(1-fur0.astype(np.uint8))&hull)
hole[:200]=0
src=rgb.copy(); bad=((A<128)|(hole>0)).astype(np.uint8)
small=lambda x,f=cv2.INTER_AREA: cv2.resize(x,(W//4,H//4),interpolation=f)
fill=cv2.inpaint(cv2.cvtColor(small(src),cv2.COLOR_RGB2BGR),small(bad*255,cv2.INTER_NEAREST),20,cv2.INPAINT_TELEA)
fill=cv2.cvtColor(cv2.resize(fill,(W,H),interpolation=cv2.INTER_CUBIC),cv2.COLOR_BGR2RGB).astype(np.float32)
green=np.median(rgb[(A>200)&(s>90)&(head==0)],axis=0).astype(np.float32)*0.62
fill=cv2.GaussianBlur(0.15*fill+0.85*green,(0,0),12)
# keep the fur grain: high-frequency detail of the body texture
grain=rgb.astype(np.float32)-cv2.GaussianBlur(rgb.astype(np.float32),(0,0),3)
gy0,gx0=np.nonzero((A>200)&(head==0)&(belly==0)&(s>90))
back=rgb.astype(np.float32).copy()
hy,hx=np.nonzero(hole)
k=np.random.default_rng(0).integers(0,len(gy0),len(hy))
back[hy,hx]=np.clip(fill[hy,hx]+0.6*grain[gy0[k]//1,gx0[k]//1],0,255)
back=back.astype(np.uint8)
# soften the seam between real body and the fill
edge=cv2.GaussianBlur(hole.astype(np.float32),(0,0),3)[...,None]
back=(rgb*(1-edge)+back*edge).astype(np.uint8)
backA=A.copy()
backA[(head>0)&(hole==0)]=0
ramp=np.clip((np.arange(H)[:,None]-210)/45.0,0,1); ramp=ramp*ramp*(3-2*ramp)
rampA=np.broadcast_to(ramp,(H,W))
hullS=cv2.GaussianBlur(cv2.erode(hull,np.ones((9,9),np.uint8)).astype(np.float32),(0,0),4)
backA[hole>0]=(255*(rampA*hullS)[hole>0]).astype(np.uint8)
# round the head, whatever is not green fur and not filled (old outline) goes clear
ring=cv2.dilate(head,np.ones((31,31),np.uint8))&(1-head)&(1-belly)
body_fur=(isgreen&(v>60))|((s<70)&(v<110))
backA[(ring>0)&(~body_fur)&(hole==0)]=0
np.save('head_mask.npy',head); np.save('belly_mask.npy',belly)
out=1200; oh=round(out*H/W)
R=lambda x: cv2.resize(x,(out,oh),interpolation=cv2.INTER_AREA)
Image.fromarray(np.dstack([R(rgb),R(A)])).save('../app/figure.png',optimize=True)
# loose bits of the hair outline left on the back layer would show when the
# hair swings: keep only the body itself
_n,_lab,_st,_=cv2.connectedComponentsWithStats((backA>8).astype(np.uint8))
backA=np.where(cv2.dilate((_lab==1+np.argmax(_st[1:,4])).astype(np.uint8),np.ones((5,5),np.uint8))>0,backA,0).astype(backA.dtype)
Image.fromarray(np.dstack([R(back),R(backA)])).save('../app/back.png',optimize=True)
m=np.dstack([R((headA*255).astype(np.uint8)),R((frontA*255).astype(np.uint8)),R((hairW*255).astype(np.uint8))])
Image.fromarray(m).save('../app/layers.png')
# previews
pv=np.dstack([back,backA]); Image.fromarray(pv).resize((W//3,H//3)).save('pv_back.png')
hv=rgb.copy(); hv[head==0]=(hv[head==0]*0.25).astype(np.uint8); hv[belly>0]=(hv[belly>0]*0.5+np.array([0,0,120])).astype(np.uint8)
Image.fromarray(hv).resize((W//3,H//3)).save('pv_head.png')
