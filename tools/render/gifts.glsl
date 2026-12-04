#shelf
vec2 gift(vec3 p,vec3 b,float c,float r){vec2 a=vec2(1e9,0);a=U(a,box(p-vec3(0,b.y,0),b,.035),c);a=U(a,min(box(p-vec3(0,b.y,0),vec3(b.x+.012,b.y+.012,.06),.02),box(p-vec3(0,b.y,0),vec3(.06,b.y+.012,b.z+.012),.02)),r);
 vec3 q=p-vec3(0,b.y*2.+.04,0);q.x=abs(q.x);a=U(a,min(ell(q-vec3(.13,.05,0),vec3(.14,.075,.07)),sph(q,.065)),r);return a;}
vec2 map(vec3 p){vec2 a=vec2(1e9,0);vec2 b; // 트리 밑동을 앞에서 가리는 선물 더미(가운데 x=0)
#define G(X,Z,A,B,C,R) {vec3 q=p-vec3(X,0,Z);float bb=box(q-vec3(0,.6,0),vec3(.7,.75,.7),0.);if(bb>.15)a=U(a,bb,C);else{q.xz=rot(A)*q.xz;b=gift(q,B,C,R);if(b.x<a.x)a=b;}}
 G(-1.35,.35,.28,vec3(.46,.36,.38),105.,5.)
 G(-.5,.2,-.16,vec3(.42,.56,.36),102.,3.)
 G(.46,.28,.2,vec3(.48,.46,.38),100.,9.)
 G(1.35,.3,-.25,vec3(.42,.34,.36),101.,3.)
 G(-.92,1.05,-.1,vec3(.3,.22,.27),103.,5.)
 G(.04,.98,.14,vec3(.36,.28,.3),104.,4.)
 G(.92,1.06,-.2,vec3(.28,.24,.26),106.,9.)
 return a;}
Mat mat(float m,vec3 p,vec3 n){return shelfMat(m,p,n);}
