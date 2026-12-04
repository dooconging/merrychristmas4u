#shelf
vec2 map(vec3 p){p.y-=4.75; // 휴대폰 화면용 벽 책장(두 칸)
 vec2 a=vec2(1e9,0);float W=1.62;
 vec3 q=p-vec3(0,1.1,.28);float bd=box(q,vec3(W,1.1,.3),.05),d=bd;
 float o=box(p-vec3(0,.58,.42),vec3(W-.1,.44,.46),.03);o=min(o,box(p-vec3(0,1.62,.42),vec3(W-.1,.44,.46),.03));
 d=smax(d,-o,.02);a=U(a,d,1.);a=U(a,box(p-vec3(0,2.22,.3),vec3(W+.1,.06,.36),.03),1.);a=U(a,box(p-vec3(0,0.,.3),vec3(W+.06,.06,.34),.03),1.);a=U(a,box(p-vec3(0,1.1,.03),vec3(W-.06,1.05,.02),.0),2.);
 if(bd<.3){vec2 b;
 b=books(p-vec3(-1.48,1.19,.52),3.,8,.72);if(b.x<a.x)a=b;
 b=books(p-vec3(.55,1.19,.52),17.,6,.74);if(b.x<a.x)a=b;
 b=books(p-vec3(-1.48,.15,.52),63.,5,.74);if(b.x<a.x)a=b;
 b=books(p-vec3(.2,.15,.52),87.,9,.72);if(b.x<a.x)a=b;
 b=bear(p-vec3(-.28,.15,.32));if(b.x<a.x)a=b;
 {vec3 s=p-vec3(.15,1.19,.34);a=U(a,cyl(s-vec3(0,.06,0),.15,.07,.02),5.);a=U(a,sph(s-vec3(0,.27,0),.18),8.);}
 }
 // 위 가장자리 가랜드
 {float yy=2.2-.1*abs(sin(p.x*1.94));float gd=length(vec2(p.y-yy,p.z-.66))-.07;if(gd<.3)gd-=.06*(ns(p*15.)+.5*ns(p*34.))-.02;gd=max(gd,abs(p.x)-1.64);a=U(a,gd*.5,6.);for(float i=0.;i<7.;i++){float x=-1.5+i*.5;a=U(a,sph(p-vec3(x,2.2-.1*abs(sin(x*1.94)),.75),.06),mod(i,2.)<.5?5.:3.);}}
 return a;}
Mat mat(float m,vec3 p,vec3 n){return shelfMat(m,p,n);}
