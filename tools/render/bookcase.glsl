#shelf
vec2 map(vec3 p){
 vec2 a=vec2(1e9,0);
 float W=2.08,H=2.02;
 vec3 q=p-vec3(0,H*.5+.06,.36);
 float bd=box(q,vec3(W,H*.5,.36),.04),d=bd;
 float o=1e9;vec3 c=vec3(abs(p.x)-1.025,p.yz);
 o=box(c-vec3(0,.62,.5),vec3(.94,.42,.44),.03);o=min(o,box(c-vec3(0,1.53,.5),vec3(.94,.4,.44),.03));
 d=smax(d,-o,.02);a=U(a,d,1.);
 a=U(a,box(p-vec3(0,H+.09,.38),vec3(W+.1,.07,.44),.035),1.);a=U(a,box(p-vec3(0,.08,.4),vec3(W+.04,.1,.4),.035),1.);
 a=U(a,box(p-vec3(0,1.05,.04),vec3(W-.1,.95,.03),.0),2.);
 if(bd<.3){
 vec2 b;
 b=books(p-vec3(-1.9,1.13,.62),3.,9,.68);if(b.x<a.x)a=b;
 b=books(p-vec3(.12,1.13,.62),41.,6,.66);if(b.x<a.x)a=b;
 b=books(p-vec3(1.2,1.13,.62),17.,6,.7);if(b.x<a.x)a=b;
 b=books(p-vec3(-1.9,.2,.62),63.,6,.7);if(b.x<a.x)a=b;
 b=books(p-vec3(.95,.2,.62),87.,7,.72);if(b.x<a.x)a=b;
 b=bear(p-vec3(-.52,.2,.4));if(b.x<a.x)a=b;
 // 뉘어 놓은 책, 지구본 대신 스노볼
 for(float i=0.;i<3.;i++){vec3 s=p-vec3(.5+.02*i,.26+.115*i,.4);s.xz=rot(.1*(i-1.))*s.xz;a=U(a,box(s,vec3(.3-.02*i,.05,.2),.02),100.+mod(i*2.+1.,7.));}
 {vec3 s=p-vec3(.5,.55,.42);a=U(a,cyl(s-vec3(0,.04,0),.12,.06,.02),5.);a=U(a,sph(s-vec3(0,.2,0),.135),8.);}
 {vec3 s=p-vec3(-.38,1.13,.42);a=U(a,cyl(s-vec3(0,.12,0),.12,.12,.03),5.);float l=sph(s-vec3(0,.4,0),.2);l-=.07*(ns(p*16.));a=U(a,l*.6,6.);}
 }
 // 위: 초, 책, 꼬마 전나무 — 창문보다 낮게
 vec3 t=p-vec3(0,H+.16,.4);
 for(float i=0.;i<2.;i++){vec3 s=t-vec3(-1.8+i*.28,0,.04-.1*i);float hh=.2+.1*i;a=U(a,cyl(s-vec3(0,hh*.5+.03,0),.075,hh*.5,.02),9.);a=U(a,cyl(s-vec3(0,.02,0),.12,.028,.02),3.);a=U(a,smin(sph(s-vec3(0,hh+.1,0),.032),capc(s,vec3(0,hh+.12,0),vec3(0,hh+.2,0),.028,.004),.04),7.);}
 {vec3 s=t-vec3(1.62,0,0);a=U(a,cyl(s-vec3(0,.07,0),.13,.07,.03),5.);float l=min(ell(s-vec3(0,.22,0),vec3(.21,.12,.2)),ell(s-vec3(0,.36,0),vec3(.14,.12,.14)));l-=.04*ns(p*20.);a=U(a,l*.6,6.);a=U(a,sph(s-vec3(0,.5,0),.05),3.);for(float i=0.;i<4.;i++)a=U(a,sph(s-vec3(-.12+.09*i,.2+.08*mod(i,2.),.17-.03*mod(i,2.)),.035),5.);}
 for(float i=0.;i<2.;i++){vec3 s=t-vec3(.72,.06+.11*i,0);s.xz=rot(.16*(i-.5))*s.xz;a=U(a,box(s,vec3(.32-.03*i,.05,.2),.02),100.+mod(i*3.,7.));}
 {vec3 s=t-vec3(.72,.22,0);a=U(a,cyl(s-vec3(0,.08,0),.1,.09,.03),4.);a=U(a,tor((s-vec3(.12,.08,0)).xzy,.055,.02),4.);}
 return a;}
Mat mat(float m,vec3 p,vec3 n){return shelfMat(m,p,n);}
