import cv2, numpy as np
from PIL import Image
im=np.asarray(Image.open('green_hd.webp').convert('RGB'))
H,W=im.shape[:2]
hsv=cv2.cvtColor(im,cv2.COLOR_RGB2HSV)
h,s,v=hsv[...,0].astype(int),hsv[...,1].astype(int),hsv[...,2].astype(int)
green=(((s>70)&(v>40))|((v<120)&(s>25))).astype(np.uint8)
green=cv2.morphologyEx(green,cv2.MORPH_OPEN,np.ones((5,5),np.uint8))
n,lab,st,_=cv2.connectedComponentsWithStats(green)
big=np.argmax(st[1:,4])+1; green=(lab==big).astype(np.uint8)
# dark hair / bands: dark & low-value, near green
dark=((v<110)&(s>40)).astype(np.uint8)
near=cv2.dilate(green,np.ones((61,61),np.uint8))
dark=dark&near
fg=green|dark
fg=cv2.morphologyEx(fg,cv2.MORPH_CLOSE,np.ones((15,15),np.uint8))
# fill holes (belly, eyes, mouth, logo)
ff=fg.copy(); m=np.zeros((H+2,W+2),np.uint8); cv2.floodFill(ff,m,(0,0),1); holes=(ff==0)
fg=fg|holes.astype(np.uint8)
# grabcut
gc=np.full((H,W),cv2.GC_PR_BGD,np.uint8)
gc[cv2.dilate(fg,np.ones((41,41),np.uint8))>0]=cv2.GC_PR_FGD
gc[cv2.erode(fg,np.ones((31,31),np.uint8))>0]=cv2.GC_FGD
gc[cv2.dilate(fg,np.ones((121,121),np.uint8))==0]=cv2.GC_BGD
bgd=np.zeros((1,65)); fgd=np.zeros((1,65))
cv2.grabCut(cv2.cvtColor(im,cv2.COLOR_RGB2BGR),gc,None,bgd,fgd,6,cv2.GC_INIT_WITH_MASK)
out=((gc==cv2.GC_FGD)|(gc==cv2.GC_PR_FGD)).astype(np.uint8)
n,lab,st,_=cv2.connectedComponentsWithStats(out); out=(lab==np.argmax(st[1:,4])+1).astype(np.uint8)
ff=out.copy(); m=np.zeros((H+2,W+2),np.uint8); cv2.floodFill(ff,m,(0,0),1); out|=(ff==0).astype(np.uint8)
a=cv2.GaussianBlur(out.astype(np.float32),(0,0),1.2)
rgba=np.dstack([im,(a*255).astype(np.uint8)])
Image.fromarray(rgba).save('green_cut.png')
prev=Image.new('RGB',(W,H),(255,0,255)); prev.paste(Image.fromarray(rgba),(0,0),Image.fromarray(rgba))
prev.resize((W//2,H//2)).save('cut_preview.png')
