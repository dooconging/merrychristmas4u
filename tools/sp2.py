from sp import *
F=np.load('gen/F.npy',allow_pickle=True).item()
def sheetM(n,j):   # sheet coords -> cell
    c,x0,y0=S[n][j];h=c.shape[0]-12
    q=.86 if n in'AC' else .9
    ys,xs=np.nonzero(c[int(h*q):,:,3]>128);cx=(xs.min()+xs.max())/2
    s=1.022 if n in'BD' else 1
    return lambda p:np.array([(p[0]-x0-cx)*s+BX,(p[1]-y0-h)*s+BY],np.float32),s
G={}
for n in('A','B','D'):
    for j in range(1,9):G[n+str(j)]=F[n+str(j)]
G['K1']=F['K1']
# --- hats on C
Hc=hat(S['A'][1][0]);H3=hat(S['A'][3][0])
def hatlayer(H,srcn,src,n,j,dst,ang):
    c,x0,y0=S[srcn[0]][srcn[1]];f,_=sheetM(n,j);d=f(dst)
    return rotput(H,(float(src[0]-x0),float(src[1]-y0)),(float(d[0]),float(d[1])),ang)
def wear(body,hatl):
    b=body.copy();hm=hatl[...,3]>120
    top=np.where(hm.any(0),hm.argmax(0),-1)
    for x in range(CW):
        if top[x]>=0:b[:top[x]+3,x,3]=0
    xs=np.nonzero(hm.any(0))[0];band=int(np.percentile(np.nonzero(hm)[0],80))
    b[:band-30,:xs.min()+40,3]=0;b[:band-30,xs.max()-25:,3]=0
    return over(b,hatl)
spec={1:((318,395),0),2:((968,402),-9),4:((2223,395),-4),5:((325,1245),4),6:((960,1230),0),7:((1593,1187),0)}
for j,(d,a) in spec.items(): G['C%d'%j]=wear(F['C%d'%j],hatlayer(Hc,('A',1),(321,388),'C',j,d,a))
G['C3']=over(F['C3'],hatlayer(H3,('A',3),(1650,480),'C',3,(1635,465),-11))
# happy-eye variant of C7
f7,_=sheetM('C',7);c8,x8,y8=S['C'][8]
d=f7((1593,1187))-np.array([0,0]);src=(2245-x8,1187-3-y8+0)
L=rotput(c8,(float((1347/.6)-x8),float(702/.6-y8)),tuple(float(q) for q in f7((958/.6,700/.6))),0)
m=np.zeros((CH,CW),np.float32)
for ex in(916,1000):
    e=f7((ex/.6,682/.6));cv2.ellipse(m,(int(e[0]),int(e[1])),(34,40),0,0,360,1,-1)
m=cv2.GaussianBlur(m,(0,0),5)[...,None]
h7=G['C7'].astype(np.float32);G['H7']=np.dstack([h7[...,:3]*(1-m)+L[...,:3]*m,h7[...,3]]).clip(0,255).astype(np.uint8)
# --- real cover on the held card
alb=cv2.imread('tex/o_cover_albedo.png').astype(np.float32);TH,TW=alb.shape[:2]
em=cv2.imread('tex/o_emblem.png',-1).astype(np.float32);lay=json.load(open('tex/layout.json'))['emblem']
ew,eh=int(lay['w']*TW),int(lay['h']*TH);ex,ey=int(lay['x']*TW),int(lay['y']*TH);e=cv2.resize(em,(ew,eh))
yy,xx=np.mgrid[0:TH,0:TW];sh=1+.16*np.cos((xx/TW*1.1+yy/TH*.9)*6.0-1.2);sh=sh[...,None]
art=np.clip(alb*np.array([.92,.97,1.0])*sh,0,255)
a=e[...,3:]/255;art[ey:ey+eh,ex:ex+ew]=art[ey:ey+eh,ex:ex+ew]*(1-a)+e[...,:3]*a
b=26;art[:b]=art[-b:]=(40,28,150);art[:,:b]=art[:,-b:]=(40,28,150)
al=np.full((TH,TW),255,np.uint8);cv2.circle(al,(TW,0),92,0,-1);cv2.circle(al,(TW,TH),92,0,-1)
rim=cv2.dilate((al==0).astype(np.uint8),np.ones((53,53)));art[(rim>0)]=(40,28,150)
ART=np.dstack([art,al]).astype(np.uint8)
ART=cv2.resize(ART,(259,329),interpolation=cv2.INTER_AREA);aw,ah=259,329
tl={'D2':((636,323),(51,-35)),'D3':((1045,314),(70,-42)),'D4':((1449,369),(79,-23)),'D5':((289,784),(23,-82)),'B5':((289,784),(23,-82)),'B6':((683,727),(11,-86)),'D7':((1065,725),(10,-86)),'B7':((1065,725),(10,-86)),'B8':((1452,697),(14,-85)),'D8':((1453,697),(15,-85))}
Hh=97/.6;quads={}
for k,(p,u) in tl.items():
    f,s=sheetM(k[0],int(k[1]));p=f((p[0]/.6,p[1]/.6));u=np.array(u,float);u/=np.linalg.norm(u);r=np.array([-u[1],u[0]])
    hh=Hh*s;ww=hh*aw/ah
    if k in('D2','D3'): p=p-r*(ww-57/.6)*.5
    q=np.float32([p,p+r*ww,p+r*ww-u*hh,p-u*hh]);quads[k]=q.tolist()
    M=cv2.getPerspectiveTransform(np.float32([[0,0],[aw,0],[aw,ah],[0,ah]]),q)
    pa=ART.astype(np.float32);pa[...,:3]*=pa[...,3:]/255
    w=cv2.warpPerspective(pa,M,(CW,CH),flags=cv2.INTER_AREA);wa=w[...,3:];w=np.dstack([np.where(wa>0,w[...,:3]*255/np.maximum(wa,1),0),wa]).clip(0,255).astype(np.uint8)
    c=G[k].copy();h,sa,v=cv2.split(cv2.cvtColor(c[...,:3],cv2.COLOR_BGR2HSV))
    gold=((c[...,3]>80)&(h>=17)&(h<=32)&(sa>85)&(v>90)).astype(np.uint8);gold[:,:BX+60]=0
    gold=cv2.morphologyEx(gold,cv2.MORPH_OPEN,np.ones((3,3)))
    n,l,st,_=cv2.connectedComponentsWithStats(gold);gold=np.isin(l,[i for i in range(1,n) if st[i,4]>150]).astype(np.uint8)
    z=cv2.dilate(gold,np.ones((15,15)))>0
    skin=(h>=5)&(h<=16)&(sa>70)&(sa<190)&(v>105);blue=(h>90)&(h<125)&(sa>70)
    er=z&~skin&~blue
    er=cv2.morphologyEx(er.astype(np.uint8),cv2.MORPH_OPEN,np.ones((2,2)))>0
    c[...,3]=np.where(er|(gold>0),0,c[...,3])
    # drop islands left by the old red edge
    n,l,st,_=cv2.connectedComponentsWithStats((c[...,3]>40).astype(np.uint8));main=1+np.argmax(st[1:,4])
    sk=np.array([i==main or (i>0 and st[i,4]>90 and (skin&(l==i)).sum()>.55*st[i,4]) for i in range(n)])
    c[...,3]=np.where(sk[l],c[...,3],0)
    op=cv2.morphologyEx((c[...,3]>60).astype(np.uint8),cv2.MORPH_OPEN,np.ones((7,7)))
    zz=cv2.dilate(gold,np.ones((21,21)))>0
    c[...,3]=np.where(zz&(op==0),0,c[...,3])
    c[...,3]=np.minimum(c[...,3].astype(np.float32),cv2.GaussianBlur(c[...,3].astype(np.float32),(0,0),.8)+40).clip(0,255).astype(np.uint8)
    G[k+'e']=c;G[k]=over(w,c)
json.dump(quads,open('gen/quads.json','w'))
# --- optical-flow in-betweens (premultiplied)
def mid(a,b,t):
    def pm(x):
        y=x.astype(np.float32);y[...,:3]=y[...,:3]*y[...,3:]/255+np.array([90,200,90])*(1-y[...,3:]/255);return y
    A,B=pm(a),pm(b);ga,gb=[cv2.cvtColor(x[...,:3].astype(np.uint8),cv2.COLOR_BGR2GRAY) for x in(A,B)]
    D=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM);D.setFinestScale(1)
    f=D.calc(ga,gb,None);g=D.calc(gb,ga,None);X,Y=np.meshgrid(np.arange(CW),np.arange(CH))
    ap=a.astype(np.float32);ap[...,:3]*=ap[...,3:]/255;bp=b.astype(np.float32);bp[...,:3]*=bp[...,3:]/255
    wa=cv2.remap(ap,(X-f[...,0]*t).astype(np.float32),(Y-f[...,1]*t).astype(np.float32),cv2.INTER_LINEAR)
    wb=cv2.remap(bp,(X-g[...,0]*(1-t)).astype(np.float32),(Y-g[...,1]*(1-t)).astype(np.float32),cv2.INTER_LINEAR)
    o=wa*(1-t)+wb*t;al=o[...,3:];return np.dstack([np.where(al>0,o[...,:3]*255/np.maximum(al,1),0),al]).clip(0,255).astype(np.uint8)
for t in(.25,.5,.75): G['K1~C2~%g'%t]=mid(G['K1'],G['C2'],t)
for t in(.33,.67): G['A5~A6~%g'%t]=mid(G['A5'],G['A6'],t)
G['A1~C5~.5']=mid(G['A1'],G['C5'],.5);G['A1~A2~.5']=mid(G['A1'],G['A2'],.5);G['B8~D8']=mid(G['B8'],G['D8'],.5);G['A8~B1']=mid(G['A8'],G['B1'],.5);G['B1~B2']=mid(G['B1'],G['B2'],.5);G['B2~D1']=mid(G['B2'],G['D1'],.5);G['B6~D7']=mid(G['B6'],G['D7'],.5)
np.save('gen/G.npy',G,allow_pickle=True)
def th(f):return cv2.resize((f[...,:3]*(f[...,3:]/255.)+np.array([60,80,150])*(1-f[...,3:]/255.)).astype(np.uint8),(315,330),interpolation=cv2.INTER_AREA)
def show(rows,o):cv2.imwrite(o,np.vstack([np.hstack([th(G[q]) for q in r]) for r in rows]))
show([['K1','K1~C2~0.25','K1~C2~0.75','C2','C4','C5'],['C7','H7','D2','D3','D4','D5'],['B6','D7','B8','D8','B8e','D8e'],['A1~C5~.5','A1~A2~.5','A8~B1','B1~B2','B2~D1','B6~D7']],'gen/v1.png')
