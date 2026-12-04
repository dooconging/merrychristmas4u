# 장작 타는 소리(10초 원본)를 끊김·겹침 없이 도는 약 30초 소리로 만듭니다.
# 원본 여러 구간을 0.7초씩 부드럽게 이어 붙이고, 마지막 구간이 첫 구간으로 자연스럽게 이어지게 합니다.
# 사용: python make_fire.py 원본.wav 출력.wav  → 이어서 afconvert로 m4a로 바꿈(README 참고)
import sys
import numpy as np
from scipy.io import wavfile
from scipy.signal import resample_poly
src,out=sys.argv[1],sys.argv[2]
r,a=wavfile.read(src);x=a.astype(np.float64)/(2**31 if a.dtype==np.int32 else 2**15 if a.dtype==np.int16 else 1)
if x.ndim==1:x=x[:,None]
R=44100;x=resample_poly(x,R,r,axis=0) if r!=R else x
TARGET_DB=-23.2 # 배경음(bgm.mp3)과 같은 평균 크기 → 코드의 FIRE 값으로 최종 크기를 정함
XF=int(.7*R);PAD=int(.5*R)
rng=np.random.default_rng(12);n=len(x);chunks=[];total=0;last=-9
while total<30*R: # 4~6초 구간을 원본의 서로 다른 곳에서 가져옴(바로 앞 구간과 겹치지 않게)
    L=int(rng.uniform(4,6)*R);s=int(rng.uniform(.1*R,n-L-XF-.1*R))
    if abs(s-last)<2*R:continue
    chunks.append((s,L));total+=L;last=s
loop=np.zeros((total,x.shape[1]));t=np.linspace(0,np.pi/2,XF)[:,None];fin,fout=np.sin(t),np.cos(t);pos=0
for s,L in chunks: # 각 구간 = 본체 L + 다음 구간과 섞이는 꼬리 XF (같은 크기로 섞어 소리가 커지거나 비지 않음)
    seg=x[s:s+L+XF].copy();seg[:XF]*=fin;seg[L:]*=fout
    idx=(pos+np.arange(L+XF))%total;np.add.at(loop,idx,seg);pos+=L
loop*=10**(TARGET_DB/20)/np.sqrt((loop**2).mean())
full=np.concatenate([loop[-PAD:],loop,loop[:PAD]]) # 앞뒤 여유: 압축 때문에 몇 ms 밀려도 이음매가 그대로 맞음
wavfile.write(out,R,(np.clip(full,-1,1)*32767).astype(np.int16))
print(f'반복 구간: {PAD/R:.6f}초 ~ {(PAD+total)/R:.6f}초, 구간 {len(chunks)}개, 최대 {abs(full).max():.2f}')
