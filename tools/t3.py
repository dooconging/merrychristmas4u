import cv2,numpy as np
rng=np.random.default_rng(3)
A='~/Documents/Codex/2026-12-03/referenced-chatgpt-conversation-this-is-an/outputs/christmas-invitation/public/assets/'
i=cv2.imread(A+'card-inside.png',-1)
PAD=20;W,H=740,940;S=1.4;TW,TH=1036,1316
def warp(q):
    M=cv2.getPerspectiveTransform(np.float32(q),np.float32([[0,PAD],[W,PAD],[W,PAD+H],[0,PAD+H]]))
    T=np.diag([S,S,1.]);return cv2.warpPerspective(i,T@M,(TW,int((H+2*PAD)*S)),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
pages={'left':warp([(28,40),(768,64),(768,954),(28,982)]),'right':warp([(768,64),(1507,40),(1507,982),(768,954)])}
P=int(PAD*S)
for n,p in pages.items():
    f=p[:,::-1] if n=='right' else p          # work mirrored so spine is always at right edge
    f=f[...,:3].copy()
    hh,ww=f.shape[:2]
    # ---- bow segmentation near the spine
    h,s,v=cv2.split(cv2.cvtColor(f,cv2.COLOR_BGR2HSV))
    gc=np.full((hh,ww),cv2.GC_BGD,np.uint8)
    x0,y1=int(575*S),P+int(195*S)
    gc[:y1,x0:]=cv2.GC_PR_BGD
    red=((h<7)|(h>172))&(s>150)
    poly=np.zeros((hh,ww),np.uint8)
    pts=np.array([[740,0],[700,0],[640,-4],[612,8],[602,40],[601,80],[612,102],[630,104],[584,141],[626,142],[640,188],[668,148],[664,130],[668,122],[690,98],[712,86],[740,90]])*S
    body=np.array([[252,83],[230,82],[222,84],[204,62],[185,43],[165,32],[150,28],[120,27],[95,30],[78,38],[72,60],[66,100],[59,130],[60,152],[68,163],[80,167],[98,169],[70,195],[33,226],[76,226],[84,240],[110,288],[126,254],[144,230],[150,226],[160,242],[176,252],[190,258],[206,257],[222,252],[232,256],[246,250],[252,246]],np.int32)
    body[:,0]+=x0
    cv2.fillPoly(poly,[body],255)
    if n=='right':pass
    bow=cv2.GaussianBlur(poly,(0,0),1.0)
    # ---- flatten paper illumination
    flt=f.astype(np.float32)
    lum=cv2.cvtColor(f,cv2.COLOR_BGR2GRAY).astype(np.float32)
    paper=((s<75)&(v>205)).astype(np.uint8)
    paper=cv2.erode(paper,np.ones((15,15)))
    paper[cv2.dilate(poly,np.ones((61,61)))>0]=0
    # exclude snow/ornament corners
    paper[int(560*S):,:int(480*S)]=0;paper[:int(250*S),:int(270*S)]=0
    w=paper.astype(np.float32)+1e-5
    target=np.array([205,231,249],np.float32)
    e=.04
    ib=np.dstack([cv2.GaussianBlur(flt[...,k]*w,(0,0),170)/cv2.GaussianBlur(w,(0,0),170) for k in range(3)])
    ill=np.dstack([(cv2.GaussianBlur(flt[...,k]*w,(0,0),45)+e*ib[...,k])/(cv2.GaussianBlur(w,(0,0),45)+e) for k in range(3)])
    gain=np.clip(target/ill,.93,1.10)
    lab=cv2.cvtColor(f,cv2.COLOR_BGR2LAB).astype(np.float32)
    k=np.clip((lab[...,0]-185)/25,0,1)*np.clip((22-np.abs(lab[...,1]-132))/10,0,1)
    k=cv2.GaussianBlur(k,(0,0),1)[...,None]
    out=flt*(1-k)+flt*gain*k
    g0=out[P+int(330*S):P+int(560*S),int(200*S):int(620*S)];g0=g0-cv2.GaussianBlur(g0,(0,0),9)
    fill=np.tile(np.concatenate([np.concatenate([g0,g0[:,::-1]],1),np.concatenate([g0,g0[:,::-1]],1)[::-1]],0),(4,2,1))[:hh,:ww]+target
    # flat paper where bow and its baked shadow were; keep scroll strokes
    z=np.zeros((hh,ww),np.float32);z[P+int(66*S):P+int(330*S),int(505*S):]=1
    sat=((s>100)&(h>10)&(h<27)).astype(np.uint8);sat[:P+int(72*S)]=0;sat[:,:int(400*S)]=0;sat[:,int(588*S):]=0;sat[P+int(140*S):]=0
    sat=cv2.morphologyEx(sat,cv2.MORPH_OPEN,np.ones((3,3)))
    nn,lb,ss,_=cv2.connectedComponentsWithStats(sat);sat=(lb==1+np.argmax(ss[1:,4])).astype(np.uint8)
    z=cv2.GaussianBlur(z,(0,0),12)*(z>0)
    z[:,int(560*S):]=np.maximum(z[:,int(560*S):],(np.arange(hh)[:,None]>P+66*S)*(np.arange(hh)[:,None]<P+250*S))
    z=z*(1-cv2.GaussianBlur(cv2.dilate(sat,np.ones((3,3))).astype(np.float32),(0,0),1))
    out=out*(1-z[...,None])+fill*z[...,None]
    # rows with paper edge + gold rules: continue them straight to the spine
    yt=P+int(66*S);col=out[:yt,int(520*S):int(560*S)].mean(1,keepdims=True)
    ramp=np.clip((np.arange(ww)-int(540*S))/30,0,1)[None,:,None]
    out[:yt]=out[:yt]*(1-ramp)+col*ramp
    # spine gutter line (baked crease) -> real fold does this
    cw=int(14*S);pm=k[:,-cw:]
    out[:,-cw:]=np.where(pm>.3,fill[:,-cw:]*.6+out[:,-cw:]*.4,out[:,-cw:])
    # masks
    H2=cv2.cvtColor(np.clip(out,0,255).astype(np.uint8),cv2.COLOR_BGR2HSV)
    gold=((H2[...,0]>12)&(H2[...,0]<27)&(H2[...,1]>95)).astype(np.uint8)
    vv=lambda q:int(q*2072/2000)
    keep=gold.copy();gold[:P+vv(54)]=0;gold[P+vv(1214):]=0;gold[:,:vv(70)]=0
    def box(x0,y0,x1,y1,val=0): gold[P+vv(y0):P+vv(y1),vv(x0):vv(x1)]=val
    box(155,100,350,320);box(100,740,480,1120);box(250,1120,700,1160);box(900,100,1000,400)
    if n=='left':
        kk=gold*0;kk[P+vv(776):P+vv(880),vv(150):vv(256)]=keep[P+vv(776):P+vv(880),vv(150):vv(256)];gold|=kk
        for cx,cy,r in((265,984,23),(170,1045,22)): cv2.circle(gold,(vv(cx),P+vv(cy)),r,1,-1)
    gold[P+int(70*S):P+int(160*S),int(575*S):]=0
    gold=cv2.morphologyEx(gold*255,cv2.MORPH_CLOSE,np.ones((3,3)))
    gold=cv2.GaussianBlur(gold,(0,0),1)
    L=cv2.GaussianBlur(cv2.cvtColor(np.clip(out,0,255).astype(np.uint8),cv2.COLOR_BGR2GRAY).astype(np.float32),(0,0),.8)
    orn=((H2[...,1]>100)).astype(np.uint8)*255
    orn=cv2.morphologyEx(orn,cv2.MORPH_OPEN,np.ones((3,3)))
    noise=cv2.GaussianBlur(rng.normal(0,1,(hh,ww)).astype(np.float32),(0,0),1.3)*9
    bump=90+noise*(1-gold/255.)+cv2.GaussianBlur(orn.astype(np.float32),(0,0),4)*.35+cv2.GaussianBlur(gold.astype(np.float32),(0,0),1.5)*.25
    rough=.92-gold/255.*.5
    bowrgba=np.dstack([flt,bow.astype(np.float32)])
    un=(lambda a:a[:,::-1]) if n=='right' else (lambda a:a)
    crop=lambda a:a[P:P+TH]
    w8=lambda nme,a:cv2.imwrite('tex/o_'+n+'_'+nme+'.png',np.clip(a,0,255).astype(np.uint8))
    w8('albedo',un(crop(out)));w8('bump',un(crop(bump)));w8('gold',un(crop(gold)));w8('rough',un(crop(rough*255)))
    bx=int(560*S);w8('bow',un(bowrgba[:P+int(200*S),bx:]))
print('bow size',P+int(200*S),TW-int(560*S),'pad',P)
L=cv2.imread('tex/o_left_albedo.png');R=cv2.imread('tex/o_right_albedo.png')
cv2.imwrite('tex/v.png',np.hstack([L,R,]))
def ov(n):
    b=cv2.imread('tex/o_%s_bow.png'%n,-1);a=b[...,3:]/255.;return (b[...,:3]*a+np.array([200,0,200])*(1-a)).astype(np.uint8)
cv2.imwrite('tex/v2.png',np.vstack([np.hstack([ov('left'),ov('right')]),np.hstack([cv2.resize(cv2.imread('tex/o_%s_gold.png'%n),(252,320)) for n in('left','right')])[:, :504] if False else np.hstack([ov('left'),ov('right')])]))
cv2.imwrite('tex/v3.png',np.hstack([cv2.imread('tex/o_left_gold.png'),cv2.imread('tex/o_right_bump.png')]))
