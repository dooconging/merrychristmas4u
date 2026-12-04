import cv2,numpy as np
A='~/Documents/Codex/2026-12-03/referenced-chatgpt-conversation-this-is-an/outputs/christmas-invitation/public/assets/'
rng=np.random.default_rng(7)
c=cv2.imread('tex/cover_rect.png')
H,W=c.shape[:2]
hsv=cv2.cvtColor(c,cv2.COLOR_BGR2HSV)
# --- emblem mask (grabcut)
gc=np.full((H,W),cv2.GC_BGD,np.uint8)
gc[270:885,425:1020]=cv2.GC_PR_BGD
h,s,v=cv2.split(hsv)
red=((h<8)|(h>170))&(s>120); green=(h>35)&(h<95)&(s>45)
L=cv2.cvtColor(c,cv2.COLOR_BGR2LAB).astype(int); white=(L[...,2]<146)&(v>150)
box=np.zeros((H,W),bool);box[275:882,430:1015]=1
sure=(red|green|white)&box
gc[sure]=cv2.GC_FGD
# house body polygon sure
poly=np.zeros((H,W),np.uint8)
cv2.fillPoly(poly,[np.array([[712,295],[905,440],[880,470],[880,650],[715,700],[572,650],[570,470],[530,440]])],1)
gc[(poly==1)]=cv2.GC_FGD
bg,fg=np.zeros((1,65)),np.zeros((1,65))
cv2.grabCut(c,gc,None,bg,fg,4,cv2.GC_INIT_WITH_MASK)
m=((gc==1)|(gc==3)).astype(np.uint8)
# gold piping around the bow belongs to it: close + keep big comps
m[640:]=0;m[:,:520]=0;m[:,918:]=0
def P(pts): cv2.fillPoly(m,[np.array(pts)],1)
P([(500,514),(520,528),(535,548),(541,566),(532,576),(548,586),(562,600),(558,612),(570,640),(572,652),(585,665),(640,668),(700,690),(720,699),(760,675),(820,650),(880,650),(888,643),(900,628),(888,622),(886,610),(902,598),(912,588),(902,578),(901,570),(915,548),(932,533),(950,548),(965,572),(958,582),(962,594),(985,603),(987,618),(974,628),(982,640),(1002,648),(1008,668),(995,682),(940,688),(925,690),(905,697),(860,690),(580,698),(530,688),(450,680),(436,672),(436,658),(448,640),(468,630),(466,614),(451,612),(449,602),(458,588),(476,584),(480,570),(470,564),(470,555),(485,528)])
P([(572,590),(880,590),(880,660),(800,664),(720,702),(640,672),(572,660)])
P([(571,692),(585,680),(605,678),(650,688),(700,713),(740,711),(790,688),(840,679),(860,690),(863,720),(862,745),(840,767),(800,768),(850,800),(888,827),(838,832),(836,877),(826,874),(738,778),(700,778),(630,873),(621,878),(606,833),(556,827),(600,795),(640,772),(590,766),(570,745)])
n,lab,st,_=cv2.connectedComponentsWithStats(m)
m=np.isin(lab,[k for k in range(1,n) if st[k,4]>1500]).astype(np.uint8)
# fill holes
ff=m.copy();ffm=np.zeros((H+2,W+2),np.uint8);cv2.floodFill(ff,ffm,(0,0),2);m=((ff!=2)).astype(np.uint8)
m=cv2.medianBlur(m*255,7)
emb=cv2.GaussianBlur(m,(0,0),.9)
cv2.imwrite('tex/emb_mask.png',emb)
# --- flatten gold illumination
g=c.astype(np.float32)
lum=cv2.cvtColor(c,cv2.COLOR_BGR2GRAY).astype(np.float32)
hp=np.abs(lum-cv2.GaussianBlur(lum,(0,0),5))
det=cv2.dilate((hp>9).astype(np.uint8),np.ones((9,9)))|cv2.dilate((emb>10).astype(np.uint8),np.ones((15,15)))
det[:,:8]=1;det[:,-8:]=1;det[:8]=1;det[-8:]=1
w=(1-det).astype(np.float32)+1e-4
ill=np.dstack([cv2.GaussianBlur(g[...,k]*w,(0,0),22)/cv2.GaussianBlur(w,(0,0),22) for k in range(3)])
ratio=lum/(ill@np.array([.114,.587,.299],np.float32))
# gold line mask
gm=((np.abs(cv2.GaussianBlur(ratio,(0,0),1)-1)>.10)&(emb<30)).astype(np.uint8)*255
gm[:40]=0;gm[-40:]=0;gm[:,:35]=0;gm[:,-40:]=0
gm=cv2.morphologyEx(gm,cv2.MORPH_CLOSE,np.ones((7,7)))
near=cv2.dilate(emb,np.ones((9,9)))>20
gm[near]=0
n,lab,st,_=cv2.connectedComponentsWithStats(gm)
gm=np.isin(lab,[k for k in range(1,n) if st[k,4]>160]).astype(np.uint8)*255
cv2.imwrite('tex/goldline.png',gm);cv2.imwrite('tex/ratio.png',np.clip(ratio*128,0,255))

# ---- cover page 1036x1316, art at native pixels via 9-slice
TW,TH=1036,1316
def nine(src,fill):
    out=np.full((TH,TW)+src.shape[2:],fill,np.float32)
    cs=230
    tl=src[:cs,:cs]
    hx,hy=TW//2,TH//2
    q=np.full((hy,hx),fill,np.float32)
    q[:cs,:cs]=tl
    q[:100,cs:]=src[:100,cs-14:cs].mean(1,keepdims=True)
    q[cs:,:100]=src[cs-14:cs,:100].mean(0,keepdims=True)
    out[:hy,:hx]=q;out[:hy,hx:]=q[:,::-1];out[hy:,:]=out[:hy][::-1]
    return out
r2=ratio.copy()
r2=np.clip(r2,.45,1.7)
# suppress emblem+outer rim in ratio plane
em2=cv2.GaussianBlur(cv2.dilate(emb,np.ones((37,37))),(0,0),5)/255.
fk=gm.copy();fk[:690]=0;fk[762:]=0;fk[690:762,572:866]=0
em2=em2*(1-cv2.GaussianBlur(cv2.dilate(fk,np.ones((5,5))),(0,0),1.5)/255.)
em2=np.maximum(em2,emb/255.)
r2=r2*(1-em2)+em2
r2[:14]=1;r2[-16:]=1;r2[:,:10]=1;r2[:,-16:]=1
page=nine(r2,1.0);gl=nine(gm.astype(np.float32),0)
# centred emblem block at native scale
ex0,ex1,ey0,ey1=270,1156,115,884
EW,EH=ex1-ex0,ey1-ey0
sc=.86 # uniform
def bl(a,interp=cv2.INTER_AREA): return cv2.resize(a[ey0:ey1,ex0:ex1],None,fx=sc,fy=sc,interpolation=interp)
eh,ew=bl(ratio).shape
ox,oy=(TW-ew)//2+0,(TH-eh)//2-10
fe=np.zeros((ey1-ey0,ex1-ex0),np.float32);cv2.rectangle(fe,(16,16),(EW-17,EH-30),1,-1);fe=cv2.GaussianBlur(fe,(0,0),6)
F=np.zeros((H,W),np.float32);F[ey0:ey1,ex0:ex1]=fe;F[ey0:ey1,ex0:ex1]=fe
fb=bl(F);rb=bl(r2)
# fade remaining tree shadow blobs on gold outside lines
page[oy:oy+eh,ox:ox+ew]=page[oy:oy+eh,ox:ox+ew]*(1-fb)+rb*fb
fl=np.zeros((H,W),np.float32)
gm2=gm.copy();gm2[275:690]=0;gm2[762:]=0;gm2[690:762,565:872]=0;gm2=cv2.morphologyEx(gm2,cv2.MORPH_OPEN,np.ones((3,3)))
gl[oy:oy+eh,ox:ox+ew]=np.maximum(gl[oy:oy+eh,ox:ox+ew],bl(gm2.astype(np.float32))*fb)
gl=np.clip(gl,0,255)
gls=cv2.GaussianBlur(gl,(0,0),1.2)
# albedo: polished gold base modulated softly by flattened detail
base=np.array([92,178,232],np.float32) # BGR sRGB
brush=cv2.GaussianBlur(rng.normal(0,1,(TH,TW)).astype(np.float32),(0,0),sigmaX=3,sigmaY=.6)
alb=base*(1+(page[...,None]-1)*.45)*(1+brush[...,None]*.012)
cv2.imwrite('tex/o_cover_albedo.png',np.clip(alb,0,255).astype(np.uint8))
hgt=cv2.GaussianBlur(gl,(0,0),2.2)*.8+np.clip((page-1)*90,-40,40)
cv2.imwrite('tex/o_cover_bump.png',np.clip(60+hgt*.7,0,255).astype(np.uint8))
rough=.40+cv2.GaussianBlur(rng.normal(0,1,(TH,TW)).astype(np.float32),(0,0),1)*.06-gls/255*.17
cv2.imwrite('tex/o_cover_rough.png',np.clip(rough*255,0,255).astype(np.uint8))
# emblem layer RGBA
er=cv2.resize(c,None,fx=1,fy=1)
tint=c.astype(np.float32)
em=np.dstack([tint,emb.astype(np.float32)])[270:884,425:1018]
em=cv2.resize(em,None,fx=sc*1.15,fy=sc*1.15,interpolation=cv2.INTER_CUBIC)
cv2.imwrite('tex/o_emblem.png',np.clip(em,0,255).astype(np.uint8))
import json
json.dump({'emblem':{'x':(ox+(425-ex0)*sc)/TW,'y':(oy+(270-ey0)*sc)/TH,'w':593*sc/TW,'h':614*sc/TH}},open('tex/layout.json','w'))
print(open('tex/layout.json').read(),ox,oy,ew,eh)
cv2.imwrite('tex/o_goldmask.png',np.clip(gls,0,255).astype(np.uint8))
pv=alb.copy()
x,y=int(ox+(425-ex0)*sc),int(oy+(270-ey0)*sc);e=cv2.resize(em,(int(593*sc),int(614*sc)))
a=e[...,3:]/255;pv[y:y+e.shape[0],x:x+e.shape[1]]=pv[y:y+e.shape[0],x:x+e.shape[1]]*(1-a)+e[...,:3]*a
cv2.imwrite('tex/v.png',np.hstack([np.clip(pv,0,255).astype(np.uint8),cv2.imread('tex/o_cover_bump.png')]))
