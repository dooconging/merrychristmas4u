#define NL 3
void light(int i,out vec3 p,out vec3 c){if(i==0){p=vec3(-4.5,9.5,8.);c=vec3(.6,.45,.3);}else if(i==1){p=vec3(.0,.62,.16);c=vec3(1.5,.62,.16)*.95;}else{p=vec3(5.,6.,4.);c=vec3(.22,.15,.1);}}
#include
float body(vec3 p,out float isb){ // 벽돌 몸통
 float d=box(p-vec3(0,1.38,.3),vec3(1.5,1.38,.36),.03);
 float ch=box(p-vec3(0,4.4,.1),vec3(1.2,1.8,.34),.03);

#ifdef NOCH
 return d;
#endif
 return min(d,ch);}
float stocking(vec3 p){float d=capc(p,vec3(0,0,0),vec3(0,-.42,0),.135,.12);d=smin(d,capc(p,vec3(0,-.46,0),vec3(.17,-.54,0),.135,.115),.08);return d;}
vec2 map(vec3 p){
 vec2 a=vec2(1e9,0);float ib;
 if(p.z<.8){float d=body(p,ib);
 // 아치 화구
 float ar=max(length(vec2(p.x,max(p.y-.72,0.)))-.86,-(p.y+.2));float hole=max(ar,-(p.z+.32));
 d=smax(d,-hole,.03);
 if(d<.12){vec2 id;vec2 u=abs(p.x)>1.19&&p.y>2.7?p.xy:p.xy;vec3 n2=p;float sx=p.y>2.76?1.2:1.5;if(abs(p.x)>sx-.012&&p.z<.62)u=vec2(p.z+9.,p.y);
  if(ar<.0||(ar<.04&&p.z<.6)){u=vec2(atan(p.x,max(p.y-.72,.001)+.0)*.9+p.z*.0,p.z*1.);}
  float rd=length(vec2(p.x,max(p.y-.72,0.)));bool vs=p.z>.6&&ar<.3&&ar>0.;float b;
  if(vs&&p.y>.72){float an=atan(p.x,p.y-.72);vec2 f=vec2(mod(an*1.01+.105,.21)-.105,ar-.15);vec2 q=abs(f)-vec2(.094,.135)+.03;b=length(max(q,0.))+min(max(q.x,q.y),0.)-.03;}
  else if(vs){vec2 f=vec2(ar-.15,mod(p.y-.72,.21)-.105);vec2 q=abs(f)-vec2(.135,.094)+.03;b=length(max(q,0.))+min(max(q.x,q.y),0.)-.03;}
  else b=brickH(u,id);
  d-=.028*smoothstep(.02,-.02,b)+.006*ns(p*22.);}
 a=U(a,d*.75,1.);}else a=U(a,p.z-.7,1.);
 // 화구 안쪽 뒷벽
 {float bk=box(p-vec3(0,.8,-.36),vec3(1.,.95,.06),.01);a=U(a,bk,2.);}
 // 난로 바닥돌
 a=U(a,box(p-vec3(0,.045,.72),vec3(1.78,.06,.62),.03),3.);
 // 선반
 a=U(a,box(p-vec3(0,2.86,.42),vec3(1.78,.1,.52),.04),4.);
 a=U(a,box(p-vec3(0,2.7,.36),vec3(1.62,.075,.42),.04),4.);
 // 장작
 {float bb=box(p-vec3(0,.35,.1),vec3(.9,.45,.42),0.);if(bb>.2)a=U(a,bb,5.);else{
 vec3 q=p-vec3(0,.2,.1);
 float lg=cap(q,vec3(-.55,0,.12),vec3(.55,.0,.16),.115);lg=min(lg,cap(q,vec3(-.5,0,-.16),vec3(.52,.02,-.14),.11));
 vec3 A=vec3(-.42,.2,-.1),B=vec3(.46,.24,.1);lg=min(lg,cap(q,A,B,.105));
 lg=min(lg,cap(q,vec3(.34,.16,.22),vec3(-.12,.36,-.1),.08));
 lg+=.014*ns(p*vec3(9,26,26));a=U(a,lg*.8,5.);
 float em=1e9;for(float i=0.;i<11.;i++){vec3 c=vec3(-.6+i*.12,.1+.03*h1(i),.06+.22*h1(i+9.)-.1);em=min(em,sph(p-c,.07+.03*h1(i+4.)));}
 a=U(a,em,6.);
 // 받침쇠
 a=U(a,min(cap(p,vec3(-.62,.07,.34),vec3(-.62,.42,.36),.03),cap(p,vec3(.62,.07,.34),vec3(.62,.42,.36),.03)),7.);
 a=U(a,min(sph(p-vec3(-.62,.45,.36),.06),sph(p-vec3(.62,.45,.36),.06)),8.);
 a=U(a,cap(p,vec3(-.62,.16,.35),vec3(.62,.16,.35),.022),7.);}}
 // 양말 세 개
 {float bb=box(p-vec3(0,2.3,.86),vec3(1.5,.56,.3),0.);if(bb>.2)a=U(a,bb,10.);else for(int i=0;i<3;i++){float fi=float(i)-1.;vec3 q=p-vec3(fi*1.02-.06,2.58,.86);q.xy=rot(.06*fi)*q.xy;q.z*=1.15;
  a=U(a,stocking(q)*.9,10.+float(i));a=U(a,(cyl(q-vec3(0,.02,0),.165,.085,.06)-.006*ns(p*40.)),13.);a=U(a,tor((q-vec3(-.1,.15,0)).xzy,.045,.014),13.);}}
 // 선반 앞 전나무 가랜드
 {float yy=2.78-.13*abs(sin(p.x*1.95+1.57*.0))-.0;float gd=length(vec2(p.y-yy-.08,p.z-.95))-.095;if(gd<.3){gd-=.075*(ns(p*15.)+.5*ns(p*34.))-.02;}gd=max(gd,abs(p.x)-1.74);gd=gd>.35?gd-.1:gd;a=U(a,gd*.55,14.);
  for(float i=0.;i<9.;i++){float x=-1.6+i*.4;float y=2.8-.13*abs(sin(x*1.95));a=U(a,sph(p-vec3(x,y+.04,1.06),.07),15.+mod(i,3.));}}
 // 선반 위: 촛대 셋, 시계, 작은 집
 {float bb=box(p-vec3(0,3.42,.42),vec3(1.78,.6,.42),0.);if(bb>.2)a=U(a,bb,18.);else{vec3 q=p-vec3(0,2.96,.42);
 for(float i=0.;i<3.;i++){vec3 c=q-vec3(-1.5+i*.26,0,.2+.1*mod(i,2.));float hh=.2+.1*mod(i+1.,2.)+.02*i;a=U(a,cyl(c-vec3(0,hh*.5+.04,0),.075,hh*.5,.02),18.);a=U(a,cyl(c-vec3(0,.025,0),.12,.03,.02),8.);
  a=U(a,smin(sph(c-vec3(0,hh+.1,0),.032),capc(c,vec3(0,hh+.12,0),vec3(0,hh+.2,0),.028,.004),.04),19.);}
 vec3 k=q-vec3(1.32,.3,.2);float ck=box(k-vec3(0,-.06,0),vec3(.27,.24,.14),.06);ck=smin(ck,max(length(k.xy-vec2(0,.02))-.27,abs(k.z)-.14)-.0,.05);a=U(a,ck,20.);a=U(a,max(length(k.xy)-.2,abs(k.z-.14)-.025)-.01,21.);a=U(a,max(abs(length(k.xy)-.205)-.018,abs(k.z-.155)-.015)-.01,8.);
 a=U(a,min(cap(k,vec3(0,0,.18),vec3(0,.12,.18),.013),cap(k,vec3(0,0,.18),vec3(-.08,.04,.18),.013)),22.);
 // 눈사람
 vec3 s=q-vec3(.82,0,.05);a=U(a,smin(sph(s-vec3(0,.16,0),.17),sph(s-vec3(0,.4,0),.125),.04),13.5);a=U(a,capc(s,vec3(0,.4,.11),vec3(.02,.39,.24),.028,.006),23.);a=U(a,min(sph(s-vec3(-.045,.44,.115),.017),sph(s-vec3(.045,.44,.115),.017)),22.);a=U(a,tor(s-vec3(0,.3,0),.115,.035),10.);a=U(a,min(cyl(s-vec3(0,.52,0),.15,.014,.01),cyl(s-vec3(0,.6,0),.095,.09,.02)),22.);}}
 // 화환
 
#ifndef NOCH
 {vec3 q=p-vec3(0,4.35,.52);float bb=box(q-vec3(0,-.1,.08),vec3(.8,.95,.3),0.);if(bb>.2)a=U(a,bb,14.);else{float r=length(q.xy);float w=length(vec2(r-.52,q.z))-.14;if(w<.3)w-=.1*(ns(p*13.)+.5*ns(p*30.))-.03;a=U(a,w*.55,14.);
 for(float i=0.;i<8.;i++){float an=i*.785+.4;a=U(a,sph(q-vec3(cos(an)*.52,sin(an)*.52,.17),.075),15.+mod(i,3.));}
 vec3 b=q-vec3(0,-.5,.2);vec3 bb=vec3(abs(b.x),b.yz);float bw=ell(bb-vec3(.19,.07,0),vec3(.19,.12,.09));bw=min(bw,sph(b,.085));vec3 tq=bb-vec3(.02,-.06,0);bw=min(bw,capc(bb,vec3(.02,-.05,0),vec3(.17,-.36,.02),.04,.085));a=U(a,bw*.9,24.);}}
#endif
 return a;}
Mat mat(float m,vec3 p,vec3 n){
 if(m<1.5){vec2 id;vec2 u=p.xy;float sx=p.y>2.76?1.2:1.5;if(abs(n.x)>.7)u=vec2(p.z+9.,p.y);float ar=length(vec2(p.x,max(p.y-.72,0.)))-.86;float b;
  if(p.z>.6&&ar<.3&&ar>-.02){float an=p.y>.72?atan(p.x,p.y-.72)*1.01:0.;float kk=p.y>.72?floor((an+.105)/.21):floor((p.y-.72)/.21)+40.*sign(p.x);id=vec2(kk,77.);float f=p.y>.72?abs(mod(an+.105,.21)-.105):abs(mod(p.y-.72,.21)-.105);b=max(f-.094,abs(ar-.15)-.135);}
  else b=brickH(u,id);
  if(p.z<.55&&ar<.06&&p.y<1.7){return M(vec3(.09,.05,.035),.9,.1);}
  vec3 c=mix(vec3(.36,.1,.055),vec3(.47,.16,.08),h2(id));c=mix(c,vec3(.25,.07,.045),step(.8,h2(id+3.)));c*=.86+.28*ns(p*9.);
  c=mix(c,vec3(.40,.27,.18),smoothstep(-.004,.012,b));
  c*=mix(1.,.45,smoothstep(.5,.0,ar)*smoothstep(.2,1.9,p.y)*step(p.y,2.6)*.8);return M(c,.85,.15);}
 if(m<2.5){vec2 id;float b=brickH(p.xy,id);return M(vec3(.10,.05,.032)*(.6+.6*h2(id))*mix(1.,.5,step(0.,b)),.9,.1);}
 if(m<3.5)return M(vec3(.40,.33,.27)*(.8+.3*ns(p*12.)),.7,.2);
 if(m<4.5)return M(wood(p,vec3(.27,.115,.045)),.4,.6);
 if(m<5.5){Mat k=M(vec3(.2,.09,.04)*(.5+ns(p*vec3(8,30,30))),.9,.1);float g=smoothstep(.5,.75,ns(p*11.))*smoothstep(.5,.15,p.y);k.e=vec3(1.6,.32,.04)*g*.9;return k;}
 if(m<6.5){Mat k=M(vec3(.1,.04,.02),.9,.1);float g=ns(p*16.);k.e=mix(vec3(.5,.06,.01),vec3(2.2,.75,.12),g);return k;}
 if(m<7.5)return M(vec3(.04),.5,.6);
 if(m<8.5)return M(vec3(.8,.46,.12),.3,1.);
 if(m<10.5)return M(vec3(.6,.03,.04),.8,.2);
 if(m<11.5)return M(vec3(.04,.26,.1),.8,.2);
 if(m<12.5)return M(vec3(.05,.24,.5),.8,.2);
 if(m<13.7)return M(vec3(.8,.76,.7),.9,.1);
 if(m<14.5)return M(mix(vec3(.02,.12,.03),vec3(.06,.26,.05),ns(p*20.)),.8,.15);
 if(m<15.5)return M(vec3(.65,.03,.035),.15,1.);
 if(m<16.5)return M(vec3(.82,.5,.1),.2,1.);
 if(m<17.5)return M(vec3(.05,.42,.52),.15,1.);
 if(m<18.5)return M(vec3(.8,.72,.58),.6,.4);
 if(m<19.5){Mat k=M(vec3(1),.5,0.);k.e=vec3(2.6,1.35,.4);return k;}
 if(m<20.5)return M(wood(p,vec3(.34,.14,.05)),.35,.7);
 if(m<21.5)return M(vec3(.85,.78,.62),.5,.5);
 if(m<22.5)return M(vec3(.03),.5,.4);
 if(m<23.5)return M(vec3(.85,.3,.05),.6,.3);
 return M(vec3(.62,.03,.04),.5,.4);}
