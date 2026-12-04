import numpy as np,cv2
G=np.load('gen/G.npy',allow_pickle=True).item();H,W=880,840;Y,X=np.mgrid[0:H,0:W].astype(np.float32)
def pm(f):
    f=f.astype(np.float32).copy();f[...,:3]*=f[...,3:]/255;return f
def un(f):
    a=f[...,3:];return np.dstack([np.where(a>0,f[...,:3]*255/np.maximum(a,1),0),a]).clip(0,255).astype(np.uint8)
def over(a,b):return a+b*(1-a[...,3:]/255)      # premultiplied, a on top
def ell(cx,cy,rx,ry,blur):
    m=np.zeros((H,W),np.float32);cv2.ellipse(m,(cx,cy),(rx,ry),0,0,360,1,-1);return cv2.GaussianBlur(m,(0,0),blur)[...,None] if blur else m[...,None]
def mix(a,b,m):return a*(1-m)+b*m
B1=G['B1'].astype(np.float32);B6=G['B6'].astype(np.float32);B2=G['B2'].astype(np.float32)
# --- 얼굴 부품: 입·눈을 지운 피부
def clean(f,boxes):
    m=np.zeros((H,W),np.uint8)
    for cx,cy,rx,ry in boxes:cv2.ellipse(m,(cx,cy),(rx,ry),0,0,360,255,-1)
    rgb=f[...,:3].clip(0,255).astype(np.uint8);o=f.copy()
    p=cv2.inpaint(rgb,m,9,cv2.INPAINT_TELEA).astype(np.float32);p=cv2.GaussianBlur(p,(0,0),7)
    mm=cv2.GaussianBlur((m>0).astype(np.float32),(0,0),3)[...,None];o[...,:3]=mix(o[...,:3],p,mm);return o
EY=[(331,350,19,33),(469,350,19,33)]
def supers(f,draw):   # 4배 크기로 그려 매끄럽게
    c=cv2.resize(f[...,:3].clip(0,255).astype(np.uint8),None,fx=4,fy=4,interpolation=cv2.INTER_CUBIC);draw(c);o=f.copy()
    d=cv2.resize(c,(W,H),interpolation=cv2.INTER_AREA).astype(np.float32);o[...,:3]=d;return o
smileFace=clean(B6,[(400,437,52,24)])              # 입 없는 피부
noMouth=mix(B1,smileFace,ell(400,437,78,48,9));noMouth[...,3]=B1[...,3]
closed=mix(B1,B6,ell(400,437,78,48,9));closed[...,3]=B1[...,3]   # 다문 미소
def curve(c,pts,col,w):
    p=(np.array(pts)*64).astype(np.int32).reshape(-1,1,2);cv2.polylines(c,[p],False,col,int(w),cv2.LINE_AA,4+2-0) if False else cv2.polylines(c,[np.int32(np.array(pts)*4).reshape(-1,1,2)],False,col,int(w*4),cv2.LINE_AA)
def arc(cx,cy,rx,h,n=40):t=np.linspace(-1,1,n);return np.c_[cx+rx*t,cy+h*(t*t)]
# 시무룩: 입꼬리가 내려간 입
frown=supers(noMouth,lambda c:curve(c,arc(400,432,30,13),(38,44,132),6.2))
def lids(f,k,ref):
    if k<=0:return f
    def d(c):
        for cx,s in((331,-1),(469,1)):
            top=350-36;cut=top+66*k
            poly=[(cx-24,top-8),(cx+24,top-8),(cx+24,cut+(9*k*1.8 if s>0 else -9*k*1.8)),(cx-24,cut+(-9*k*1.8 if s>0 else 9*k*1.8))]
            m=np.zeros(c.shape[:2],np.uint8);cv2.fillPoly(m,[np.int32(np.array(poly)*4)],255,cv2.LINE_AA)
            r=cv2.resize(ref[...,:3].clip(0,255).astype(np.uint8),(W*4,H*4),interpolation=cv2.INTER_CUBIC);a=(m/255.)[...,None]
            c[:]=(c*(1-a)+r*a).astype(np.uint8)
            curve(c,[(cx-19,poly[3][1]),(cx,(poly[2][1]+poly[3][1])/2+1.5),(cx+19,poly[2][1])],(30,42,70),4.2)
    return supers(f,d)
noEyes=clean(frown,EY)
def warp(f,mx,my):return cv2.remap(f,mx.astype(np.float32),my.astype(np.float32),cv2.INTER_CUBIC,borderValue=0)
hsv=cv2.cvtColor(G['B1'][...,:3],cv2.COLOR_BGR2HSV);skin=((hsv[...,0]<16)&(hsv[...,1]>70)&(Y<510)&(Y>420)).astype(np.uint8)
sk=cv2.morphologyEx(skin,cv2.MORPH_CLOSE,np.ones((25,25)))
hm=((Y<473)|(sk>0)).astype(np.float32);hm=(cv2.GaussianBlur(hm,(0,0),7)>.5).astype(np.float32);hm=np.maximum(hm,(Y<470));headM=cv2.GaussianBlur(hm,(0,0),1.3)[...,None]
# 몸: 머리를 걷어낸 자리(목)는 파란 옷으로 채움
def bodyOf(f):
    b=f.copy();m=((cv2.dilate(sk,np.ones((9,9)))>0)&(Y>484)).astype(np.uint8)*255
    rgb=b[...,:3].clip(0,255).astype(np.uint8).copy();m2=(((m>0)&(np.abs(X-400)<96))|((Y>478)&(Y<500)&(np.abs(X-400)<96)&(np.abs(X-400)>22))).astype(np.uint8)*255
    b[...,:3]=cv2.inpaint(rgb,m2,5,cv2.INPAINT_TELEA);b[...,3]=np.where((m>0)&(np.abs(X-400)>=96),0,b[...,3])
    sd=(cv2.dilate(sk,np.ones((21,21)))>0)&(Y>470)&(Y<530)&(np.abs(X-400)>=96)&(hsv[...,0]<60);b[...,3]=np.where(sd,0,b[...,3])
    b[...,3]*=np.clip((Y-489+ -((X-400)/96)**2*-6)/2,0,1);return b
def sad(t,rot=None):
    e=t*t*(3-2*t);face=mix(B1 if t<.25 else frown,frown,min(1,t*3)) if t>=.25 else mix(closed,frown,t/.25)
    if t<.12:face=closed
    face=face.copy();face[...,3]=B1[...,3]
    face=lids(face,.2+.3*(e-.35)/.65 if e>.35 else 0,noEyes)
    g=np.exp(-((X-400)/150)**2)*np.exp(-((Y-385)/105)**2)
    f=warp(pm(face),X,Y-e*26*g)                    # 눈·코·입이 아래로 → 고개 숙임
    hd=f*headM if False else f*cv2.GaussianBlur(headM,(0,0),.1)[...,None] if headM.ndim==2 else f*headM
    r=e*(3 if rot is None else rot)
    M=cv2.getRotationMatrix2D((400,505),-r,1);M[1,2]+=e*24;M[0,2]+=0
    hd=cv2.warpAffine(hd,M,(W,H),flags=cv2.INTER_CUBIC)
    d=np.abs(X-400);s=np.clip((d-30)/110,0,1);s=s*s*(3-2*s);fade=np.clip((770-Y)/60,0,1)
    b=warp(pm(bodyOf(B1)),X-np.sign(X-400)*(-e*7*s*fade),Y-e*17*s*fade-e*3*fade)
    return un(over(hd,b).clip(0,255))
# --- 두 손을 등 뒤로
def mirrorLeft(dst,src):
    m=src[:,::-1].copy();sh=np.zeros_like(m);ox=1  # x=400 기준 대칭
    Mx=np.float32([[-1,0,800],[0,1,0]]);m=cv2.warpAffine(pm(src),Mx,(W,H));a=np.clip((338-X)/18,0,1)*np.clip((Y-497)/4,0,1);a=a[...,None]
    head=(1-np.clip((Y-497)/4,0,1))[...,None]
    return un((pm(dst)*(1-a)+m*a).clip(0,255))
def happyEyes(f,cs,ang=0,scale=1.0):
    q=clean(f.astype(np.float32),[(x,y,23,36) for x,y in cs])
    def d(c):
        for x,y in cs:
            p=np.c_[23*np.sin(np.linspace(-1.5,1.5,40)),8-20*np.cos(np.linspace(-1.5,1.5,40))];t=np.deg2rad(ang);p=p@np.array([[np.cos(t),np.sin(t)],[-np.sin(t),np.cos(t)]])+np.array([x,y]);curve(c,p,(10,10,14),9)
    o=supers(q,d);o[...,3]=f[...,3];return o.clip(0,255).astype(np.uint8)
def closedEyes(f,cs):
    q=clean(f.astype(np.float32),[(x,y,23,36) for x,y in cs])
    def d(c):
        for x,y in cs:curve(c,arc(x,y+14,24,-11),(10,10,14),7.5)
    o=supers(q,d);o[...,3]=f[...,3];return o.clip(0,255).astype(np.uint8)
N={}
for i,t in enumerate((.1,.3,.5,.7,.86,1)):N['S%d'%(i+1)]=sad(t)
N['S7']=sad(1,1.5);N['S8']=sad(1,-2)
N['HB2']=mirrorLeft(G['B2'],G['B2']);N['HB']=mirrorLeft(G['D1'],G['D1'])
for k in('D2','D3'):N[k+'L']=mirrorLeft(G[k],G['D1'])
N['D4L']=mirrorLeft(G['D4'],G['B2'])
N['J7']=happyEyes(G['A7'],[(322,298),(454,292)],-5)
N['JB']=happyEyes(G['B1'],[(331,350),(469,350)])
# --- 옆으로 눕기(얼굴은 정면): 머리와 몸을 따로 돌려 고개를 살짝 듦
B2c=mix(B2,B6,ell(400,437,78,48,9));B2c[...,3]=B2[...,3]
def lie(face,body,head,s=.93,raise_=0):
    P=1500;cx,cy=P/2,P/2
    def T(ang,f):
        M=cv2.getRotationMatrix2D((400,500),ang,s);M[0,2]+=cx-400;M[1,2]+=cy-500;return cv2.warpAffine(f,M,(P,P),flags=cv2.INTER_CUBIC)
    f=pm(face);hd=T(body-head,f*headM);bd=T(body,pm(bodyOf(face)))
    o=over(hd,bd);ys,xs=np.nonzero(o[...,3]>60);x0=(xs.min()+xs.max())//2-400;y1=ys.max()-846
    out=np.zeros((H,W,4),np.float32);sx=np.clip(np.arange(W)+x0,0,P-1);sy=np.arange(H)+y1;ok=(sy>=0)&(sy<P)
    out[ok]=o[sy[ok]][:,sx];return un(out.clip(0,255))
e0=B2c;e1=closedEyes(B2c.clip(0,255).astype(np.uint8),[(331,350),(469,350)]).astype(np.float32);e2=happyEyes(B2c.clip(0,255).astype(np.uint8),[(331,350),(469,350)]).astype(np.float32)
for i,(f,hh,b) in enumerate([(e1,10,90),(e1,14,90),(e1,18,90),(e0,18,90),(e2,20,90),(e0,24,82)]):N['L%d'%(i+1)]=lie(f,b,hh)
np.save('gen/N.npy',N,allow_pickle=True)
def th(f):f=f.astype(np.float32);return cv2.resize((f[...,:3]*(f[...,3:]/255.)+np.array([60,80,120])*(1-f[...,3:]/255.)).astype(np.uint8),(400,419),interpolation=cv2.INTER_AREA)
ks=list(N);ks+=[]
rows=[ks[i:i+5] for i in range(0,len(ks),5)];z=np.zeros((419,400,3),np.uint8)
cv2.imwrite('new.png',np.vstack([np.hstack([th(N[k]) for k in r]+[z]*(5-len(r))) for r in rows]));print(ks)
