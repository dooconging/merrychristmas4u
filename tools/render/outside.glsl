#define STEP .8
#define FAR 30.
#define NL 2
#define LSIZE .12
void light(int i,out vec3 p,out vec3 c){if(i==0){p=vec3(5.,7.,5.);c=vec3(.62,.74,1.);}else{p=vec3(-2.,-1.5,9.);c=vec3(.5,.3,.14);}}
vec3 sky(vec3 d){return mix(vec3(.2,.28,.5),vec3(.16,.22,.48),d.y*.5+.5)*.8;}
void camera(vec2 px,out vec3 o,out vec3 d){vec2 u=(px-.5*R)/R.x*4.3;u.y+=.42;o=vec3(u.x*.82,u.y*.82+.5,10.);d=normalize(vec3(u.x,u.y+.0,0.)-o+vec3(0,0,0));}
vec2 tree(vec3 p,float s){p/=s;vec2 a=vec2(1e9,0);float d=1e9,g=1e9;for(float i=0.;i<3.;i++){float y=.32+i*.36,r=.46-.12*i;vec3 q=p-vec3(0,y,0);float c=ell(q,vec3(r,.3-.03*i,r));c=smin(c,capc(q,vec3(0,0,0),vec3(0,.42,0),r*.72,.03),.12);c=smax(c,-(q.y+.1),.08);d=min(d,c+.0);vec3 k=q+vec3(0,.085,0);g=min(g,smax(ell(k,vec3(r*.97,.2,r*.97)),-(q.y+.2),.06));}
 a=U(a,d*s*.9,2.);a=U(a,g*s*.9,3.);a=U(a,cyl(p,.09,.2,.02)*s,4.);return a;}
vec2 map(vec3 p){vec2 a=vec2(1e9,0);
 float h=ell(p-vec3(-2.3,-2.95,-1.2),vec3(3.6,2.05,2.6));h=smin(h,ell(p-vec3(2.6,-2.85,-.6),vec3(3.2,2.,2.6)),.4);
 h=min(h,ell(p-vec3(.2,-3.5,-5.),vec3(6.5,2.95,3.)));a=U(a,h,1.);
 vec2 t=tree(p-vec3(-1.5,-1.02,.35),.62);if(t.x<a.x)a=t;t=tree(p-vec3(1.62,-1.0,.5),.68);if(t.x<a.x)a=t;t=tree(p-vec3(1.02,-.92,-.3),.4);if(t.x<a.x)a=t;t=tree(p-vec3(-.75,-.92,-1.2),.36);if(t.x<a.x)a=t;t=tree(p-vec3(-1.95,-.98,-.6),.45);if(t.x<a.x)a=t;t=tree(p-vec3(.25,-.72,-3.6),.36);if(t.x<a.x)a=t;t=tree(p-vec3(.62,-.72,-3.9),.28);if(t.x<a.x)a=t;
 // 멀리 있는 작은 집
 vec3 q=p-vec3(-.2,-.55,-3.);a=U(a,box(q,vec3(.2,.14,.14),.02),5.);vec3 r=q-vec3(0,.16,0);float rf=smax(abs(r.y*1.)+abs(r.x)*.72-.2,abs(r.z)-.2,.03);rf=smax(rf,-r.y,.02);a=U(a,rf*.7,2.);a=U(a,box(q-vec3(.0,0.,.14),vec3(.05,.06,.015),.01),6.);
 return a;}
Mat mat(float m,vec3 p,vec3 n){Mat k;k.e=vec3(0);k.rough=.9;k.spec=.1;
 if(m<1.5)k.c=vec3(.78,.83,.92);else if(m<2.5)k.c=vec3(.8,.85,.93);else if(m<3.5)k.c=vec3(.03,.14,.15);else if(m<4.5)k.c=vec3(.12,.06,.03);else if(m<5.5)k.c=vec3(.28,.14,.08);else{k.c=vec3(1);k.e=vec3(1.8,1.,.3);}
 return k;}
