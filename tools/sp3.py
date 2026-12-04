import numpy as np,cv2,json,sys
from PIL import Image
R=sys.argv[1];G=np.load('gen/G.npy',allow_pickle=True).item();q=json.load(open('gen/quads.json'))
L='K1 K1~C2~0.25 K1~C2~0.5 K1~C2~0.75 C2 A1 C4 C5 C6 C7 H7 A2 A3 A4 A5 A5~A6~0.33 A5~A6~0.67 A6 A7 A8 B1 B2 D1 D2 D3 D4 D5 B6 D7 B8 D8 B8e A1~C5~.5 B6~D7 B8~D8 A8~B1'.split()
w,h,c=554,581,6
A=np.zeros((h*((len(L)+c-1)//c),w*c,4),np.uint8)
for i,n in enumerate(L):
    f=G[n].astype(np.float32);f[...,:3]*=f[...,3:]/255
    f=cv2.resize(f,(w,h),interpolation=cv2.INTER_AREA);a=f[...,3:]
    A[i//c*h:(i//c+1)*h,i%c*w:(i%c+1)*w]=np.dstack([np.where(a>0,f[...,:3]*255/np.maximum(a,1),0),a]).clip(0,255)
Image.fromarray(cv2.cvtColor(A,cv2.COLOR_BGRA2RGBA)).save(R+'/public/assets/pocoyo-frames.webp',quality=86,alpha_quality=95,method=6)
k=.0+554/840
meta={'cell':[w,h],'cols':c,'baseline':round(846*581/880,1),'centerX':round(400*k,1),'frames':{n:i for i,n in enumerate(L)},'heldCard':[[round(x*554/840,1),round(y*581/880,1)] for x,y in q['B8']]}
json.dump(meta,open('gen/meta.json','w'));print(json.dumps(meta))
