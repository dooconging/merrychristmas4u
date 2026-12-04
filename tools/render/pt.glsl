#version 300 es
precision highp float;precision highp int;
uniform vec2 R;uniform float T;uniform int S;out vec4 O;
const float PI=3.14159265;
uvec3 sd;float rnd(){sd=sd*1664525u+1013904223u;sd.x+=sd.y*sd.z;sd.y+=sd.z*sd.x;sd.z+=sd.x*sd.y;sd^=sd>>16;sd.x+=sd.y*sd.z;sd.y+=sd.z*sd.x;sd.z+=sd.x*sd.y;return float(sd.x)/4294967295.;}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float smax(float a,float b,float k){return -smin(-a,-b,k);}
float sph(vec3 p,float r){return length(p)-r;}
float ell(vec3 p,vec3 r){float k0=length(p/r),k1=length(p/(r*r));return k1<1e-5?-min(r.x,min(r.y,r.z)):k0*(k0-1.)/k1;}
float box(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
float cap(vec3 p,vec3 a,vec3 b,float r){vec3 pa=p-a,ba=b-a;return length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.))-r;}
float capc(vec3 p,vec3 a,vec3 b,float r1,float r2){vec3 pa=p-a,ba=b-a;float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);return (length(pa-ba*h)-mix(r1,r2,h))*.9;}
float tor(vec3 p,float a,float b){return length(vec2(length(p.xz)-a,p.y))-b;}
float cyl(vec3 p,float r,float h,float e){vec2 d=abs(vec2(length(p.xz),p.y))-vec2(r,h)+e;return min(max(d.x,d.y),0.)+length(max(d,0.))-e;}
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float ns(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float n=dot(i,vec3(1,57,113));
 return mix(mix(mix(h1(n),h1(n+1.),f.x),mix(h1(n+57.),h1(n+58.),f.x),f.y),mix(mix(h1(n+113.),h1(n+114.),f.x),mix(h1(n+170.),h1(n+171.),f.x),f.y),f.z);}
vec2 U(vec2 a,float d,float m){return d<a.x?vec2(d,m):a;}
struct Mat{vec3 c;vec3 e;float rough;float spec;};
//SCENE
vec3 nrm(vec3 p){vec2 e=vec2(.0007,-.0007);return normalize(e.xyy*map(p+e.xyy).x+e.yyx*map(p+e.yyx).x+e.yxy*map(p+e.yxy).x+e.xxx*map(p+e.xxx).x);}
bool hit(vec3 o,vec3 d,float mx,int n,out float t,out float m){t=0.;float w=1e9;for(int i=0;i<n;i++){vec2 h=map(o+d*t);if(h.x<.0006*(1.+t*.1)){m=h.y;return true;}t+=h.x*STEP;if(t>mx)break;}return false;}
vec3 cosd(vec3 n){float a=2.*PI*rnd(),z=2.*rnd()-1.,r=sqrt(max(0.,1.-z*z));return normalize(n+vec3(r*cos(a),r*sin(a),z)*.999);}
void main(){
 sd=uvec3(uint(gl_FragCoord.x),uint(gl_FragCoord.y),uint(S)*7919u+uint(T*977.)*131u+17u);for(int i=0;i<3;i++)rnd();
 vec2 j=vec2(rnd()+rnd()-.5,rnd()+rnd()-.5)*1.;vec3 o,d;camera(gl_FragCoord.xy-.5+j,o,d);
 float t,m;if(!hit(o,d,FAR,220,t,m)){O=vec4(0);return;}
 vec3 thr=vec3(1),L=vec3(0);vec3 p=o+d*t;
 for(int b=0;b<4;b++){
  vec3 n=nrm(p);Mat k=mat(m,p,n);L+=thr*k.e;
  float fr=k.spec*(.04+.96*pow(1.-max(0.,dot(n,-d)),5.));
  bool sp=rnd()<max(fr,k.spec>1.?.5:0.);
  vec3 q=p+n*.004;
  if(!sp){thr*=k.c;
   for(int l=0;l<NL;l++){vec3 lp,lc;light(l,lp,lc);vec3 rl=normalize(vec3(rnd()-.5,rnd()-.5,rnd()-.5));vec3 tl=lp-q;float dl=length(tl);vec3 ld=normalize(tl+rl*dl*LSIZE);float nl=dot(n,ld);
    if(nl>0.){float tt,mm;if(!hit(q,ld,dl,70,tt,mm))L+=thr*lc*nl;}
    // 얇은 피부·눈처럼 부드러운 번짐
    else L+=thr*lc*.03*max(0.,1.+nl);}
   d=cosd(n);
  }else{vec3 rf=reflect(d,n);d=normalize(mix(rf,cosd(n),k.rough*k.rough));if(dot(d,n)<0.)break;if(k.spec>1.)thr*=k.c;
   for(int l=0;l<NL;l++){vec3 lp,lc;light(l,lp,lc);vec3 ld=normalize(lp-q);float s=pow(max(0.,dot(ld,d)),mix(220.,12.,k.rough));L+=thr*lc*s*1.6;}}
  float mm;if(!hit(q,d,FAR,90,t,mm)){L+=thr*sky(d);break;}
  p=q+d*t;m=mm;
 }
 L=min(L,vec3(6));O=vec4(L,1);
}
