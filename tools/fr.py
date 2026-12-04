import cv2,numpy as np
def key(im):
    f=im.astype(np.float32);b,g,r=cv2.split(f)
    m=np.maximum(r,b);ratio=np.where(g>45,(g-m)/np.maximum(g,1),0)
    a=1-np.clip((ratio-.10)/.42,0,1)
    n,lab,st,_=cv2.connectedComponentsWithStats((a>.5).astype(np.uint8))
    keep=np.array([k>0 and st[k,4]>3000 for k in range(n)])
    a=a*cv2.dilate(keep[lab].astype(np.uint8),np.ones((5,5)))
    bg=np.array([64,178,5],np.float32)
    aa=np.maximum(a,.05)[...,None]
    un=np.clip((f-bg*(1-a[...,None]))/aa,0,255)
    ub,ug,ur=cv2.split(un);ug=np.minimum(ug,np.maximum(ur,ub))
    return np.dstack([ub,ug,ur,a*255]).astype(np.uint8)
def comps(k,cols=4,rows=2):
    H,W=k.shape[:2]
    n,lab,st,ce=cv2.connectedComponentsWithStats((k[...,3]>100).astype(np.uint8))
    return lab,sorted((int(ce[i][1]//(H/rows)),int(ce[i][0]//(W/cols)),*[int(q) for q in st[i,:5]],i) for i in range(1,n) if st[i,4]>3000)
if __name__=='__main__':
    import sys
    k=key(cv2.imread(sys.argv[1]));lab,o=comps(k)
    for t in o: print(t)
    v=k.astype(np.float32);a=v[...,3:]/255;cv2.imwrite('gen/keyed.png',cv2.resize((v[...,:3]*a+np.array([90,110,200])*(1-a)).astype(np.uint8),None,fx=.6,fy=.6,interpolation=cv2.INTER_AREA))
