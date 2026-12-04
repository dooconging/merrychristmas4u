
import numpy as np,cv2,json,sys
from PIL import Image
G=np.load('gen/N.npy',allow_pickle=True).item();L=list(G);w,h,c=554,581,6
A=np.zeros((h*((len(L)+c-1)//c),w*c,4),np.uint8)
for i,n in enumerate(L):
    f=G[n].astype(np.float32);f[...,:3]*=f[...,3:]/255;f=cv2.resize(f,(w,h),interpolation=cv2.INTER_AREA);a=f[...,3:]
    A[i//c*h:(i//c+1)*h,i%c*w:(i%c+1)*w]=np.dstack([np.where(a>0,f[...,:3]*255/np.maximum(a,1),0),a]).clip(0,255)
Image.fromarray(cv2.cvtColor(A,cv2.COLOR_BGRA2RGBA)).save(sys.argv[1],quality=86,alpha_quality=95,method=6)
q=json.load(open('gen/quads.json'));print(L)
for k in('D2','D3','D4','D5','B6','D7','B8','D8'):print(k,[[round(x*554/840,1),round(y*581/880,1)] for x,y in q[k]])
im=cv2.imread('~/Desktop/christmas/source-assets/christmas-room.png');im2=cv2.imread('~/Desktop/christmas/source-assets/christmas-room-mobile.png');print(im.shape,im2.shape)
for m,n in((im,'rd'),(im2,'rm')):
    for x in range(0,m.shape[1],100):cv2.line(m,(x,0),(x,m.shape[0]),(255,255,255),1);cv2.putText(m,str(x),(x,20),0,.7,(255,255,255),2)
    for y in range(0,m.shape[0],100):cv2.line(m,(0,y),(m.shape[1],y),(255,255,255),1);cv2.putText(m,str(y),(m.shape[1]-60 if n=='rd' else 0,y),0,.7,(255,255,255),2)
cv2.imwrite('rd.png',im[:,im.shape[1]//2+150:]);cv2.imwrite('rm.png',im2[:900])
