# 방 그림 두 장(가로·세로)과 창유리 마스크, 산타 시트를 만듭니다. 사용: python compose_room.py 렌더폴더
import sys,os,json
import numpy as np
from PIL import Image,ImageDraw,ImageFilter
from scipy import ndimage as nd
R=sys.argv[1];ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../..');A=ROOT+'/public/assets/'
K=1.5 # 저장 배율
wide=Image.open(ROOT+'/source-assets/christmas-room.png').convert('RGB');tall=Image.open(ROOT+'/source-assets/christmas-room-mobile.png').convert('RGB')
arr=lambda i:np.asarray(i.convert('RGB')).astype(np.float32)/255
img=lambda a:Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8))
L=Image.LANCZOS
def up(i,k=K):return i.resize((round(i.width*k),round(i.height*k)),L)
def paste(base,layer,x,y,k=1.,alpha=None): # x,y: 원본 좌표(배율 전)
    l=layer.resize((round(layer.width*k),round(layer.height*k)),L);base.alpha_composite(l,(0,0)) if False else base.paste(l,(round(x*K),round(y*K)),l if alpha is None else alpha)
def shadow(base,layer,x,y,k,dx,dy,blur,op,color=(20,6,2)):
    l=layer.resize((round(layer.width*k),round(layer.height*k)),L);pad=int(blur*4);a=Image.new('L',(l.width+pad*2,l.height+pad*2),0);a.paste(l.getchannel('A'),(pad,pad));a=a.filter(ImageFilter.GaussianBlur(blur)).point(lambda v:int(v*op))
    base.paste(Image.new('RGB',a.size,color),(round(x*K)-pad+dx,round(y*K)-pad+dy),a)
def glow(base,cx,cy,rx,ry,color,op,mode='screen'):
    a=np.asarray(base).astype(np.float32)/255;H,W=a.shape[:2];yy,xx=np.mgrid[0:H,0:W];d=np.sqrt(((xx-cx*K)/(rx*K))**2+((yy-cy*K)/(ry*K))**2);g=np.clip(1-d,0,1)**2*op;c=np.array(color)/255
    a=1-(1-a)*(1-c*g[...,None]*(.35+.65*a));return img(a)
def sprite(n):
    i=Image.open(f'{R}/{n}').convert('RGBA');return i
# ---- 트리 오려내기 (세로 그림 좌표)
def tree_mask(src,fx=lambda x:x,fy=lambda y:y):
    a=arr(src);H,W=a.shape[:2];r,g,b=a[...,0],a[...,1],a[...,2]
    green=(g>r*1.08)&(g>b*1.25)&(g>.1);teal=np.zeros_like(green)
    m=Image.fromarray(((green)*255).astype(np.uint8));d=ImageDraw.Draw(m)
    for x,y,q in[(888,300,32.5),(774,325,33.5),(690,457,32.5),(934,466,33.5),(773,520,34.5),(628,545,27.5),(920,593,33.5),(847,225,9),(762,250,8),(708,391,9),(824,391,9),(868,391,8),(943,367,9),(930,378,6),(659,509,8),(667,562,9),(843,567,9),(961,556,9),(745,287,31)]:
        d.ellipse([fx(x)-q,fy(y)-q,fx(x)+q,fy(y)+q],fill=255)
    d.polygon([(fx(x),fy(y)) for x,y in[(826,103),(838,132),(865,135),(846,156),(851,185),(826,170),(800,185),(806,156),(787,135),(814,132)]],fill=255)
    d.polygon([(fx(x),fy(y)) for x,y in[(788,600),(842,600),(849,690),(781,690)]],fill=255)
    x0,y0,x1,y1=int(fx(580)),int(fy(95)),int(fx(1012)),int(fy(740))
    n=np.asarray(m).copy()>0;k=np.zeros_like(n);k[max(0,y0):y1,x0:min(W,x1)]=True;n&=k
    n=nd.binary_closing(n,iterations=2);lab,c=nd.label(n);s=nd.sum(n,lab,range(1,c+1));n=lab==1+int(np.argmax(s));n=nd.binary_fill_holes(n)
    return Image.fromarray((n*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.8)).point(lambda v:max(0,min(255,int((v-60)*1.6))))
tm=tree_mask(tall);tree=tall.convert('RGBA');tree.putalpha(tm);tree=tree.crop((580,95,1012,740))
wm=tree_mask(wide,lambda x:x*1.055+466,lambda y:y*.9456-79);wtree=wide.convert('RGBA');wtree.putalpha(wm)
# ---- 창밖
def outside(W,H,zoom,yoff):
    yy=np.linspace(0,1,H)[:,None,None];sky=np.array([13,24,62])*(1-yy)+np.array([52,78,142])*yy;sky=np.repeat(sky,W,1)/255
    rng=np.random.default_rng(4)
    for _ in range(int(60*W*H/(600*400))):
        x,y,r=rng.random()*W,rng.random()*H*.6,rng.random()*1.3+.5;d=np.hypot(np.arange(W)[None]-x,np.arange(H)[:,None]-y);sky+=(np.exp(-(d/r)**2)*(.25+.5*rng.random()))[...,None]*np.array([1,.95,.8])
    mx,my,mr=W*.80,H*.2,H*.085;d=np.hypot(np.arange(W)[None]-mx,np.arange(H)[:,None]-my);sky+=(np.exp(-(d/(mr*2.6))**2)*.28)[...,None]*np.array([1,.92,.7]);k=np.clip((mr-d)+.5,0,1)[...,None];sky=sky*(1-k)+k*np.array([1,.95,.78])*(1-.12*np.clip((np.arange(W)[None]-mx)/mr,-1,1))[...,None]
    b=img(sky).convert('RGBA');o=sprite('out_00.png');a=np.asarray(o).astype(np.float32);c=a[...,:3]/255;lum=c.mean(-1,keepdims=True);warm=np.clip((c[...,:1]-c[...,2:])*14,0,1)*(lum>.86);c=c*np.array([.55,.65,.90])*(1-warm)+np.array([1.,.84,.45])*warm;a[...,:3]=c*255;o=Image.fromarray(a.clip(0,255).astype(np.uint8))
    k=W/o.width*zoom;o=o.resize((round(o.width*k),round(o.height*k)),L);x=(o.width-W)//2;y=o.height-H-round(yoff*H)
    b.alpha_composite(o.crop((x,max(0,y),x+W,max(0,y)+min(H,o.height))),(0,max(0,-y)))
    return b.convert('RGB')
def glaze(src,box,bar,out,frame): # src(원본 크기)에서 유리 부분을 새 풍경으로. box: 유리 전체, bar: 남길 가운데 살 x범위
    x0,y0,x1,y1=box;a=arr(up(src));r,g,b=a[...,0],a[...,1],a[...,2]
    X0,Y0,X1,Y1=[round(v*K) for v in box]
    cur=(r>g*2.1)&(r>.12);cur=nd.binary_closing(nd.binary_opening(cur,iterations=1),iterations=3)
    m=np.zeros(a.shape[:2],np.float32);m[Y0:Y1,X0:X1]=1
    lab,c=nd.label(cur);keep=np.zeros_like(cur)
    for i in range(1,c+1):
        if (lab==i).sum()>9000:keep|=lab==i
    keep=nd.binary_dilation(keep,iterations=1)
    # 커튼 안쪽 가장자리까지만
    cx=(X0+X1)//2
    for y in range(Y0,Y1):
        l=np.where(keep[y,:cx])[0];q=np.where(keep[y,cx:])[0]
        if len(l):m[y,:l.max()+1]=0
        if len(q):m[y,cx+q.min():]=0
    m=nd.gaussian_filter(m,.8);m[:,round(bar[0]*K):round(bar[1]*K)]=0;m[Y1:]=0;m[:Y0]=0
    s=np.asarray(out.resize((X1-X0,Y1-Y0),L)).astype(np.float32)/255;f=np.zeros_like(a);f[Y0:Y1,X0:X1]=s
    # 유리 안쪽 그늘
    dist=nd.distance_transform_edt(m>.5);sh=(1-.45*np.exp(-dist/(7*K)))[...,None]
    # 살
    res=a.copy();bx0,bx1=round(bar[0]*K),round(bar[1]*K);t=np.linspace(0,1,bx1-bx0)[None,:,None];base=np.array(frame)/255*(1.12-.45*np.abs(t-.35)**1.2)
    res[Y0:Y1,bx0:bx1]=base*(.96+.04*np.sin(np.arange(Y1-Y0)/9.)[:,None,None])
    for y in range(Y0,Y1):pass
    res=res*(1-m[...,None])+f*sh*m[...,None]
    mask=Image.fromarray((m*255).astype(np.uint8)).crop((X0,Y0,X1,Y1));return img(res),mask
def save_mask(mask,n):
    z=Image.new('RGBA',mask.size,(255,255,255,0));z.putalpha(mask);z.save(A+n,'WEBP',lossless=True)
def ground(base,cx,cy,rx,ry,op=.5):
    a=np.asarray(base).astype(np.float32);H,W=a.shape[:2];yy,xx=np.mgrid[0:H,0:W];d=((xx-cx*K)/(rx*K))**2+((yy-cy*K)/(ry*K))**2;return Image.fromarray((a*(1-op*np.clip(1-d,0,1)[...,None])).astype(np.uint8))
def place(base,name,vx,vy,cx,floor,k=1.,ab=None,sh=None):
    s=sprite(name);h=s.height/200;x=cx+vx*100*k;y=floor-(vy+h)*100*k;sc=K*.5*k
    if sh:
        for q in sh:shadow(base,s,x,y,sc,*q)
    paste(base,s,x,y,sc);return x,y
# ==== 가로
wm_src=arr(wide);wc=wm_src.copy();wc[537:625,1070:]=wm_src[537:625,:1536-1070][:,::-1]

wide2=img(wc)
g,mask=glaze(wide2,(183,0,588,264),(380,398),outside(606,396,1.0,0),(124,88,52));save_mask(mask,'glass-wide.webp')
W=g.convert('RGB')
W=glow(W,1000,480,520,460,(255,140,40),.5)
place(W,'book_00.png',-2.5,-.9,390,536,sh=[(0,8,14,.55),(10,18,30,.35)])
place(W,'fire_00.png',-2.1,-1,1000,536,sh=[(8,10,12,.5),(22,10,40,.45)])
W=ground(W,1318,588,200,34)
W.paste(wtree_up:=up(wtree),(0,0),wtree_up)
place(W,'gift_00.png',-2.1,-1.1,1327,588,.98,sh=[(0,8,14,.5),(0,20,30,.3)])
W.save(A+'christmas-room.webp','WEBP',quality=88,method=6)
# ==== 세로
TW,TH=1024,2048;FL=830;DY=FL-880
a=arr(wide)[0:330,690:978];lo=nd.gaussian_filter(a,(90,90,0));pat=a/lo;pat=np.concatenate([pat,pat[:,::-1]],1);pat=np.concatenate([pat[::-1],pat],0);pat=np.tile(pat,(2,3,1))[:662+DY,60:60+TW]
pat=1+(pat-1)*1.05
yy,xx=np.mgrid[0:662+DY,0:TW];lit=.93-.22*((xx-600)/800)**2-.18*np.clip(1-yy/240,0,1)**1.5
wall=pat*np.array([214,124,40])/255*lit[...,None]
T=np.zeros((TH,TW,3),np.float32);T[:662+DY]=wall
p=arr(tall)[440:658,230:348];row=np.tile(p,(1,10,1))[:,40:40+TW];mean=row.mean(0,keepdims=True);T[662+DY:FL]=row
fl=arr(tall)[658:1536].copy();fl[:150,512:]=fl[:150,:512][:,::-1];fim=img(fl).resize((TW,TH-FL),L);T[FL:]=arr(fim)
T=up(img(T))
# 창문
w,_m=None,None
tg,tmask=glaze(tall,(122,100,438,370),(272,286),outside(474,405,1.28,0),(150,96,50));
poly=[(10,57),(14,44),(28,40),(38,47),(150,45),(152,51),(404,51),(406,46),(519,47),(530,41),(545,50),(545,64),(534,71),(521,66),(523,110),(521,180),(512,290),(500,366),(501,382),(497,388),(505,440),(513,497),(511,505),(490,509),(465,508),(434,500),(433,494),(448,409),(109,409),(126,496),(120,505),(94,510),(66,508),(41,499),(41,490),(60,388),(56,382),(57,375),(50,320),(40,240),(33,140),(33,90),(37,66),(24,71),(13,66)]
wmk=Image.new('L',(tall.width*3,tall.height*3),0);ImageDraw.Draw(wmk).polygon([(x*3,y*3) for x,y in poly],fill=255);wmk=wmk.resize(tg.size,L).filter(ImageFilter.GaussianBlur(.7))
win=tg.convert('RGBA');win.putalpha(wmk);win=win.crop((0,round(36*K),round(556*K),round(516*K)))
S=1.08;WX,WY=36-10*S,78-4*S
shadow(T,win,WX,WY,S,6,12,16,.5);paste(T,win,WX,WY,S)
tmask=tmask.resize((round(tmask.width*S),round(tmask.height*S)),L);save_mask(tmask,'glass-tall.webp')
TG=[WX+122*S,WY+(100-36)*S,316*S,270*S]
T=glow(T,797,760,520,480,(255,140,40),.5)
place(T,'wall_00.png',-2,4.3,797,FL+12,.9,sh=[(4,22,16,.5)])
place(T,'firetall_00.png',-2.1,-1,797,FL,.92,sh=[(6,10,12,.5),(-18,8,36,.4)])
TS,TX,TY=.72,42,468;T=ground(T,TX+(815-580)*TS,TY+(700-95)*TS,170,26);shadow(T,tree,TX,TY,K*TS,0,8,14,.3);paste(T,tree,TX,TY,K*TS)
place(T,'gifttall_00.png',-2.1,-1.1,TX+(815-580)*TS,TY+(694-95)*TS,.72,sh=[(0,8,14,.5),(0,16,26,.3)])
T.save(A+'christmas-room-mobile.webp','WEBP',quality=86,method=6)
tl=lambda x,y:[round(TX+(x-580)*TS),round(TY+(y-95)*TS)]
print('유리 세로',[round(v,1) for v in TG]);print('트리 전구',[tl(x,y) for x,y in[(825,145),(847,225),(762,250),(708,391),(824,391),(868,391),(943,367),(659,509),(667,562),(843,567),(961,556),(772,318),(931,460),(629,536)]])
# ==== 산타
if os.path.exists(f'{R}/santa/23.png'):
    w,h=644,392;at=Image.new('RGBA',(w*4,h*6))
    for i in range(24):
        s=Image.open(f'{R}/santa/{i:02d}.png').convert('RGBA');q=np.asarray(s).astype(np.float32);q[...,:3]*=q[...,3:]/255;s=Image.fromarray(q.astype(np.uint8)).resize((w,h),L);q=np.asarray(s).astype(np.float32);q[...,:3]=np.where(q[...,3:]>0,q[...,:3]*255/np.maximum(q[...,3:],1),0).clip(0,255);at.paste(Image.fromarray(q.astype(np.uint8)),((i%4)*w,(i//4)*h))
    at.save(A+'santa.webp','WEBP',quality=74,alpha_quality=80,method=6)
