// 정면으로 엎드린 포코요의 몸(머리 제외). 1단위 = 프레임 100px, 원점 = 발 기준선 가운데
#define STEP .8
#define FAR 24.
#define NL 2
#define LSIZE .3
void light(int i,out vec3 p,out vec3 c){if(i==0){p=vec3(-1.5,8.,7.);c=vec3(.62);}else{p=vec3(4.,3.,6.);c=vec3(.2);}}
vec3 sky(vec3 d){return mix(vec3(.42,.36,.34),vec3(.9),d.y*.5+.5)*.62;}
void camera(vec2 px,out vec3 o,out vec3 d){vec2 q=vec2(-2.77,-.224)+px*5.54/R.x;float a=.40;q.y-=.26;q.x+=.3;vec3 f=vec3(0,-sin(a),-cos(a)),u=vec3(0,cos(a),-sin(a));o=vec3(q.x,0,0)+u*q.y-f*10.;d=f;}
float hand(vec3 k){ // 살포시 오므려 볼을 괸 손: 둥근 손등이 앞, 손가락은 볼 쪽으로 감겨 안 보임
 float d=ell(k,vec3(.195,.25,.17));
 for(float i=0.;i<4.;i++){float y=.15-.085*i;d=smin(d,cap(k,vec3(-.03,y,.06),vec3(-.165+.02*abs(i-1.2),y+.02,.03),.06),.06);}
 return smin(d,cap(k,vec3(.02,-.06,.1),vec3(-.1,.13,.1),.05),.07);}
vec2 body(vec3 p){vec2 a=vec2(1e9,0);float ph=T*6.2831853,br=.012*sin(ph);vec3 m=vec3(abs(p.x),p.yz);
 // 몸통: 머리 뒤로 이어지며 엉덩이와 두 다리가 오른쪽 뒤로 살짝 보임
 float tr=capc(p,vec3(0,.72,-.2),vec3(.85,.5+br,-1.5),.6,.62);tr=smin(tr,ell(p-vec3(1.0,.5+br,-1.6),vec3(.68,.56,.6)),.15);tr=smin(tr,ell(p-vec3(0,.4,.02),vec3(.66,.36,.40)),.2);a=U(a,tr,1.);
 for(float s=-1.;s<2.;s+=2.){float w=sin(ph+(s>0.?3.14159:0.));vec3 A=vec3(1.1+s*.28,.42,-1.8),B=vec3(1.5+s*.38,.28,-2.3-s*-.1),D=normalize(vec3(.12+s*.12-.10*w,1.,-.05+.38*w));vec3 C=B+D*(.95+.1*w);
  float l=smin(capc(p,A,B,.32,.27),capc(p,B,C,.26,.21),.16);
  vec3 f=p-C-D*.22-vec3(0,0,.06);f.xy=rot(.1+s*.12)*f.xy;f.yz=rot(.1-.3*w)*f.yz;
  float ft=ell(f,vec3(.33,.42,.25));l=smin(l,ft,.1);a=U(a,l,1.5);a=U(a,ell(f-vec3(0,.02,.205),vec3(.24,.32,.06)),1.8);}
 // 윗팔: 어깨에서 바닥의 팔꿈치까지
 vec3 E=vec3(.94,.25,.42);a=U(a,capc(m,vec3(.72,.8,-.15),E,.3,.26),1.2);
 return a;}
vec2 front(vec3 p){vec2 a=vec2(1e9,0); // 앞 그림: 아래팔과 손
 for(float s=-1.;s<2.;s+=2.){vec3 q=p;q.x*=s;vec3 E=vec3(.94,.25,.42),H=vec3(.78,.75,.62);a=U(a,capc(q,E,H,.265,.2),1.2);a=U(a,tor((q-mix(E,H,.98)),.15,.06),1.2);
  vec3 k=q-vec3(.79,.99,.66);k.xy=rot(-.34)*k.xy;a=U(a,hand(k/1.08)*1.08,3.);}
 return a;}
#ifdef FRONT
vec2 map(vec3 p){return front(p);}
#else
vec2 map(vec3 p){return body(p);}
#endif
Mat mat(float m,vec3 p,vec3 n){Mat k;k.e=vec3(0);k.rough=.7;k.spec=.25;k.c=m>1.7&&m<2.?vec3(.02,.128,.31):m>1.4&&m<1.7?vec3(.025,.158,.37):m<2.?vec3(.026,.165,.385):vec3(.60,.185,.075);return k;}
