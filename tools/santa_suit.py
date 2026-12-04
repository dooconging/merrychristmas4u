# 포코요 그림에 산타 옷을 입힙니다. 몸의 모양은 그대로 두고 색과 장식만 얹습니다.
# 사용: python santa_suit.py [출력폴더]   (원본: source-assets/pocoyo-blue)
import os,sys
import numpy as np
from PIL import Image,ImageDraw,ImageFilter
from scipy import ndimage as nd
from scipy.interpolate import PchipInterpolator
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..');SRC=ROOT+'/source-assets/pocoyo-blue/';OUT=sys.argv[1] if len(sys.argv)>1 else ROOT+'/public/assets'
W,H=554,581;Y,X=np.mgrid[0:H,0:W].astype(np.float32)
FUR=np.array([222,220,217.]);BOOT=np.array([58,54,56.]);GOLD=np.array([232,176,52.])
mir=lambda p:[(528-x,y) for x,y in p[::-1]]
# 자세별 기준선: hem 옷자락 아래 끝, belt 허리띠 가운데선, boot 장화 목(장화가 있는 쪽), fur 장화 털 방향
S1B=[(149,455),(153,490),(150,515),(140,540),(134,565)];S2B=[(148,450),(156,483),(161,500),(158,520),(149,540),(138,565)]
FAM={
'S1':dict(hem=[(184,486),(197,490),(213,506),(228,516),(246,522),(264,523),(282,522),(300,515),(315,504),(330,491),(344,486)],belt=[(203,461),(234,467),(264,469),(294,467),(325,461)],bt=14,vboot=[(S1B,-1),(mir(S1B),1)],
  sleeve=[[(176,430),(216,410),(204,478),(184,491),(170,468)],mir([(176,430),(216,410),(204,478),(184,491),(170,468)])]),
'S2':dict(hem=[(188,461),(210,465),(237,470),(263,472),(290,470),(317,465),(339,460)],belt=[(201,430),(232,435),(263,437),(294,435),(327,430)],bt=14,vboot=[(S2B,-1),(mir(S2B),1)],
  sleeve=[[(155,430),(205,370),(200,452),(192,463),(178,462),(156,450)],mir([(155,430),(205,370),(200,452),(192,463),(178,462),(156,450)])]),
'P':dict(belt=[(250,482),(268,486),(287,484)],bt=13,nobuckle=1,vboot=[([(164,460),(171,485),(170,505),(162,525),(152,545),(140,565)],-1),([(374,445),(371,480),(376,505),(390,522),(410,540)],1)],sleeve=[[(200,478),(252,478),(260,522),(205,522)],[(286,478),(330,478),(340,518),(286,520)]]),
'Q':dict(hem=[(188,460),(207,465),(223,477),(247,488),(278,493),(307,489),(327,477),(338,464),(347,457)],belt=[(203,448),(222,456),(250,465),(280,468),(308,465),(325,456),(340,447)],bt=10,hboot=[[(160,514),(183,520),(205,522),(225,525),(244,527)],[(290,528),(320,523),(345,517),(378,510)]],sleeve=[[(100,380),(205,360),(190,482),(100,482)],[(330,360),(430,380),(430,482),(365,482)]]),
'R':dict(hem=[(186,461),(197,464),(213,472),(233,480),(263,484),(290,483),(313,475),(330,462),(338,456)],belt=[(192,439),(230,445),(263,447),(295,445),(326,438)],bt=13,hboot=[[(150,512),(180,519),(200,525),(218,529),(242,529)],[(283,527),(313,524),(335,519),(350,513),(380,508)]],sleeve=[[(90,330),(200,330),(190,430),(90,460)],[(320,330),(450,330),(450,460),(340,440)]]),
'R3':dict(hem=[(187,455),(203,458),(220,463),(243,468),(267,468),(293,465),(313,458),(333,452)],belt=[(191,424),(228,430),(263,432),(296,430),(326,424)],bt=13,hboot=[[(155,512),(184,518),(203,522),(220,525),(244,525)],[(280,526),(310,523),(330,518),(342,512),(372,507)]],sleeve=[[(90,310),(200,310),(185,420),(90,440)],[(320,310),(450,310),(450,440),(340,420)]]),
'CH':dict(hem=[(199,429),(210,424),(222,417),(240,411),(267,406),(300,404),(318,406),(334,412)],belt=[(200,373),(232,367),(263,364),(296,361),(328,360)],bt=13,hboot=[[(188,503),(202,505),(235,511),(263,509)],[(264,505),(293,511),(315,505),(338,500)]],sleeve=[[(0,150),(200,150),(200,330),(0,330)],[(310,150),(554,150),(554,330),(310,330)]]),
'ST':dict(belt=[(202,411),(233,416),(264,418),(295,416),(325,411)],bt=14,hboot=[[(188,518),(213,519),(235,519),(250,523),(264,530)],[(264,530),(278,523),(293,519),(315,519),(340,518)]],sleeve=[[(100,300),(200,300),(203,452),(100,460)],[(327,300),(430,300),(430,460),(325,452)]]),
}
def family(s,i):
    if s==0:
        if i in(9,10):return 'S2'
        if i<=8 or i in(11,32):return 'S1'
        return {12:'P',13:'Q',14:'R',15:'R',16:'R',17:'R3',18:'CH'}.get(i,'ST')
    return 'CH' if i==13 else 'ST'
SHIFT={(0,6):(-2,0),(0,8):(2,-1),(0,25):(-13,0),(1,12):(-12,0),(0,29):(-1,-1),(0,30):(-1,-2),(0,31):(0,-1),(0,34):(-1,-1)}
# 카드를 든 손: 카드가 손과 색이 비슷해서 소매 끝 위치를 직접 적음(중심 x,y,반지름)
CARD={(0,23):None,(0,24):None,(0,25):(354,424,28),(0,26):(338,402,26),(0,27):(372,352,28),(0,28):(372,352,28),(0,29):(390,316,28),(0,30):(392,322,28),(0,31):(388,318,28),(0,33):(372,352,28),(0,34):(390,316,28),(1,10):None,(1,11):None,(1,12):(350,425,28)}
def poly(p):
    im=Image.new('L',(W*2,H*2));ImageDraw.Draw(im).polygon([(x*2,y*2) for x,y in p],fill=255);return np.asarray(im.resize((W,H),Image.BOX))/255
def curve(p,n=160):
    p=np.array(p,float);t=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))];u=np.linspace(0,t[-1],n);return np.c_[PchipInterpolator(t,p[:,0])(u),PchipInterpolator(t,p[:,1])(u)]
def dist(c): # 곡선까지의 거리(1/2픽셀 정확도)
    im=Image.new('L',(W*2,H*2),255);ImageDraw.Draw(im).line([(x*2,y*2) for x,y in c],fill=0,width=1);return nd.distance_transform_edt(np.asarray(im)>0)[::2,::2]/2
edge=lambda d,w=.9:np.clip(.5+d/w,0,1) # d>0이 안쪽
smooth=lambda a,s:nd.gaussian_filter(a.astype(np.float32),s)
R=np.random.default_rng(7);N1=smooth(R.standard_normal((H,W)),1.5);N1/=N1.std();N2=smooth(R.standard_normal((H,W)),3.2);N2/=N2.std()
def puff(rgb,shade,m,d,w): # d: 띠 한쪽 끝에서의 거리, w: 폭 → 도톰한 털
    z=np.sqrt(np.clip(1-(2*d/w-1)**2,0,1));tex=1+.028*N1+.03*N2
    c=FUR*(np.clip(.55+.45*shade,0,1.05)*(.7+.32*z)*tex)[...,None];return rgb+(c-rgb)*m[...,None]
def suit(s,i,im):
    a=np.asarray(im).astype(np.float32);rgb,al=a[...,:3].copy(),a[...,3]/255;r,g,b=rgb[...,0],rgb[...,1],rgb[...,2];o=rgb.copy()
    f=family(s,i);F=FAM[f];dx,dy=SHIFT.get((s,i),(0,0));mv=lambda p:[(x+dx,y+dy) for x,y in p]
    blue=np.clip((b-r*1.12-6)/22,0,1)*(al>.02);V=np.maximum(np.maximum(r,g),b);shade=np.clip(V/205,0,1.15)
    skin=(r>g*1.18)&(g>b*1.05)&(r>120)&(al>.6);lab,n=nd.label(nd.binary_opening(skin,iterations=2));sz=nd.sum(skin,lab,range(1,n+1));fk=int(np.argmax([z if nd.center_of_mass(lab==k+1)[0]<420 else 0 for k,z in enumerate(sz)]))+1
    face=nd.binary_fill_holes(nd.binary_closing(lab==fk,iterations=3))
    # 파랑 → 빨강 (명암 유지)
    t=shade[...,None];red=np.concatenate([205*t**.92,18*t**1.6+3*t,22*t**1.5+3*t],2);o=o+(red-o)*blue[...,None]
    body=blue*1.
    # 옷자락 털
    if f=='ST':
        pts=[]
        for x in range(206+dx,323+dx,2):
            col=(V*al)[430:474,x];q=nd.gaussian_filter1d(col,1.);gr=np.diff(q);k=int(np.argmin(gr));
            if gr[k]<-5 and blue[430+k-4,x]>.5:pts.append((x,430+k+.8))
        p=np.array(pts);keep=np.ones(len(p),bool)
        for _ in range(6):
            c=np.polyfit(p[keep,0]-264-dx,p[keep,1],4 if keep.sum()>30 else 2);e=np.abs(np.polyval(c,p[:,0]-264-dx)-p[:,1]);keep=e<max(1.2,np.median(e[keep])*2.5)
        xs=np.linspace(-61,61,30);hem=[(x+264+dx,float(np.polyval(c,np.clip(x,-57,57)))) for x in xs]
    else:hem=mv(F['hem']) if 'hem' in F else None
    if hem:
        c=curve(hem);d=dist(c);th=13;up=[(x,y-60) for x,y in c];inside=poly(list(map(tuple,c))+up[::-1]);m=edge(th-d)*np.where(inside>.5,1,edge(1.-d)*0+inside)*body
        if f=='ST':m=m*(X>199+dx)*(X<329+dx)
        o=puff(o,shade,m,d,th)
        o*=1-(.22*np.clip(1-(d-th)/5,0,1)*(d>th)*(inside>.5)*body*(1-0))[...,None]
    # 허리띠와 버클
    if 'belt' in F:
        bt=F['bt'];c=curve(mv(F['belt']));d=dist(c);xl,xr=c[0,0],c[-1,0];m=edge(bt/2-d)*body*np.clip(X-xl+.5,0,1)*np.clip(xr-X+.5,0,1)*(face<.5)
        z=np.clip(1-(d/(bt/2))**2,0,1);col=np.array([40,37,39.])*(.55+.6*shade*(.5+.5*z))[...,None];o=o+(col-o)*m[...,None]
        o*=1-(.2*np.clip(1-(d-bt/2)/4,0,1)*(d>bt/2)*body*(X>xl)*(X<xr)*(Y>Y*0+c[:,1].mean()))[...,None]
        if not F.get('nobuckle'):
            k=len(c)//2;cx,cy=c[k];ta=np.arctan2(c[k+4,1]-c[k-4,1],c[k+4,0]-c[k-4,0]);u=(X-cx)*np.cos(ta)+(Y-cy)*np.sin(ta);v=-(X-cx)*np.sin(ta)+(Y-cy)*np.cos(ta)
            def box(hw,hh,rr):
                q=np.maximum(np.abs(u)-hw+rr,0),np.maximum(np.abs(v)-hh+rr,0);return rr-np.hypot(*q)+np.minimum(np.maximum(np.abs(u)-hw+rr,np.abs(v)-hh+rr),0)*-1*((np.abs(u)<hw-rr)&(np.abs(v)<hh-rr))
            hh=bt/2+2.6;D=box(12,hh,3);I=D-4.2;m=edge(D)*(1-edge(I))*al;lit=np.clip(.86-.03*(u+v*1.6)-.02*np.abs(D-2.1)*6,.5,1.25);col=GOLD*lit[...,None];o=o+(col-o)*m[...,None]
    # 장화
    def boot(m,fur,d,w):
        nonlocal o
        hi=np.clip((shade-.72)*1.5,0,1)**2;col=BOOT*(.32+.75*shade)[...,None]+255*(.16*hi)[...,None];o=o+(col-o)*(m*body)[...,None];o=puff(o,shade,fur*body,d,w)
    for p in F.get('hboot',[]):
        c=curve(mv(p));d=dist(c);xl,xr=c[0,0],c[-1,0];inx=((X>=xl)&(X<=xr));yc=np.interp(X[0],c[:,0],c[:,1])[None,:];m=edge(Y-yc)*inx;fu=edge(yc-Y+1.5)*edge(12-(yc-Y))*inx;boot(m,fu,np.clip(yc-Y,0,12),12)
    for p,side in F.get('vboot',[]):
        c=curve(mv(p));xc=np.interp(Y[:,0],c[:,1] if c[0,1]<c[-1,1] else c[::-1,1],c[:,0] if c[0,1]<c[-1,1] else c[::-1,0])[:,None];t=(xc-X)*(1 if side<0 else -1);ymin,ymax=c[:,1].min(),c[:,1].max();iny=(Y>=ymin)&(Y<=ymax)
        sl=sum(poly(mv(q)) for q in F['sleeve']).clip(0,1);th=13;boot(edge(t)*iny,edge(-t+1.5)*edge(th+t)*iny*(Y>ymin+22)*(1-sl),np.clip(-t,0,th),th)
    # 소매 끝 털
    hands=np.zeros((H,W),bool)
    for k,z in enumerate(sz):
        if k+1!=fk and z>40:hands|=lab==k+1
    hands&=~nd.binary_dilation(face,iterations=3);sl=sum(poly(mv(q)) for q in F['sleeve']).clip(0,1)
    if (s,i) in CARD:
        sl=sl*(X<235);q=CARD[(s,i)]
        if q:sl=np.maximum(sl,np.hypot(X-q[0],Y-q[1])<q[2]);hands|=(skin&(np.hypot(X-q[0],Y-q[1])<q[2]))
    d=nd.distance_transform_edt(~hands);th=13
    if f=='S1':cl=[(168,466),(175,482),(187,493)];d=np.minimum(dist(curve(mv(cl))),dist(curve(mv(mir(cl)))));th=12
    m=edge(th-d)*sl*body;o=puff(o,shade,m,np.clip(d,0,th),th)
    o=mustache(o,rgb,face,(s,i))
    return Image.fromarray(np.dstack([o,al*255]).clip(0,255).astype(np.uint8))
DRAW_MUSTACHE=False # 콧수염은 빼기로 함(볼 위치를 찾는 데만 씀)
WIDE=86 # 콧수염 가로 길이(px)
_HALF=[(0,205),(22,192),(55,174),(90,166),(125,172),(160,190),(190,212),(220,228),(242,231),(258,222),(268,206),(276,194),(283,190),(286,200),(282,220),(272,242),(254,266),(232,286),(200,306),(160,322),(118,330),(80,326),(45,312),(18,294),(0,282)]
def STACHE(u,v): # 가운데 기준 좌표(px) → 0~1 마스크
    pts=[(256+x,y) for x,y in _HALF]+[(256-x,y) for x,y in _HALF[::-1]];k=4;sc=WIDE/512
    im=Image.new('L',(512*k//4,512*k//4));ImageDraw.Draw(im).polygon([(x*k/4,y*k/4) for x,y in pts],fill=255);a=np.asarray(im.filter(ImageFilter.GaussianBlur(1.2)))/255
    return nd.map_coordinates(a,[(v/sc/.82+250)*k/4,(u/sc+256)*k/4],order=1,cval=0)
CHEEKS={}
def mustache(o,rgb,face,key=None): # 코와 입 사이의 작은 검은 콧수염: 가운데에서 양옆으로 가늘어지며 끝이 살짝 올라감
    r,g=rgb[...,0],rgb[...,1];ys,_=np.where(face);y0,hgt=ys.min(),ys.max()-ys.min();inner=nd.binary_erosion(face,iterations=6)
    dark=inner&(r<60)&(g<55)&(Y<y0+hgt*.72);lab0,n=nd.label(nd.binary_closing(dark,iterations=3));sz=nd.sum(dark,lab0,range(1,n+1));top=np.argsort(sz)[::-1][:2]
    ey=sorted((nd.center_of_mass(lab0==k+1) for k in top),key=lambda e:e[1]);(ya,xa),(yb,xb)=ey
    roll=np.arctan2(yb-ya,xb-xa);co,si=np.cos(roll),np.sin(roll);ex,eyy=(xa+xb)/2,(ya+yb)/2
    mo=inner&(g<r*.5)&(r>70)&(Y>eyy+26)&(np.abs(X-ex)<60);lab,n=nd.label(nd.binary_closing(mo,iterations=2))
    if n:mo=lab==int(np.argmax(nd.sum(mo,lab,range(1,n+1))))+1
    U=(X-ex)*co+(Y-eyy)*si;Vv=-(X-ex)*si+(Y-eyy)*co
    u0=.75*U[mo].mean() if mo.any() else 0
    tall=max(float(np.ptp(Y[lab0==k+1])) for k in top) # 감은 눈(가는 선)이면 눈 중심이 코에 더 가까움
    v0=46-(9 if tall<16 else 0) # 콧수염 윗선이 코 바로 아래에 오도록
    if key:CHEEKS[key]=[round(float(v),1) for v in(xa,ya,xb,yb)]+[int(tall<16)]
    # 아이콘 모양(가로 512 기준): 가운데가 오목하고 양쪽이 둥글게 부풀었다가 끝이 가늘게 말려 올라감
    m=STACHE(U-u0,Vv-v0);sc=WIDE/512
    yy=(Vv-v0)/sc/.82+250;au=np.abs(U-u0)/sc
    dd=smooth(nd.distance_transform_edt(m>.5),1.2);z=np.sqrt(np.clip(dd/6,0,1)) # 가장자리에서 안쪽으로 도톰하게
    gy,gx=np.gradient(z);lit=np.clip(.78+.22*z-2.2*gy*np.cos(roll)+.8*gx*np.sin(roll)-.5*gx*0,.55,1.06)
    strand=.5+.5*np.sin(au*.14+yy*.045*np.sign(U-u0+1e-6));col=np.array([246,243,238.])*np.clip(lit+.025*strand+.015*N1,.5,1.05)[...,None]
    col=col*(1-.08*np.exp(-(au/12)**2))[...,None]
    if DRAW_MUSTACHE:sh=smooth(np.roll(m,3,0),2.2)*(1-m);o=o*(1-.3*sh)[...,None];o=o+(col-o)*m[...,None]
    return o
if __name__=='__main__':
    for s,(n,N,C) in enumerate([('pocoyo-frames',36,0),('pocoyo-frames-2',15,0)]):
        L=Image.open(SRC+n+'.webp').convert('RGBA');out=Image.new('RGBA',L.size)
        for i in range(N):
            q=(i%6*W,i//6*H);out.paste(suit(s,i,L.crop((*q,q[0]+W,q[1]+H))),q)
        out.save(f'{OUT}/{n}.webp','WEBP',quality=88,alpha_quality=92,method=6)
    # 볼 발그레 위치(눈 두 개의 중심) → src/cheeks.js
    with open(ROOT+'/src/cheeks.js','w') as f:f.write('// tools/santa_suit.py가 만든 파일: 프레임마다 두 눈의 중심 [왼x,왼y,오른x,오른y,감은 눈]\nexport const EYES='+str([[CHEEKS[(s,i)] for i in range(N)] for s,N in((0,36),(1,15))]).replace(' ','')+';\n')
