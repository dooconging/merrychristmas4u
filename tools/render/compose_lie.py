# 턱을 받치고 엎드린 포코요: 새로 그린 몸 8장·손 1장 + 원래 그림에서 가져온 머리 5장 → pocoyo-lie.webp. 사용: python compose_lie.py 렌더폴더
import os,sys
import numpy as np
from PIL import Image,ImageDraw,ImageFilter
from scipy import ndimage as nd
R=sys.argv[1];A=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../public/assets/');W,H=554,581
src=Image.open(A+'pocoyo-frames.webp').convert('RGBA')
def head(i,cut,chin): # cut: 이 아래는 몸, chin: 턱 끝
    a=np.asarray(src.crop((i%6*W,i//6*H,i%6*W+W,i//6*H+H))).astype(np.float32).copy();skin=(a[...,0]>a[...,2]*1.15)&(a[...,1]>70);y=np.arange(H)[:,None]
    a[...,3]=np.where(y<cut,a[...,3],np.where((y<chin)&skin,a[...,3],0));lab,n=nd.label(a[...,3]>20);a[...,3]*=lab==np.argmax(nd.sum(a[...,3]>20,lab,range(1,n+1)))+1
    xs=np.where(a[int(cut)-14]@np.array([0,0,0,1])>20)[0];o=Image.new('RGBA',(W,H));o.paste(Image.fromarray(a.astype(np.uint8)),(0,394-chin));return o
def soft(im,size):
    q=np.asarray(im).astype(np.float32);q[...,:3]*=q[...,3:]/255;q=np.asarray(Image.fromarray(q.astype(np.uint8)).resize(size,Image.LANCZOS)).astype(np.float32);q[...,:3]=np.where(q[...,3:]>0,q[...,:3]*255/np.maximum(q[...,3:],1),0).clip(0,255);return q
sh=Image.new('L',(W,H),0);ImageDraw.Draw(sh).ellipse([168,456,328,506],fill=150);sh=np.asarray(sh.filter(ImageFilter.GaussianBlur(10)))[...,None]/255
out=Image.new('RGBA',(W*5,H*3))
for f in range(8):
    q=soft(Image.open(f'{R}/lie/{f:02d}.png').convert('RGBA'),(W,H));q[...,:3]*=1-.55*sh;out.paste(Image.fromarray(q.astype(np.uint8)),(f%5*W,f//5*H))
CUTS=dict(sit=(5,386,394),joy=(9,341,349),wink=(10,341,349),blink=(8,380,388),doze=(0,386,394))
for k,(i,c,h) in enumerate(CUTS.values()):out.paste(head(i,c,h),((8+k)%5*W,(8+k)//5*H))
# 턱을 받친 아래팔과 손. 손이 볼에 닿은 그림자를 얼굴 위에만 함께 넣음(얼굴 위치는 pocoyo.js의 HEAD_AT과 같게)
F=soft(Image.open(f'{R}/lief00.png').convert('RGBA'),(W,H));HX,HY=-17,84
face=Image.new('L',(W,H));face.paste(head(*CUTS['sit']).getchannel('A'),(HX,HY));fa=np.asarray(face)/255
hs=nd.shift(nd.gaussian_filter(F[...,3]/255,7),(-5,0))*fa*.5;fA=F[...,3]/255;al=fA+hs*(1-fA)
F[...,:3]=(F[...,:3]*fA[...,None]+np.array([60,16,8])*(hs*(1-fA))[...,None])/np.maximum(al,1e-3)[...,None];F[...,3]=al*255
out.paste(Image.fromarray(F.clip(0,255).astype(np.uint8)),(13%5*W,13//5*H))
out.save(A+'pocoyo-lie.webp','WEBP',quality=86,alpha_quality=92,method=6)
t=Image.new('RGBA',(W*5,H*3),(150,60,40,255));t.alpha_composite(out);t.convert('RGB').resize((W*5//2,H*3//2)).save(R+'/lie.png')
