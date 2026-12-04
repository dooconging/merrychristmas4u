// 방의 움직임: 창밖 산타 썰매, 벽난로 불꽃과 불빛. 모두 방 그림 좌표에 맞춰 놓입니다.
export const TALL='(max-width:700px),(max-aspect-ratio:4/5)'; // 세로 방 그림을 쓰는 화면
// glass: 창유리 [x,y,폭,높이], hearth: 불꽃 [가운데 x, 장작 y, 폭, 높이]
export const ROOMS={
  wide:{size:[1536,1024],glass:[183,0,405,264],mask:'glass-wide',hearth:[1000,524,132,128]},
  tall:{size:[1024,2048],glass:[157,142.8,341.3,291.6],mask:'glass-tall',hearth:[797,819,121,118]},
};
export function fit(d,r){const k=Math.max(r.width/d.size[0],r.height/d.size[1]),pos=parseFloat(getComputedStyle(document.querySelector('.room')).objectPosition.split(' ')[1])/100;return{k,x:(r.width-d.size[0]*k)/2,y:(r.height-d.size[1]*k)*pos};} // 세로 위치는 style.css를 따름
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),mix=(a,b,t)=>a+(b-a)*t;
const image=n=>{const i=new Image();i.src=`./assets/${n}.webp`;return i.decode().then(()=>i);};

// ---- 산타: 멀리 한 바퀴(작게) → 창 앞으로 와서 손 흔들기(크게)를 되풀이
const CELL=[644,392],FRAMES=24,FACE=.365,LOOP=19;
export function flight(t,gw,gh){ // t초일 때의 위치(유리 왼쪽 위 기준). 없으면 null
  t%=LOOP;const A=CELL[1]/CELL[0];
  if(t<6.2){const p=t/6.2,w=gw*.46;return{w,x:mix(gw+w*.1,-w*1.1,p),y:gh*(.34-.2*Math.sin(Math.PI*p))-w*A*.35,tilt:-.14*Math.cos(Math.PI*p),flip:true,far:1};}
  const w=Math.min(gw*1.2,gh*.93/A),hold=gw*.37-w*FACE;let x;t-=6.4;
  if(t<0)return null;
  if(t<3){const u=1-t/3;x=mix(hold,-w*1.05,u*u*u);}                // 들어오며 천천히 멈춤
  else if(t<8.6)x=hold+gw*.055*Math.sin((t-3)/5.6*Math.PI)*(t-3)/5.6; // 손을 흔들며 살짝 떠 있음
  else if(t<12.2){const u=(t-8.6)/3.6;x=hold+(gw*1.06-hold)*u*u*u;} // 다시 출발
  else return null;
  return{w,x,y:gh*.50-w*A*.52+Math.sin(t*1.5)*gh*.018-(t>8.6?gh*.16*((t-8.6)/3.6)**2:0),tilt:t>8.6?-.07*clamp((t-8.6)/1.6):Math.sin(t*1.1)*.012,flip:false,far:0};
}
export async function room({scene,sky,fire,glow,reduced}){
  const mq=matchMedia(TALL),sx=sky.getContext('2d'),fx=fire.getContext('2d');
  let d,box,cut=0,k=1,dpr=1,masks={},sheet;
  function place(){
    d=mq.matches?ROOMS.tall:ROOMS.wide;const r=scene.getBoundingClientRect(),f=fit(d,r);k=f.k;dpr=Math.min(2,devicePixelRatio||1);
    const put=(e,x,y,w,h)=>{e.style.cssText+=`;left:${f.x+x*k}px;top:${f.y+y*k}px;width:${w*k}px;height:${h*k}px`;};
    const[gx,gy,gw,gh]=d.glass;box=[gw*k,gh*k];cut=Math.max(0,-(f.y+gy*k)); // 화면 위로 잘린 창 높이
    put(sky,gx,gy,gw,gh);sky.width=Math.max(1,Math.round(gw*k*dpr));sky.height=Math.max(1,Math.round(gh*k*dpr));
    const[hx,hy,hw,hh]=d.hearth;put(fire,hx-hw/2,hy-hh,hw,hh);put(glow,hx-520,hy-520,1040,900);
  }
  place();addEventListener('resize',place);mq.addEventListener?.('change',place);
  // 유리 안에서만 보이게 하는 마스크가 있어야 산타가 창틀과 커튼 뒤로 지나갑니다.
  try{[sheet,masks.wide,masks.tall]=await Promise.all([image('santa'),image('glass-wide'),image('glass-tall')]);}catch{sheet=null;}
  const flakes=Array.from({length:34},(_,i)=>({x:Math.random(),y:Math.random(),r:.7+Math.random()*1.9,v:.05+Math.random()*.08,p:i}));
  const dust=[];
  function drawSky(t,dt){
    const[w,h]=box;sx.setTransform(dpr,0,0,dpr,0,0);sx.clearRect(0,0,w,h);const s=flight(t,w,h-cut);if(s)s.y+=cut;sky.dataset.santa=s?(s.far?'far':'near'):'none';
    if(s){
      const A=s.w*CELL[1]/CELL[0],f=Math.floor(t*13)%FRAMES,dir=s.flip?-1:1;
      if(!reduced&&dust.length<60&&Math.random()<dt*26)dust.push({x:s.x+s.w*(s.flip?.88:.12),y:s.y+A*(.45+.4*Math.random()),vx:-dir*(6+Math.random()*16),vy:4+Math.random()*9,l:1,r:s.w*(.004+Math.random()*.007)});
      sx.save();sx.translate(s.x+s.w/2,s.y+A/2);sx.rotate(s.tilt*dir);sx.scale(dir,1);sx.imageSmoothingQuality='high';if(s.far){sx.globalAlpha=.94;}
      sx.drawImage(sheet,f%4*CELL[0],(f/4|0)*CELL[1],CELL[0],CELL[1],-s.w/2,-A/2,s.w,A);sx.restore();
    }
    for(let i=dust.length;i--;){const p=dust[i];p.l-=dt*.75;p.x+=p.vx*dt;p.y+=p.vy*dt;if(p.l<=0){dust.splice(i,1);continue;}sx.globalAlpha=p.l*.9;sx.fillStyle='#ffe39a';sx.beginPath();sx.arc(p.x,p.y,p.r*(.4+p.l*.6),0,7);sx.fill();}
    sx.fillStyle='#f4f8ff';for(const p of flakes){if(!reduced){p.y+=p.v*dt;if(p.y>1.02){p.y=-.02;p.x=Math.random();}}sx.globalAlpha=.8;sx.beginPath();sx.arc((p.x+Math.sin(t*.7+p.p)*.012)*w,p.y*h,p.r*Math.max(.7,w/320),0,7);sx.fill();}
    sx.globalAlpha=1;sx.globalCompositeOperation='destination-in';sx.drawImage(masks[d===ROOMS.tall?'tall':'wide'],0,0,w,h);sx.globalCompositeOperation='source-over';
  }
  // ---- 불꽃: 작은 점들로 계산한 뒤 부드럽게 늘려 그립니다.
  const FW=72,FH=70,pix=fx.createImageData(FW,FH),buf=pix.data;fire.width=FW;fire.height=FH;
  const tab=new Float32Array(4096).map(()=>Math.random()),at=(x,y)=>tab[((x&63)+(y&63)*64)];
  const noise=(x,y)=>{const i=Math.floor(x),j=Math.floor(y);let u=x-i,v=y-j;u=u*u*(3-2*u);v=v*v*(3-2*v);return mix(mix(at(i,j),at(i+1,j),u),mix(at(i,j+1),at(i+1,j+1),u),v);};
  const sparks=[];
  function drawFire(t,dt){
    for(let j=0;j<FH;j++){const y=1-j/(FH-1);for(let i=0;i<FW;i++){
      const x=i/(FW-1)*2-1,sway=(noise(x*1.2+9,y*1.6-t*1.1)-.5)*.75*y,X=x+sway;
      const n=noise(X*3.1+3,y*2.5-t*2.1)*.62+noise(X*6.4+20,y*5-t*3.5)*.28+noise(X*12,y*9-t*5)*.1;
      const tongues=.66+.2*Math.sin(X*5.2+.6)*Math.sin(t*1.7+X*2)+.16*Math.cos(X*9-t*2.3); // 여러 갈래
      const top=clamp(1-X*X*1.0)*tongues,floor=.03+.10*x*x+.05*noise(x*5+40,t*2.2); // 아래는 장작에 감기듯 둥글게
      let f=clamp((top*1.05+.06-y)*1.75+(n-.5)*1.5);f*=clamp((1-Math.abs(x))*4)*clamp((1-y)*5)*clamp((y-floor)*11+.5);
      f=f*f*(3-2*f);const o=(j*FW+i)*4,c=clamp(f*1.02-y*.46-Math.abs(X)*.16+(n-.5)*.35); // 안쪽은 노랑, 가장자리는 주황
      buf[o]=255;buf[o+1]=(clamp(.24+c*.74))*255;buf[o+2]=(.04+.5*c*c*c)*255;buf[o+3]=clamp(f*1.35)*238;
    }}
    fx.putImageData(pix,0,0);
    if(Math.random()<dt*2.2)sparks.push({x:FW*(.3+Math.random()*.4),y:FH*.7,v:16+Math.random()*16,p:Math.random()*7,l:1});
    for(let i=sparks.length;i--;){const p=sparks[i];p.l-=dt*.9;p.y-=p.v*dt;p.x+=Math.sin(t*5+p.p)*.25;if(p.l<=0||p.y<1){sparks.splice(i,1);continue;}fx.globalAlpha=p.l;fx.fillStyle='#ffd071';fx.fillRect(p.x,p.y,1.1,1.1);}
    fx.globalAlpha=1;glow.style.opacity=(.62+.3*noise(t*2.6,3)+.16*noise(t*7,9)).toFixed(3);
  }
  if(reduced){if(sheet)drawSky(10,0);drawFire(2,0);addEventListener('resize',()=>sheet&&drawSky(10,0));return;}
  let last=performance.now(),ft=0,st=0;const t0=last-6400; // 처음에 곧바로 가까이 다가오도록 시작
  (function tick(now){
    requestAnimationFrame(tick);const dt=Math.min(.05,Math.max(0,(now-last)/1000));last=now;ft+=dt;st+=dt;
    const t=(now-t0)/1000;if(sheet&&st>=.0155){drawSky(t,st);st=0;}if(ft>=.038){drawFire(now/1000,ft);ft=0;}
  })(last);
}
