// Three.js 카드. 1단위 = 원본 내지 세로의 절반. 책등(접히는 축)은 로컬 x=0의 y축입니다.
import {
  AmbientLight,BoxGeometry,BufferAttribute,BufferGeometry,CanvasTexture,Color,DirectionalLight,DoubleSide,
  ExtrudeGeometry,Group,InstancedMesh,Mesh,MeshBasicMaterial,MeshPhysicalMaterial,MeshStandardMaterial,NeutralToneMapping,Object3D,
  PCFSoftShadowMap,PerspectiveCamera,Plane,PlaneGeometry,PMREMGenerator,Raycaster,RepeatWrapping,Scene,Shape,
  SRGBColorSpace,TextureLoader,Vector2,Vector3,WebGLRenderer,
} from 'three';
import {bindScratchPointer} from './scratch.js';
import {ddayLines,msToNextDay} from './dday.js';

const PX=2/940,W=740*PX,H=2;           // 네 면 모두 같은 물리 크기
const CORE=.038,GAP=.013,PAPER=.005,PLATE=.006; // 판 두께, 안쪽 틈, 종이·금속판 두께
const NOTCH=66*PX;
const FOIL={x:85,y:268,w:570,h:370};     // 내지 오른쪽(740×940) 안의 금박 위치
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const lerp=(a,b,t)=>a+(b-a)*t;
const easeLift=t=>{const u=1-t;return 1-u*u*u*(1+.9*t);}; // 부드러운 스프링처럼 감속(튕김 없음)
const easeMove=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
const easeHinge=t=>{const s=t*t*(3-2*t);return s*s*(3-2*s)*.35+s*.65;}; // 천천히 들리고 묵직하게 내려앉음
const damp=(a,b,k,dt)=>lerp(a,b,1-Math.exp(-k*dt));

function panelShape(l=0,r=0,t=0,notch=NOTCH){ // 책등 쪽은 직선, 바깥 모서리 두 곳은 원본처럼 오목
  const x0=l,x1=W-r,y0=-1+t,y1=1-t,s=new Shape();
  s.moveTo(x0,y0);s.lineTo(x1-notch,y0);s.absarc(x1,y0,notch,Math.PI,Math.PI/2,true);
  s.lineTo(x1,y1-notch);s.absarc(x1,y1,notch,-Math.PI/2,-Math.PI,true);s.lineTo(x0,y1);s.closePath();return s;
}
function plate(shape,depth,mirrorU,bevel=.0018){ // UV는 물리 좌표에서 계산 → 이미지가 늘어나지 않음
  const g=new ExtrudeGeometry(shape,{depth:depth-bevel,bevelEnabled:true,bevelSize:bevel,bevelThickness:bevel,bevelOffset:-bevel,bevelSegments:2,curveSegments:14});
  g.translate(0,0,0);
  const p=g.attributes.position,uv=g.attributes.uv;
  for(let i=0;i<p.count;i++){const u=p.getX(i)/W;uv.setXY(i,mirrorU?1-u:u,(p.getY(i)+1)/2);}
  return g;
}
function pageCanvas(draw){
  const c=document.createElement('canvas');c.width=1036;c.height=1316;const x=c.getContext('2d');x.scale(1.4,1.4);
  x.textAlign='center';x.textBaseline='alphabetic';draw(x);const t=new CanvasTexture(c);t.colorSpace=SRGBColorSpace;t.anisotropy=8;return t;
}
const font=(w,s)=>`${w} ${s}px Pretendard,'Apple SD Gothic Neo',sans-serif`;
function track(x,text,cx,y,ls){x.letterSpacing=`${ls}px`;x.fillText(text,cx+ls/2,y);x.letterSpacing='0px';}
const leftText=([a,b,c])=>pageCanvas(x=>{
  x.fillStyle='#74432b';x.font=font(650,54);x.fillText(a,384,384);
  x.fillStyle='#a8202b';x.font=font(850,b==='메리'?84:124);x.fillText(b,384,510);
  x.fillStyle='#74432b';x.font=font(650,54);x.fillText(c,384,598);
});
const rightText=()=>pageCanvas(x=>{
  x.fillStyle='#74432b';x.font=font(600,62);track(x,'이번 크리스마스,',370,428,-1.5);
  x.fillStyle='#962d34';x.font=font(800,74);track(x,'나랑 같이 보낼래?',370,524,-2.5);
});
// 표지 글자: 그림에 합치지 않은 독립 층. 색과 높낮이를 함께 써서 금속판에 새긴 것처럼 보입니다.
const coverText=()=>pageCanvas(x=>{
  x.fillStyle='#7d0f17';x.font=font(800,66);track(x,'2026',370,196,16);
  x.font=font(800,50);track(x,'MERRY CHRISTMAS',370,774,5);
});

function studio(renderer){ // 반사광용 환경: 따뜻한 방 + 부드러운 조명판
  const s=new Scene(),box=(w,h,x,y,z,hex,k)=>{const m=new Mesh(new PlaneGeometry(w,h),new MeshBasicMaterial({color:new Color(hex).multiplyScalar(k),side:DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);s.add(m);};
  s.add(new Mesh(new BoxGeometry(20,20,20),new MeshBasicMaterial({color:new Color('#6b5138').multiplyScalar(1.15),side:DoubleSide})));
  box(7,4,-5,7,5,'#fff1d8',7);box(3,8,8,1,4,'#ffd7a0',3.2);box(9,3,0,-7,6,'#b3683a',1.1);box(9,7,1.5,2,9.5,'#fff0d6',2.1);box(3,8,-9,0,1,'#ffe9c9',4);box(3,8,9,0,-1,'#ffe0b0',2.4);box(8,2.5,0,9,2,'#fff0d4',3);
  for(const[x,y,z]of[[4,6,7],[6,4,6],[-3,8,3],[2,9,1]])box(.5,.5,x,y,z,'#ffe7b0',16);
  const p=new PMREMGenerator(renderer),t=p.fromScene(s,.035).texture;p.dispose();return t;
}

export async function createCard3D({canvas,scratch,getHeld,getZone,reduced=false,onLost}){
  const low=(navigator.deviceMemory||8)<=3||(navigator.hardwareConcurrency||8)<=3;
  const renderer=new WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});
  renderer.outputColorSpace=SRGBColorSpace;renderer.toneMapping=NeutralToneMapping;renderer.toneMappingExposure=1.06;
  renderer.shadowMap.enabled=!low;renderer.shadowMap.type=PCFSoftShadowMap;renderer.setClearColor(0,0);
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();onLost?.();});
  const scene=new Scene(),camera=new PerspectiveCamera(26,1,2,30);camera.position.set(0,0,10);
  scene.environment=studio(renderer);scene.environmentIntensity=.74;
  scene.add(new AmbientLight('#fffaf2',.42));
  const key=new DirectionalLight('#fff8ee',1.95);key.position.set(2.2,3.2,6);key.castShadow=true;key.shadow.mapSize.set(1024,1024);
  Object.assign(key.shadow.camera,{left:-3,right:3,top:3,bottom:-3,near:1,far:14});key.shadow.bias=-.0006;key.shadow.normalBias=.012;key.shadow.radius=6;key.shadow.intensity=.55;scene.add(key);

  const loader=new TextureLoader(),aniso=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  const tex=async(name,color=true)=>{const t=await loader.loadAsync(`./assets/card/${name}.webp`);if(color)t.colorSpace=SRGBColorSpace;t.anisotropy=aniso;return t;};
  await Promise.all(['500','650','700','800'].map(w=>document.fonts?.load(`${w} 40px Pretendard`,'크리스마스 Merry').catch(()=>{})));
  const [front,frontM,back,backM,left,leftM,right,rightM,bowL,bowR,emblem,velvet]=await Promise.all([
    tex('cover-front'),tex('cover-front-maps',false),tex('cover-back'),tex('cover-back-maps',false),tex('inside-left'),tex('inside-left-maps',false),
    tex('inside-right'),tex('inside-right-maps',false),tex('bow-left'),tex('bow-right'),tex('emblem'),tex('velvet-bump',false)]);
  velvet.wrapS=velvet.wrapT=RepeatWrapping;velvet.repeat.set(2.2,2.2);

  // ---- 소재: 레드 벨벳 / 골드 메탈 / 크림 종이
  const velvetMat=new MeshPhysicalMaterial({color:'#74101a',roughness:.98,metalness:0,sheen:1,sheenColor:new Color('#d24a50'),sheenRoughness:.5,bumpMap:velvet,bumpScale:.8,envMapIntensity:.7});
  const face=(map,m,extra)=>new MeshStandardMaterial({map,roughnessMap:m,metalnessMap:m,bumpMap:m,roughness:1,metalness:1,...extra});
  const goldMat=face(front,frontM,{bumpScale:5,envMapIntensity:1.75});
  const goldEdge=new MeshStandardMaterial({color:'#e2b45c',metalness:1,roughness:.34,envMapIntensity:1.3});
  const paperL=face(left,leftM,{bumpScale:1.2,envMapIntensity:.6}),paperR=face(right,rightM,{bumpScale:1.2,envMapIntensity:.6});
  const paperEdge=new MeshStandardMaterial({color:'#f4e4c6',roughness:.95});
  const backMat=new MeshPhysicalMaterial({map:back,roughnessMap:backM,metalnessMap:backM,bumpMap:backM,bumpScale:2.4,roughness:1,metalness:1,sheen:.7,sheenColor:new Color('#c94a50'),sheenRoughness:.5});
  const layer=(map,extra)=>new MeshStandardMaterial({map,transparent:true,roughness:.85,metalness:0,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,...extra});

  // ---- 구조
  const root=new Group(),card=new Group(),frontPanel=new Group(),backPanel=new Group();scene.add(root);root.add(card);card.add(backPanel,frontPanel);
  const add=(parent,geo,mat,z,flip,name)=>{const m=new Mesh(geo,mat);m.position.z=z;if(flip)m.scale.z=-1;m.castShadow=m.receiveShadow=true;m.name=name;parent.add(m);return m;};
  const core=()=>new ExtrudeGeometry(panelShape(),{depth:CORE-.008,bevelEnabled:true,bevelSize:.004,bevelThickness:.004,bevelOffset:-.004,bevelSegments:3,curveSegments:16}).translate(0,0,.004);
  const OUT=GAP+CORE;                     // 바깥 표면까지의 거리
  add(frontPanel,core(),velvetMat,GAP,false,'front-core');
  add(backPanel,core(),velvetMat,-OUT,false,'back-core');
  // 1) 외지 앞면
  add(frontPanel,plate(panelShape(.012,.016,.016,NOTCH),PLATE,false),[goldMat,goldEdge],OUT,false,'outer-front');
  // 2) 내지 왼쪽: 열리는 판의 안쪽. 뒤집어 보므로 U를 반전해 글자가 거울상이 되지 않음
  add(frontPanel,plate(panelShape(0,36*PX,23.5*PX,72*PX),PAPER,true),[paperL,paperEdge],GAP,true,'inner-left');
  // 3) 내지 오른쪽
  add(backPanel,plate(panelShape(0,36*PX,23.5*PX,72*PX),PAPER,false),[paperR,paperEdge],-GAP,false,'inner-right');
  // 4) 외지 뒷면
  add(backPanel,plate(panelShape(.012,.016,.016,NOTCH),.003,true),[backMat,velvetMat],-OUT,true,'outer-back');

  // 표지 장식은 금속판 위에 살짝 떠 있는 별도 층
  const E={x:.2609,y:.3422,w:.4923,h:.4012};
  const emb=new Mesh(new PlaneGeometry(E.w*W,E.h*H),layer(emblem,{roughness:.8,alphaTest:.02}));
  emb.position.set((E.x+E.w/2)*W,1-(E.y+E.h/2)*H,OUT+PLATE+.008);emb.castShadow=true;frontPanel.add(emb);
  const cover=new Mesh(new PlaneGeometry(W,H),layer(coverText(),{roughness:.8,metalness:0,envMapIntensity:.25,alphaTest:.02}));
  cover.position.set(W/2,0,OUT+PLATE+.0016);cover.receiveShadow=true;cover.renderOrder=1;cover.name='cover-text';frontPanel.add(cover);
  // 리본과 방울: 책등에서 좌우로 갈라지는 두 조각
  const BW=252/1.4*PX,BH=308/1.4*PX,by=1-(308/2-28)/1.4*PX;
  const bow=(map,panel,z,flip)=>{const g=new PlaneGeometry(BW,BH);if(flip){const u=g.attributes.uv;for(let i=0;i<u.count;i++)u.setX(i,1-u.getX(i));}
    const m=new Mesh(g,layer(map,{roughness:.7}));m.position.set(BW/2,by,z);if(flip)m.scale.z=-1;m.castShadow=true;m.renderOrder=3;panel.add(m);return m;};
  bow(bowL,frontPanel,GAP-PAPER-.004,true);bow(bowR,backPanel,-GAP+PAPER+.004,false);
  // 글자 층
  const text=(map,panel,z,flip)=>{const g=new PlaneGeometry(W,H);if(flip){const u=g.attributes.uv;for(let i=0;i<u.count;i++)u.setX(i,1-u.getX(i));}
    const m=new Mesh(g,layer(map,{roughness:.95}));m.position.set(W/2,0,z);if(flip)m.scale.z=-1;m.renderOrder=1;panel.add(m);return m;};
  const leftCopy=text(leftText(ddayLines()),frontPanel,GAP-PAPER-.0012,true),leftMat=leftCopy.material;let ddayKey=ddayLines().join('|');
  const refreshDday=()=>{const l=ddayLines();if(l.join('|')===ddayKey)return;ddayKey=l.join('|');leftMat.map.dispose();leftMat.map=leftText(l);};
  (function midnight(){setTimeout(()=>{refreshDday();midnight();},msToNextDay()+500);})(); // 켜 둔 채 자정(한국)을 넘기면 다시 씀
  const message=text(rightText(),backPanel,-GAP+PAPER+.0012,false);message.name='message';
  // 금박
  const foilTex=new CanvasTexture(scratch.canvas);foilTex.colorSpace=SRGBColorSpace;foilTex.anisotropy=aniso;
  const foilMat=layer(foilTex,{metalness:.5,roughness:.4,bumpMap:velvet,bumpScale:.45,envMapIntensity:1.6,polygonOffsetFactor:-4,polygonOffsetUnits:-4});
  const foil=new Mesh(new PlaneGeometry(FOIL.w*PX,FOIL.h*PX),foilMat);
  foil.position.set((FOIL.x+FOIL.w/2)*PX,1-(FOIL.y+FOIL.h/2)*PX,-GAP+PAPER+.0026);foil.renderOrder=2;foil.name='foil';backPanel.add(foil);
  let foilTarget=1;
  scratch.on(type=>{if(type==='stroke'||type==='paint')foilTex.needsUpdate=true;if(type==='paint'&&!scratch.revealed){foilTarget=1;foilMat.opacity=1;foil.visible=true;}if(type==='reveal')foilTarget=0;});

  // 금박 가루: 긁는 동안에만 조금, 1초 안에 사라짐
  const MAX=reduced?0:low?28:64,flakes=new InstancedMesh(new PlaneGeometry(.034,.022),new MeshStandardMaterial({color:'#e2a93c',emissive:'#b97a12',emissiveIntensity:.75,metalness:.55,roughness:.3,side:DoubleSide,envMapIntensity:1.8}),Math.max(MAX,1));
  flakes.frustumCulled=false;flakes.renderOrder=6;scene.add(flakes);const bits=Array.from({length:MAX},()=>({life:0})),dummy=new Object3D();let nextBit=0,seed=0;
  function spray(x,y,z,n){for(let i=0;i<n&&MAX;i++){const b=bits[nextBit++%MAX];b.life=b.max=.55+Math.random()*.45;b.p=[x+(Math.random()-.5)*.05,y+(Math.random()-.5)*.05,z+.03];b.v=[(Math.random()-.5)*.75,.12+Math.random()*.5,.15+Math.random()*.35];b.r=[Math.random()*6,Math.random()*6,0];b.w=[(Math.random()-.5)*16,(Math.random()-.5)*16];b.s=.5+Math.random()*.9;}}
  function moveFlakes(dt){if(!MAX)return;for(let i=0;i<MAX;i++){const b=bits[i];if(b.life>0){b.life-=dt;b.v[1]-=1.9*dt;for(let k=0;k<3;k++){b.p[k]+=b.v[k]*dt;b.v[k]*=1-1.2*dt;}b.r[0]+=b.w[0]*dt;b.r[1]+=b.w[1]*dt;dummy.position.set(...b.p);dummy.rotation.set(...b.r);dummy.scale.setScalar(Math.max(0,Math.min(1,b.life/b.max*2))*b.s);}else dummy.scale.setScalar(0);dummy.updateMatrix();flakes.setMatrixAt(i,dummy.matrix);}flakes.instanceMatrix.needsUpdate=true;}

  // 책등: 두 판의 바깥 모서리를 잇는 천. 열릴수록 호가 짧아집니다.
  const SEG=18,spineGeo=new BufferGeometry(),sp=new Float32Array((SEG+1)*4*3),ix=[];
  for(let i=0;i<SEG;i++){const a=i*4,b=a+4;ix.push(a,b,a+1,b,b+1,a+1, a+3,b+2,a+2,a+3,b+3,b+2, a+1,b+1,a+2,b+1,b+2,a+2, a,a+3,b,b,a+3,b+3);}
  spineGeo.setAttribute('position',new BufferAttribute(sp,3));spineGeo.setIndex(ix);
  const spine=new Mesh(spineGeo,new MeshPhysicalMaterial({color:'#74101a',roughness:.98,sheen:1,sheenColor:new Color('#d24a50'),sheenRoughness:.5,side:DoubleSide}));spine.castShadow=true;spine.frustumCulled=false;card.add(spine);
  function setHinge(theta){
    frontPanel.rotation.y=-theta;const arc=Math.max(0,Math.PI-theta),R=OUT-.002,r=OUT-.012,y=1-.004;
    for(let i=0;i<=SEG;i++){const f=arc*i/SEG,s=Math.sin(f),c=Math.cos(f),k=i*12;sp.set([-R*s,-y,-R*c,-R*s,y,-R*c,-r*s,y,-r*c,-r*s,-y,-r*c],k);}
    spineGeo.attributes.position.needsUpdate=true;spineGeo.computeVertexNormals();spine.visible=arc>.02;
  }

  // ---- 화면 맞춤: 실제 투영된 모서리가 허용 영역 안에 들어오도록 크기·위치를 구합니다.
  let vw=1,vh=1,unit=1;const v=new Vector3();
  const openAngle=()=>vw/vh<.8?111*Math.PI/180:166*Math.PI/180;
  function corners(theta){const out=[];for(const y of[-1,1]){for(const x of[0,W]){out.push([x,y,-OUT]);const c=Math.cos(theta),s=Math.sin(theta);for(const z of[GAP,OUT])out.push([x*c-z*s,y,x*s+z*c]);}}return out;}
  function fit(theta,ry,zone){
    const pts=corners(theta),p={x:0,y:0,s:1,ry,rx:0,rz:0,open:theta};
    for(let i=0;i<14;i++){
      let a=1e9,b=-1e9,c=1e9,d=-1e9;
      for(const q of pts){v.set(...q).multiplyScalar(p.s).applyAxisAngle(Y,ry);v.x+=p.x;v.y+=p.y;v.project(camera);const px=(v.x+1)/2*vw,py=(1-v.y)/2*vh;a=Math.min(a,px);b=Math.max(b,px);c=Math.min(c,py);d=Math.max(d,py);}
      p.x+=(zone.x+zone.w/2-(a+b)/2)*unit;p.y-=(zone.y+zone.h/2-(c+d)/2)*unit;
      p.s=Math.min(p.s*Math.min(zone.w/(b-a),zone.h/(d-c)),3);
    }
    return p;
  }
  const Y=new Vector3(0,1,0);
  let poses={};
  function layout(){
    vw=innerWidth;vh=innerHeight;renderer.setPixelRatio(Math.min(devicePixelRatio||1,low?1.25:vw<700?2:1.75));renderer.setSize(vw,vh,false);
    camera.aspect=vw/vh;camera.updateProjectionMatrix();camera.updateMatrixWorld();unit=2*10*Math.tan(camera.fov*Math.PI/360)/vh;
    const z=getZone(),th=openAngle(),portrait=vw/vh<.8;
    const shrink={x:z.x+z.w*.1,y:z.y+z.h*.03,w:z.w*.8,h:z.h*.86};
    poses.closed=fit(0,0,shrink);poses.open=fit(th,-(Math.PI-th)*(portrait?.2:.5),z);
    const h=getHeld();if(h){const s=h.height*unit/H,a=h.angle;
      poses.held={x:(h.x-vw/2)*unit-W/2*s*Math.cos(a),y:-(h.y-vh/2)*unit-W/2*s*Math.sin(-a),s,ry:0,rx:0,rz:-a,open:0};}
    else poses.held={...poses.closed,s:.01};
  }
  const pose={x:0,y:0,s:1,ry:0,rx:0,rz:0,open:0};
  const mix=(a,b,t)=>{for(const k in pose)pose[k]=lerp(a[k],b[k],t);};

  // ---- 진행 상태: hidden → lifting(손에서 화면 가운데로) → closed → opening → open → closing → hidden
  let state='hidden',clock=0,timer=0,lastT=0,raf=0,resolveAnim=null,from=null,endPose=null;
  const tilt={x:0,y:0,tx:0,ty:0};let scratching=false;
  const T=reduced?{lift:.01,hinge:.01,back:.01}:{lift:.65,hinge:.95,back:.95};
  function step(dt){
    timer+=dt;
    if(state==='lifting'){
      const m=clamp(timer/T.lift,0,1);mix(poses.held,poses.closed,easeLift(m));
      if(!reduced){pose.ry+=Math.sin(m*Math.PI)*.3;pose.y+=Math.sin(m*Math.PI)*.06;}
      if(m>=1)finish('closed');
    }else if(state==='closed')mix(poses.closed,poses.closed,1);
    else if(state==='opening'){
      const h=clamp(timer/T.hinge,0,1),e=easeHinge(h);mix(poses.closed,poses.open,e);if(!reduced)pose.rx=Math.sin(h*Math.PI)*-.06;
      const show=clamp((h-.72)/.28,0,1);leftMat.opacity=show;scratch.setLabel(show);
      if(h>=1)finish('open');
    }else if(state==='open')mix(poses.open,poses.open,1);
    else if(state==='closing'){
      const c=clamp(timer/T.back,0,1),cut=from.open>.1?.55:.01;
      if(c<cut)mix(from,poses.closed,easeMove(c/cut));else mix(from.open>.1?poses.closed:from,endPose,easeMove((c-cut)/(1-cut)));
      if(c>=1)finish('hidden');
    }
    const rate=scratching?0:7;tilt.x=damp(tilt.x,tilt.tx,rate,dt);tilt.y=damp(tilt.y,tilt.ty,rate,dt);
    // 가장 크게 기울어도 8도(0.1396rad) 이내
    const amt=state==='closed'||state==='lifting'?1:state==='open'?.55:state==='opening'?.7:0;
    root.position.set(pose.x,pose.y,0);root.scale.setScalar(Math.max(pose.s,.001));
    root.rotation.set(pose.rx+tilt.x*amt,pose.ry+tilt.y*amt,pose.rz);setHinge(pose.open);
    scene.environmentRotation.set(-tilt.x*2.6,tilt.y*4,0);key.position.set(2.2-tilt.y*11,3.2+tilt.x*11,6);
    if(foilMat.opacity!==foilTarget){foilMat.opacity=damp(foilMat.opacity,foilTarget,reduced?60:4.2,dt);if(Math.abs(foilMat.opacity-foilTarget)<.01){foilMat.opacity=foilTarget;foil.visible=foilTarget>0;}}
    moveFlakes(dt);
  }
  function go(next){state=next;timer=0;start();const prev=resolveAnim;resolveAnim=null;prev?.();return new Promise(r=>{resolveAnim=r;});}
  function finish(s){state=s;const r=resolveAnim;resolveAnim=null;r?.();if(s==='hidden')stop();}
  function frame(t){raf=requestAnimationFrame(frame);const dt=Math.min(.05,(t-lastT)/1000||.016);lastT=t;clock+=dt;step(dt);renderer.render(scene,camera);}
  function start(){if(!raf){lastT=performance.now();raf=requestAnimationFrame(frame);}}
  function stop(){cancelAnimationFrame(raf);raf=0;renderer.clear();}

  // ---- 입력: 광선과 금박 평면의 교차점을 금박 로컬 좌표(UV)로 변환
  const ray=new Raycaster(),ndc=new Vector2(),plane=new Plane(),n=new Vector3(),o=new Vector3(),hit=new Vector3();
  function toUV(e){
    const r=canvas.getBoundingClientRect();ndc.set((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2);
    scene.updateMatrixWorld();ray.setFromCamera(ndc,camera);
    n.set(0,0,1).transformDirection(foil.matrixWorld);o.setFromMatrixPosition(foil.matrixWorld);plane.setFromNormalAndCoplanarPoint(n,o);
    if(!ray.ray.intersectPlane(plane,hit))return null;foil.worldToLocal(hit);
    const u=hit.x/(FOIL.w*PX)+.5,vv=.5-hit.y/(FOIL.h*PX);
    const direct=ray.intersectObject(foil,false)[0];          // 실제 면에 닿았는지(UV 교차)도 함께 확인
    return{u,v:vv,inside:!!direct};
  }
  const pointer=bindScratchPointer(canvas,scratch,toUV,{enabled:()=>state==='open',onStart:()=>{scratching=true;tilt.tx=tilt.x;tilt.ty=tilt.y;},onEnd:()=>{scratching=false;},onMove:(p,d)=>{if(p.u<0||p.u>1||p.v<0||p.v>1)return;seed+=d*60;const n=Math.min(3,seed|0);if(n){seed=0;v.set((p.u-.5)*FOIL.w*PX,(.5-p.v)*FOIL.h*PX,.01).applyMatrix4(foil.matrixWorld);spray(v.x,v.y,v.z,n);}}});
  const MAX_TILT=.132; // 약 7.6도. x·y를 합쳐도 8도를 넘지 않게 원 안으로 제한
  function aim(e){
    if(!raf||scratching||pointer.active)return;
    let y=(e.clientX/innerWidth-.5)*2,x=(e.clientY/innerHeight-.5)*2;const l=Math.hypot(x,y);if(l>1){x/=l;y/=l;}
    tilt.ty=y*MAX_TILT;tilt.tx=x*MAX_TILT;
  }
  const rest=()=>{tilt.tx=tilt.ty=0;};
  if(!reduced){
    addEventListener('pointermove',aim,{passive:true});addEventListener('pointerdown',e=>{if(e.pointerType==='touch')aim(e);},{passive:true});
    for(const t of['pointerup','pointercancel'])addEventListener(t,e=>{if(e.pointerType==='touch')rest();},{passive:true});
    document.documentElement.addEventListener('pointerleave',rest);
  }
  // 닫힌 카드에 손가락이 실제로 닿았는지
  function hitCard(e){const q=canvas.getBoundingClientRect();ndc.set((e.clientX-q.left)/q.width*2-1,1-(e.clientY-q.top)/q.height*2);scene.updateMatrixWorld();ray.setFromCamera(ndc,camera);return ray.intersectObject(root,true).length>0;}
  addEventListener('resize',()=>{if(raf)layout();});
  layout();setHinge(0);renderer.compile(scene,camera);leftMat.opacity=0;

  return{
    get state(){return state;},
    lift(){refreshDday();layout();Object.assign(pose,poses.held);tilt.x=tilt.y=tilt.tx=tilt.ty=0;leftMat.opacity=scratch.revealed?1:0;if(!scratch.revealed)scratch.setLabel(0);return go('lifting');},
    openCover(){if(state!=='closed')return Promise.resolve();return go('opening');},
    close(vanish){ // vanish: 손으로 돌아가지 않고 포코요 쪽으로 작아지며 사라짐
      if(state==='hidden')return Promise.resolve();pointer.cancel();scratching=false;layout();from={...pose};tilt.tx=tilt.ty=0;
      endPose=vanish?{...poses.held,s:.001,x:poses.held.x+W/2*poses.held.s}:poses.held;return go('closing');
    },
    hit:hitCard,
    closedTop(){const p=poses.closed;return vh/2-(p.y+p.s)/unit;},
    hide(){pointer.cancel();const r=resolveAnim;resolveAnim=null;state='hidden';stop();r?.();},
    relayout(){if(raf)layout();},
    // 검증용 정보(읽기 전용)
    debug:{scene,camera,root,frontPanel,backPanel,foil,pose,poses,renderer,uvToScreen(u,vv){scene.updateMatrixWorld();v.set((u-.5)*FOIL.w*PX,(.5-vv)*FOIL.h*PX,0).applyMatrix4(foil.matrixWorld).project(camera);return[(v.x+1)/2*vw,(1-v.y)/2*vh];},setView(p){Object.assign(poses.open,p);}},
  };
}
