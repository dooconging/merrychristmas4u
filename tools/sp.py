import cv2,numpy as np,json
from scipy import ndimage as nd
from fr import key,comps
def clean(c):
    a=c[...,3].astype(np.float32)
    core=cv2.erode((a>250).astype(np.uint8),np.ones((5,5)))
    idx=nd.distance_transform_edt(core==0,return_distances=False,return_indices=True)
    rgb=c[...,:3][idx[0],idx[1]]
    a2=np.clip((cv2.GaussianBlur(a,(0,0),.7)-60)/(225-60),0,1)*255
    return np.dstack([rgb,a2]).astype(np.uint8)
def sheet(p):
    k=key(cv2.imread(p));lab,o=comps(k,*((2,1) if 'k1' in p else (4,2)));d={}
    for j,(r,c,x,y,w,h,ar,i) in enumerate([t for t in o if t[6]>60000]):
        pad=12;x0,y0=max(0,x-pad),max(0,y-pad);cut=k[y0:y+h+pad,x0:x+w+pad].copy()
        # keep every enclosed small component too, but drop neighbours
        cut[...,3]=np.where((lab[y0:y+h+pad,x0:x+w+pad]==i)|(lab[y0:y+h+pad,x0:x+w+pad]==0),cut[...,3],0)
        d[j+1]=(clean(cut),x0,y0)
    return d
S={n:sheet('gen/%s.png'%n) for n in('A','B','C','D','k1')}
def hat(c):
    h,s,v=cv2.split(cv2.cvtColor(c[...,:3],cv2.COLOR_BGR2HSV));H=c.shape[0]
    m=((c[...,3]>60)&(((s<45)&(v>50))|((s>140)&((h<6)|(h>174))))).astype(np.uint8)
    m[int(H*.48):]=0
    m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((9,9)))
    n,l,st,_=cv2.connectedComponentsWithStats(m);m=(l==1+np.argmax(st[1:,4])).astype(np.uint8)
    m=nd.binary_fill_holes(m).astype(np.uint8)
    a=cv2.GaussianBlur(m*255,(0,0),1.1)
    o=c.copy();o[...,3]=np.minimum(a,c[...,3]);return o
CW,CH,BX,BY=840,880,400,846   # cell in source px, baseline
def over(dst,src):
    a=src[...,3:].astype(np.float32)/255;b=dst[...,3:].astype(np.float32)/255
    o=a+b*(1-a);rgb=(src[...,:3]*a+dst[...,:3]*b*(1-a))/np.maximum(o,1e-4)
    return np.dstack([rgb,o*255]).clip(0,255).astype(np.uint8)
def place(c,M):
    p=c.astype(np.float32);p[...,:3]*=p[...,3:]/255
    q=cv2.warpAffine(p,M,(CW,CH),flags=cv2.INTER_AREA if M[0,0]<.99 else cv2.INTER_CUBIC)
    a=np.clip(q[...,3:],0,255);rgb=np.where(a>0,q[...,:3]*255/np.maximum(a,1),0)
    return np.dstack([rgb,a]).clip(0,255).astype(np.uint8)
def put(c,ax,by,s=1.0):  # ax = body centre x in cut, by = baseline
    M=np.float32([[s,0,BX-ax*s],[0,s,BY-by*s]]);return place(c,M),M
def rotput(c,src,dst,ang,s=1):
    M=cv2.getRotationMatrix2D(src,ang,s);M[:,2]+=np.array(dst)-np.array(src);return place(c,np.float32(M))
def zipx(c):
    h,s,v=cv2.split(cv2.cvtColor(c[...,:3],cv2.COLOR_BGR2HSV))
    m=(c[...,3]>200)&(h>22)&(h<34)&(s>170)&(v>110);m[:int(c.shape[0]*.45)]=0
    ys,xs=np.nonzero(m);return xs.mean(),ys.mean()
if __name__=='__main__':
    F={}
    kB=1.022
    for j in range(1,9):
        c,_,_=S['A'][j];h=c.shape[0]-12
        ys,xs=np.nonzero(c[int(h*.86):,:,3]>128);cx=(xs.min()+xs.max())/2
        F['A%d'%j],M=put(c,cx,h); 
    for n in'BD':
        for j in range(1,9):
            c,_,_=S[n][j];h=c.shape[0]-12
            ys,xs=np.nonzero(c[int(h*.9):,:,3]>128);cx=(xs.min()+xs.max())/2
            F[n+str(j)],M=put(c,cx,h,kB)
    c=S['k1'][1][0];h=c.shape[0]-12;s=524/490.
    F['K1'],M=put(c,(c.shape[1])/2,h,s)
    Hc=hat(S['A'][1][0]);H3=hat(S['A'][3][0])
    # hat anchor = cap-dome centre under the hat in cut coords
    for j in range(1,9):
        c,_,_=S['C'][j];h=c.shape[0]-12
        ys,xs=np.nonzero(c[int(h*.86):,:,3]>128);cx=(xs.min()+xs.max())/2
        F['C%d'%j],M=put(c,cx,h); F['C%d'%j+'M']=M
    np.save('gen/F.npy',F,allow_pickle=True)
    cv2.imwrite('gen/hat.png',Hc);cv2.imwrite('gen/hat3.png',H3)
    rows=[]
    for r in(['A1','A2','A3','A4','A5','A6','A7','A8'],['B1','B2','D1','D2','D3','D4','D5','B6'],['D7','B8','D8','K1','C1','C2','C3','C4'],['C5','C6','C7','C8','B3','B4','B5','B7']):
        rows.append(np.hstack([cv2.resize((lambda f:(f[...,:3]*(f[...,3:]/255.)+np.array([60,80,150])*(1-f[...,3:]/255.)).astype(np.uint8))(F[q]),(210,220),interpolation=cv2.INTER_AREA) for q in r]))
    cv2.imwrite('gen/v.png',np.vstack(rows))
