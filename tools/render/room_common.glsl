// 방 그림과 같은 시점: 1단위 = 방 그림 100px, 벽 z=0, 바닥 y=0, 눈높이 8.7
#define STEP .8
#define FAR 24.
#define LSIZE .22
uniform vec4 VIEW; // 왼쪽 x, 아래 y, 1px 크기, 소실점 x
void camera(vec2 px,out vec3 o,out vec3 d){vec2 q=VIEW.xy+px*VIEW.z;o=vec3(VIEW.w,8.7,14.);d=normalize(vec3(q,0)-o);}
vec3 sky(vec3 d){return mix(vec3(.20,.10,.05),vec3(.52,.42,.33),d.y*.5+.5)*.62;}
float brickH(vec2 u,out vec2 id){float row=floor(u.y/.19);u.x+=mod(row,2.)*.2;id=vec2(floor(u.x/.4),row);vec2 f=vec2(mod(u.x,.4)-.2,mod(u.y,.19)-.095);vec2 q=abs(f)-vec2(.183,.079)+.03;return length(max(q,0.))+min(max(q.x,q.y),0.)-.03;}
Mat M(vec3 c,float r,float s){Mat k;k.c=c;k.e=vec3(0);k.rough=r;k.spec=s;return k;}
vec3 wood(vec3 p,vec3 c){float g=ns(p*vec3(1.6,14.,14.))*.6+ns(p*vec3(3.,40.,40.))*.4;return c*(.78+.36*g);}
