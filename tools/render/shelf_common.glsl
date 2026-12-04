#define NL 2
void light(int i,out vec3 p,out vec3 c){if(i==0){p=vec3(-3.5,9.5,8.);c=vec3(.62,.47,.31);}else{p=vec3(6.,4.,5.);c=vec3(.5,.26,.1);}}
#include
// 책 한 줄: 왼쪽부터 폭·키가 다른 책. p는 선반 바닥 왼쪽 앞 기준
float bookX;
vec2 books(vec3 p,float seed,int n,float h){
 vec2 a=vec2(1e9,0);float x=0.;
 for(int i=0;i<n;i++){float r=h1(seed+float(i)*3.7),r2=h1(seed+float(i)*9.1+2.);float w=.10+.07*r,hh=h*(.72+.28*r2);
  vec3 q=p-vec3(x+w*.5,hh*.5,-.2-.04*r2);float b=box(q,vec3(w*.5-.004,hh*.5,.2),.022);
  a=U(a,b,100.+floor(mod(seed+float(i)*1.0+floor(r*7.),7.)));
  a=U(a,box(q-vec3(0,hh*.28*(r>.5?1.:-.9),0),vec3(w*.5+.0025,.016,.204),.004),107.);
  x+=w+.006;}
 bookX=x;return a;}
vec3 bookCol(float i){i=floor(i+.5);return i<.5?vec3(.5,.03,.04):i<1.5?vec3(.04,.2,.42):i<2.5?vec3(.05,.27,.12):i<3.5?vec3(.72,.4,.08):i<4.5?vec3(.04,.33,.38):i<5.5?vec3(.68,.6,.46):vec3(.38,.1,.22);}
vec2 bear(vec3 p){vec2 a=vec2(1e9,0);float b=ell(p-vec3(0,.24,0),vec3(.21,.23,.17));b=smin(b,sph(p-vec3(0,.56,.02),.19),.05);vec3 m=vec3(abs(p.x),p.yz);
 b=smin(b,sph(m-vec3(.15,.72,0),.075),.03);b=smin(b,capc(m,vec3(.17,.34,.04),vec3(.25,.16,.14),.08,.075),.03);b=smin(b,capc(m,vec3(.12,.1,.06),vec3(.2,.07,.27),.1,.1),.03);
 a=U(a,b,60.);a=U(a,ell(p-vec3(0,.52,.18),vec3(.085,.068,.06)),61.);a=U(a,ell(p-vec3(0,.55,.235),vec3(.032,.024,.02)),62.);a=U(a,sph(m-vec3(.075,.61,.18),.024),62.);a=U(a,tor(p-vec3(0,.4,.01),.135,.04),63.);a=U(a,sph(m-vec3(.12,.06,.36),.06)+.0,61.);return a;}
Mat shelfMat(float m,vec3 p,vec3 n){
 if(m>106.5)return M(vec3(.8,.55,.18),.35,.8);
 if(m>99.5)return M(bookCol(m-100.),.6,.35);
 if(m<1.5)return M(wood(p.yxz,vec3(.36,.155,.055)),.45,.5);
 if(m<2.5)return M(vec3(.16,.065,.03),.8,.1);
 if(m<3.5)return M(vec3(.8,.46,.12),.3,1.);
 if(m<4.5)return M(vec3(.8,.76,.7),.9,.1);
 if(m<5.5)return M(vec3(.62,.03,.04),.4,.6);
 if(m<6.5)return M(mix(vec3(.02,.13,.03),vec3(.06,.27,.06),ns(p*20.)),.8,.15);
 if(m<7.5){Mat k=M(vec3(1),.5,0.);k.e=vec3(2.6,1.35,.4);return k;}
 if(m<8.5)return M(vec3(.04,.3,.42),.25,.9);
 if(m<9.5)return M(vec3(.8,.72,.58),.6,.4);
 if(m<60.5)return M(vec3(.52,.27,.1)*(.85+.3*ns(p*30.)),.95,.1);
 if(m<61.5)return M(vec3(.78,.56,.34),.95,.1);
 if(m<62.5)return M(vec3(.01),.2,1.);
 return M(vec3(.62,.03,.04),.6,.3);}
