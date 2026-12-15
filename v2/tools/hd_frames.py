import numpy as np, cv2, json, sys
from PIL import Image
m=json.load(open('../app/warp.json')); W,H,NH=m['w'],m['h'],m['nh']
q=np.fromfile('../app/warp.bin','<i2').reshape(NH,H,W,4)/m['scale']
cut=np.asarray(Image.open('green_cut.png')); HH,WW=cut.shape[:2]; s=WW/W
gx,gy=np.meshgrid(np.arange(WW,dtype=np.float32),np.arange(HH,dtype=np.float32))
amp=float(sys.argv[1]) if len(sys.argv)>1 else 1.1
frames=[]
for t in np.linspace(0,m['period'],17)[:-1]:
    th=2*np.pi*t/m['period']; d=np.zeros((H,W,2),np.float32)
    for h in range(NH): d+=q[h,...,0:2]*(np.cos((h+1)*th)-1)+q[h,...,2:4]*np.sin((h+1)*th)
    d=cv2.resize(d,(WW,HH),interpolation=cv2.INTER_CUBIC)*s*amp
    w=cv2.remap(cut,gx+d[...,0],gy+d[...,1],cv2.INTER_LINEAR)
    a=w[...,3:4]/255.; frames.append((w[...,:3]*a+200*(1-a)).astype(np.uint8))
np.save('hd_frames.npy',np.array(frames))
def sheet(box,name,idx=range(0,16,2)):
    x0,y0,x1,y1=box; cs=[frames[i][y0:y1,x0:x1] for i in idx]
    row=np.vstack([np.hstack(cs[:4]),np.hstack(cs[4:])]); Image.fromarray(row).save(name)
sheet((80,150,700,800),'z_leftarm.png'); sheet((1250,150,1900,800),'z_rightarm.png'); sheet((550,0,1300,500),'z_hair.png')
