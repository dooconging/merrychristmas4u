#define STEP .85
#define FAR 14.
#define NL 2
#define LSIZE .18
void light(int i,out vec3 p,out vec3 c){if(i==0){p=vec3(-3.2,5.,6.5);c=vec3(1.12,.94,.72);}else{p=vec3(4.5,3.,-5.);c=vec3(.6,.75,1.15);}}
vec3 sky(vec3 d){return mix(vec3(.36,.32,.36),vec3(.62,.66,.82),d.y*.5+.5)*.5;}
const vec3 C0=vec3(.84,.36,0);
void camera(vec2 px,out vec3 o,out vec3 d){vec2 u=(px-.5*R)/R.y;vec3 t=C0;o=t+vec3(-.15,.55,9.5);vec3 w=normalize(t-o),r=normalize(cross(w,vec3(0,1,0))),v=cross(r,w);d=normalize(w*2.92+r*u.x+v*u.y);}
#define TAU 6.2831853
#define DP vec3(2.1,.0,0)
#define DS 1.12
vec3 bob(vec3 p){return p;}
vec2 santa(vec3 p){ // 앉은 산타: 원점=엉덩이
 float ph=T*TAU;
 vec2 a=vec2(1e9,0);
 float br=.012*sin(ph*2.);
 // 몸
 float body=ell(p-vec3(0,.36+br,0),vec3(.43,.46,.38));
 body=smin(body,ell(p-vec3(0,.08,.04),vec3(.46,.3,.4)),.12);
 a=U(a,body,1.);
 a=U(a,smin(box(p-vec3(.0,.36,.365),vec3(.065,.4,.05),.05),1e3,.1),2.);
 // 벨트
 {vec3 q=p-vec3(0,.16,.02);float bl=max(abs(length(q.xz*vec2(1.,1.12))-.45)-.03,abs(q.y)-.06)-.012;a=U(a,bl,3.);a=U(a,max(box(q-vec3(0,0,.41),vec3(.12,.1,.035),.03),-box(q-vec3(0,0,.44),vec3(.07,.05,.06),.01)),4.);}
 // 머리
 vec3 h=p-vec3(.02,1.02+br,.1);h.xy=rot(.07*sin(ph)+.03)*h.xy;h.xz=rot(-.12)*h.xz;
 float head=ell(h,vec3(.31,.31,.29));
 a=U(a,head,5.);
 a=U(a,sph(h-vec3(0,-.02,.315),.068),6.);
 a=U(a,min(sph(h-vec3(-.29,-.02,0.),.07),sph(h-vec3(.29,-.02,0.),.07)),5.);
 // 눈
 for(float s=-1.;s<2.;s+=2.){vec3 e=h-vec3(s*.112,.075,.27);a=U(a,ell(e,vec3(.036,.06,.025)),7.);a=U(a,sph(e-vec3(-.01,.022,.022),.011),8.);
  vec3 bq=h-vec3(s*.118,.168,.262);bq.xy=rot(s*.22)*bq.xy;a=U(a,ell(bq,vec3(.066,.024,.034)),9.);}
 // 수염
 vec3 bq=h;bq.x=abs(bq.x);
 float bd=ell(h-vec3(0,-.27,.14),vec3(.27,.25,.19));
 bd=smin(bd,ell(bq-vec3(.215,-.1,.1),vec3(.1,.18,.15)),.1);
 bd=smin(bd,ell(bq-vec3(.14,-.32,.17),vec3(.13,.17,.14)),.08);
 bd=smin(bd,ell(h-vec3(0,-.46,.17),vec3(.12,.13,.11)),.1);
 bd+=.010*sin(h.y*26.+h.x*9.+2.*sin(h.x*17.));
 float mouth=ell(h-vec3(0,-.135,.315),vec3(.088,.07,.075));
 bd=smax(bd,-mouth,.03);
 a=U(a,bd*.9,9.);
 a=U(a,ell(h-vec3(0,-.135,.27),vec3(.1,.08,.06)),10.);
 a=U(a,ell(h-vec3(0,-.178,.305),vec3(.05,.03,.035)),11.);
 vec3 mq=bq-vec3(.1,-.072,.315);mq.xy=rot(-.42)*mq.xy;a=U(a,ell(mq,vec3(.115,.05,.055))+.005*sin(mq.x*60.),9.);
 // 모자
 vec3 c=h-vec3(0,.2,-.0);c.xy=rot(.06)*c.xy;c.yz=rot(.16)*c.yz;
 a=U(a,tor(c*vec3(1,.86,1.02),.262,.088)-.006*(ns(c*38.)),2.);
 float sw=.1*sin(ph+.6);
 float hat=capc(c,vec3(0,.02,-.0),vec3(-.06,.3,-.03),.265,.165);
 hat=smin(hat,capc(c,vec3(-.06,.3,-.03),vec3(-.28,.42+sw*.3,-.02),.15,.1),.08);
 hat=smin(hat,capc(c,vec3(-.28,.42+sw*.3,-.02),vec3(-.47,.27+sw,.02),.1,.06),.05);
 a=U(a,hat,1.);
 a=U(a,sph(c-vec3(-.53,.2+sw*1.15,.03),.108)-.007*ns(c*38.),2.);
 // 손 흔드는 팔
 float wv=.44*sin(ph*2.);
 vec3 sh=vec3(-.34,.56,.08),el=vec3(-.64,.66,.2);vec3 ha=el+vec3(sin(-.34+wv)*.4,cos(-.34+wv)*.4,.1);
 float arm=smin(capc(p,sh,el,.17,.14),capc(p,el,ha,.14,.125),.06);a=U(a,arm,1.);
 vec3 dr=normalize(ha-el);vec3 q=p-ha;
 {float tt=dot(q,dr);float cuff=length(vec2(length(q-dr*tt)-.1,tt))-.062;a=U(a,cuff-.005*ns(p*38.),2.);}
 vec3 hc=ha+dr*.16;vec3 m=p-hc;m.xy=rot(wv*.9)*m.xy;
 float mit=ell(m-vec3(0,.02,0),vec3(.115,.145,.075));mit=smin(mit,capc(m,vec3(.06,-.03,.01),vec3(.15,.06,.02),.048,.042),.035);a=U(a,mit,12.);
 // 고삐 잡은 팔
 vec3 s2=vec3(.34,.54,.1),e2=vec3(.56,.28,.3),h3=vec3(.78,.36,.36);
 a=U(a,smin(capc(p,s2,e2,.17,.14),capc(p,e2,h3,.14,.12),.06),1.);
 {vec3 d2=normalize(h3-e2);vec3 q2=p-h3;float tt=dot(q2,d2);a=U(a,length(vec2(length(q2-d2*tt)-.1,tt))-.06,2.);}
 a=U(a,ell(p-vec3(.9,.395,.37),vec3(.13,.105,.11)),12.);
 return a;}
float bez(vec2 p,vec2 A,vec2 B,vec2 C){vec2 a=B-A,b=A-2.*B+C,c=a*2.,d=A-p;float kk=1./dot(b,b),kx=kk*dot(a,b),ky=kk*(2.*dot(a,a)+dot(d,b))/3.,kz=kk*dot(d,a),res;float pp=ky-kx*kx,p3=pp*pp*pp,q=kx*(2.*kx*kx-3.*ky)+kz,h=q*q+4.*p3;
 if(h>=0.){h=sqrt(h);vec2 x=(vec2(h,-h)-q)/2.,uv=sign(x)*pow(abs(x),vec2(1./3.));float t=clamp(uv.x+uv.y-kx,0.,1.);vec2 e=d+(c+b*t)*t;res=dot(e,e);}
 else{float z=sqrt(-pp),v=acos(q/(pp*z*2.))/3.,m=cos(v),n=sin(v)*1.732050808;vec2 t=clamp(vec2(m+m,-n-m)*z-kx,0.,1.);vec2 e=d+(c+b*t.x)*t.x,f=d+(c+b*t.y)*t.y;res=min(dot(e,e),dot(f,f));}return sqrt(res);}
float edge(vec2 p){float d=bez(p,vec2(-1.,.62),vec2(-.82,.5),vec2(-.72,.2));d=min(d,bez(p,vec2(-.72,.2),vec2(-.6,.02),vec2(-.1,.06)));d=min(d,bez(p,vec2(-.1,.06),vec2(.5,.1),vec2(.82,.3)));d=min(d,bez(p,vec2(.82,.3),vec2(1.08,.5),vec2(1.02,.22)));return d;}
float prof(vec2 p){ // 썰매 옆모습
 float d=ell(vec3(p-vec2(-.02,-.2),0),vec3(.86,.34,1.));
 d=smin(d,capc(vec3(p,0),vec3(-.7,-.12,0),vec3(-.94,.5,0),.24,.1),.16);
 d=smin(d,capc(vec3(p,0),vec3(.6,-.12,0),vec3(.95,.2,0),.2,.1),.16);
 return d;}
vec2 sleigh(vec3 p){
 vec2 a=vec2(1e9,0);
 float pr=prof(p.xy),z=abs(p.z)-.5;vec2 w=vec2(pr,z);
 float bd=min(max(w.x+.06,w.y+.06),0.)+length(max(w+.06,0.))-.06;
 bd=smax(bd,-box(p-vec3(-.02,.36,0),vec3(.62,.36,.4),.12),.06);
 a=U(a,bd*.8,20.);
 vec3 q=vec3(p.xy,abs(p.z)-.5);
 float e=edge(p.xy);a=U(a,length(vec2(max(0.,e-.0),q.z))-.05,21.);
 a=U(a,length(q-vec3(-1.02,.65,0))-.09,21.);a=U(a,length(q-vec3(1.02,.2,0))-.075,21.);
 // 옆 장식: 별 대신 둥근 금장
 a=U(a,length(vec2(bez(p.xy,vec2(-.55,-.2),vec2(0,-.45),vec2(.55,-.16)),q.z-.015))-.026,21.);
 a=U(a,ell(q-vec3(0,-.16,.02),vec3(.1,.1,.05)),21.);
 // 날
 vec3 r=vec3(p.xy,abs(p.z)-.36);
 float rn=cap(r,vec3(-1.02,-.78,0),vec3(.85,-.78,0),.05);
 rn=min(rn,length(vec2(bez(p.xy,vec2(.85,-.78),vec2(1.4,-.78),vec2(1.34,-.38)),r.z))-.05);rn=min(rn,length(vec2(bez(p.xy,vec2(1.34,-.38),vec2(1.28,-.18),vec2(1.12,-.32)),r.z))-.05);
 a=U(a,rn,21.);
 a=U(a,min(cap(r,vec3(-.5,-.78,0),vec3(-.42,-.4,0),.042),cap(r,vec3(.5,-.78,0),vec3(.42,-.4,0),.042)),21.);
 // 자루와 선물
 vec3 s=p-vec3(-.62,.42,-.05);
 float sk=ell(s,vec3(.4,.42,.38));sk=smin(sk,ell(s-vec3(.02,.36,0),vec3(.24,.14,.22)),.12);sk+=.012*sin(atan(s.z,s.x)*9.)*smoothstep(-.1,.4,s.y);
 a=U(a,sk*.85,22.);
 a=U(a,tor(s-vec3(.02,.33,0),.22,.035),21.);
 vec3 g=s-vec3(-.12,.56,.04);g.xy=rot(.3)*g.xy;g.xz=rot(.5)*g.xz;a=U(a,box(g,vec3(.15,.15,.15),.025),23.);a=U(a,min(box(g,vec3(.155,.158,.034),.012),box(g,vec3(.034,.158,.155),.012)),24.);a=U(a,min(tor((g-vec3(.06,.2,0)).xzy,.055,.022),tor((g-vec3(-.06,.2,0)).xzy,.055,.022)),24.);
 return a;}
vec2 deer(vec3 p){
 vec2 a=vec2(1e9,0);float ph=T*TAU;
 float g=sin(ph*2.);p.y-=.035*g;p.xy=rot(.03*cos(ph*2.))*p.xy;
 float bd=ell(p,vec3(.5,.33,.3));bd=smin(bd,ell(p-vec3(.3,.06,0),vec3(.28,.3,.27)),.12);bd=smin(bd,ell(p-vec3(-.32,.03,0),vec3(.27,.27,.26)),.12);
 vec3 hp=vec3(.66,.66,.12);
 bd=smin(bd,capc(p,vec3(.36,.16,0),hp+vec3(-.06,-.1,-.06),.2,.15),.12);
 a=U(a,bd,30.);
 vec3 q=p-vec3(-.55,.16,0);a=U(a,ell(q,vec3(.12,.1,.09)),32.);
 // 머리: 보는 사람 쪽으로 살짝
 vec3 h=p-hp;h.xy=rot(-.04*g)*h.xy;h.xz=rot(-.62)*h.xz;
 float hd=ell(h,vec3(.27,.26,.24));hd=smin(hd,ell(h-vec3(.2,-.1,.06),vec3(.2,.155,.17)),.12);
 a=U(a,hd,31.);
 a=U(a,sph(h-vec3(.385,-.02,.085),.105),33.);
 // 눈
 vec3 e=h-vec3(.12,.1,.2);e.xz=rot(-.35)*e.xz;a=U(a,ell(e,vec3(.042,.07,.028)),7.);a=U(a,sph(e-vec3(.012,.026,.024),.015),8.);
 e=h-vec3(.22,.1,-.13);e.xz=rot(.5)*e.xz;a=U(a,ell(e,vec3(.04,.066,.028)),7.);
 // 귀, 뿔
 vec3 k=h-vec3(-.1,.2,.2);k.xy=rot(.5)*k.xy;k.yz=rot(-.7)*k.yz;a=U(a,ell(k-vec3(-.04,.1,0),vec3(.06,.14,.045)),31.);
 k=h-vec3(-.1,.2,-.2);k.xy=rot(.5)*k.xy;k.yz=rot(.7)*k.yz;a=U(a,ell(k-vec3(-.04,.1,0),vec3(.06,.14,.045)),31.);
 for(float s=-1.;s<2.;s+=2.){vec3 b=vec3(0,.22,s*.1),c=b+vec3(-.08,.22,s*.12),d=c+vec3(.04,.24,s*.08);
  float an=smin(cap(h,b,c,.042),cap(h,c,d,.038),.03);an=smin(an,cap(h,c,c+vec3(.16,.1,s*.02),.034),.03);an=smin(an,cap(h,mix(c,d,.55),mix(c,d,.55)+vec3(-.14,.1,s*.05),.032),.03);a=U(a,an,34.);}
 // 목도리(방울 목줄)
 vec3 n=p-vec3(.46,.32,.03);n.xy=rot(-.75)*n.xy;a=U(a,tor(n,.185,.062),35.);
 for(float i=0.;i<5.;i++){float w=.2+i*.55;a=U(a,sph(n-vec3(cos(w)*.22,-.03,sin(w)*.22),.046),21.);}
 // 몸통 띠
 vec3 b=p-vec3(-.02,0,0);b.xy=rot(1.5708)*b.xy;a=U(a,tor(b*vec3(1,1,1.07),.325,.036),35.);
 a=U(a,ell(p-vec3(-.02,.3,0),vec3(.25,.07,.24)),35.);a=U(a,ell(p-vec3(-.02,.285,0),vec3(.28,.06,.26)),21.);
 // 다리: 달리는 동작
 for(int i=0;i<4;i++){float fr=i<2?1.:-1.,sd2=(i==0||i==2)?1.:-1.;float f=ph*2.+(i<2?0.:2.6)+(sd2>0.?0.:.75);
  float up=.75*sin(f)*1.+(fr>0.?.35:-.35),kn=fr>0.?-(.75+.6*cos(f)):-(.35-.45*cos(f))*1.;
  vec3 A=vec3(fr*.31,-.14,sd2*.16);vec3 B=A+.31*vec3(sin(up),-cos(up),0);vec3 C=B+.32*vec3(sin(up+kn),-cos(up+kn),0);
  float lg=smin(capc(p,A,B,.12,.085),capc(p,B,C,.085,.066),.05);a=U(a,lg,30.);
  vec3 dir=normalize(C-B);a=U(a,capc(p,C,C+dir*.07,.076,.086),36.);}
 return a;}
vec2 map(vec3 p){
 vec2 a=vec2(1e9,0);
 p.y-=.03*sin(T*TAU);
 {vec3 q=p;q.xy=rot(.035*sin(T*TAU+.8))*q.xy;
 float b=box(q-vec3(.02,.35,0),vec3(1.5,1.35,.75),0.);
 if(b>.4)a=U(a,b,0.);else{a=sleigh(q);vec2 s=santa(q-vec3(.14,.12,.02));if(s.x<a.x)a=s;}}
 {vec3 q=(p-DP)/DS;float b=box(q-vec3(.15,.2,0),vec3(1.,1.3,.65),0.);if(b>.4)a=U(a,b,0.);else{vec2 s=deer(q);s.x*=DS;if(s.x<a.x)a=s;}
 // 고삐
 vec3 A=vec3(1.08,.52,.4),B=DP+DS*vec3(.22,.34,.28),M=vec3(1.6,.2,.48);float d=1e9;vec3 pv=A;for(float i=1.;i<7.;i++){float t=i/6.;vec3 c=mix(mix(A,M,t),mix(M,B,t),t);d=min(d,cap(p,pv,c,.02));pv=c;}a=U(a,d,37.);
 a=U(a,cap(p,vec3(.95,-.25,.42),DP+DS*vec3(-.02,-.06,.36),.026),21.);}
 return a;}
Mat mat(float m,vec3 p,vec3 n){Mat k;k.e=vec3(0);k.rough=.45;k.spec=.7;k.c=vec3(.5);int i=int(m+.5);
 if(i==1){k.c=vec3(.72,.03,.035);k.spec=.5;k.rough=.6;}
 else if(i==2){k.c=vec3(.9,.88,.86);k.spec=.1;k.rough=.9;}
 else if(i==3){k.c=vec3(.03,.025,.025);}
 else if(i==4||i==21){k.c=vec3(.86,.5,.11);k.spec=1.;k.rough=.3;}
 else if(i==5){k.c=vec3(.87,.5,.33);vec3 s=p;s.y-=.03*sin(T*TAU);float c=1.;k.spec=.4;
   vec3 h=p-vec3(.16,1.14,.12);h.y-=.03*sin(T*TAU);float ch=min(length(h.xy-vec2(-.19,-.02)),length(h.xy-vec2(.2,-.02)));k.c=mix(vec3(.9,.22,.18),k.c,smoothstep(.03,.12,ch));}
 else if(i==6){k.c=vec3(.88,.3,.24);k.spec=.6;}
 else if(i==7){k.c=vec3(.008);k.spec=1.;k.rough=.12;}
 else if(i==8){k.c=vec3(1);k.e=vec3(.7);}
 else if(i==9){k.c=vec3(.9,.89,.88);k.spec=.15;k.rough=.8;}
 else if(i==10){k.c=vec3(.28,.03,.04);}
 else if(i==11){k.c=vec3(.85,.25,.25);}
 else if(i==12){k.c=vec3(.05,.3,.1);k.spec=.3;k.rough=.7;}
 else if(i==20){k.c=vec3(.62,.028,.045);k.spec=1.;k.rough=.22;}
 else if(i==22){k.c=vec3(.42,.2,.08);k.spec=.1;}
 else if(i==23){k.c=vec3(.08,.32,.62);}
 else if(i==24){k.c=vec3(.95,.75,.25);}
 else if(i==30){k.c=vec3(.36,.135,.045);vec3 q=(p-DP)/DS;k.c=mix(k.c,vec3(.72,.46,.24),smoothstep(.1,.3,q.x)*smoothstep(.1,-.1,q.y)*smoothstep(-.2,-.08,q.y)*.0);k.spec=.35;k.rough=.6;}
 else if(i==31){k.c=vec3(.38,.145,.05);vec3 h=p;h.y-=.03*sin(T*TAU);h=(h-DP)/DS;h.y-=.035*sin(T*TAU*2.);h.xy=rot(.03*cos(T*TAU*2.))*h.xy;h-=vec3(.66,.66,.12);h.xy=rot(-.04*sin(T*TAU*2.))*h.xy;h.xz=rot(-.62)*h.xz;k.c=mix(k.c,vec3(.82,.6,.38),smoothstep(.13,.23,h.x-h.y*.55));k.spec=.35;k.rough=.6;
   // 웃는 입
   vec2 s=vec2(h.z-.1,h.y+.17+.0);float ar=abs(length(h.zy-vec2(.06,-.07))-.125);if(h.x>.2&&h.y<-.12)k.c=mix(vec3(.2,.06,.04),k.c,smoothstep(.006,.016,ar));}
 else if(i==32){k.c=vec3(.85,.66,.45);}
 else if(i==33){k.c=vec3(.85,.02,.02);k.e=vec3(.6,.03,.02);k.spec=1.;k.rough=.15;}
 else if(i==34){k.c=vec3(.4,.21,.09);}
 else if(i==35){k.c=vec3(.6,.03,.05);}
 else if(i==36){k.c=vec3(.1,.05,.03);}
 else if(i==37){k.c=vec3(.3,.13,.05);}
 return k;}
