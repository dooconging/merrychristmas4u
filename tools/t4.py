import cv2,numpy as np,sys
from PIL import Image
R=sys.argv[1]+'/public/assets/card/'
g=lambda n:cv2.imread('tex/o_%s.png'%n,0)
def save(a,n,q=86,size=(1024,1300)):
    if a.ndim==2:a=np.dstack([a]*3)
    im=Image.fromarray(cv2.cvtColor(a,cv2.COLOR_BGR2RGB)).resize(size,Image.LANCZOS);im.save(R+n,quality=q,method=6)
def orm(rough,metal,bump):  # R=bump G=rough B=metal
    return np.dstack([metal,rough,bump])
save(cv2.imread('tex/o_cover_albedo.png'),'cover-front.webp')
save(orm(g('cover_rough'),np.full_like(g('cover_rough'),255),g('cover_bump')),'cover-front-maps.webp',80)
for n in('left','right'):
    save(cv2.imread('tex/o_%s_albedo.png'%n),'inside-%s.webp'%n,88)
    save(orm(g(n+'_rough'),g(n+'_gold'),g(n+'_bump')),'inside-%s-maps.webp'%n,78)
    b=cv2.imread('tex/o_%s_bow.png'%n,-1);Image.fromarray(cv2.cvtColor(b,cv2.COLOR_BGRA2RGBA)).save(R+'bow-%s.webp'%n,quality=90,method=6)
e=cv2.imread('tex/o_emblem.png',-1);print(e.shape);Image.fromarray(cv2.cvtColor(e,cv2.COLOR_BGRA2RGBA)).save(R+'emblem.webp',quality=90,method=6)
# back: new, restrained. velvet base + gold hairline frame and the cover's own star
gm=g('goldmask');TH,TW=gm.shape
mask=np.zeros((TH,TW),np.float32)
fr=gm.copy();fr[100:-100,100:-100]=0;fr[:200,:200]=gm[:200,:200];fr[:200,-200:]=gm[:200,-200:];fr[-200:,:200]=gm[-200:,:200];fr[-200:,-200:]=gm[-200:,-200:]
sp=np.zeros_like(gm);sp[95:185,100:200]=1;sp=sp|sp[:,::-1]|sp[::-1]|sp[::-1,::-1]
fr[sp>0]=0
mask=fr.astype(np.float32)
star=gm[320:450,455:595].astype(np.float32);sh,sw=star.shape
y,x=TH//2-sh//2,TW//2-sw//2-4;mask[y:y+sh,x:x+sw]=np.maximum(mask[y:y+sh,x:x+sw],star)
rng=np.random.default_rng(1)
n=cv2.GaussianBlur(rng.normal(0,1,(TH,TW)).astype(np.float32),(0,0),1.2)
n/=n.std()
red=np.array([38,26,140],np.float32)*(1+.06*n[...,None]);gold=cv2.imread('tex/o_cover_albedo.png').astype(np.float32)
a=(mask/255)[...,None];alb=red*(1-a)+np.array([92,178,232])*a
save(np.clip(alb,0,255).astype(np.uint8),'cover-back.webp')
save(orm(np.clip(235-mask*.55,0,255).astype(np.uint8),np.clip(mask,0,255).astype(np.uint8),np.clip(80+n*10*(1-mask/255)+mask*.5,0,255).astype(np.uint8)),'cover-back-maps.webp',78)
v=cv2.GaussianBlur(rng.normal(0,1,(256,256)).astype(np.float32),(0,0),1.1);v/=v.std()
save(np.clip(128+v*30,0,255).astype(np.uint8),'velvet-bump.webp',80,(256,256))
