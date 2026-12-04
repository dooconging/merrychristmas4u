// 트리 불빛, 눈, 축하 효과
// 방 그림 안의 전구 위치(픽셀)
const STAR='#ffdf7a',RED='#ff6a5a',PINK='#ff7be0',TEAL='#52f0d0',GOLD='#ffd35e';
const LIGHTS={
  wide:{size:[1536,1024],pos:.55,list:[[1340,58,STAR,2.2],[1360,128,RED],[1275,152,PINK],[1216,290,RED],[1336,288,TEAL],[1382,289,PINK],[1461,265,TEAL],[1167,402,TEAL],[1173,453,RED],[1354,457,PINK],[1481,447,TEAL],[1282,218,GOLD,1.3],[1450,354,GOLD,1.3],[1125,432,GOLD,1.2]]},
  tall:{size:[1024,1536],pos:.5,list:[[825,145,STAR,2.2],[847,225,RED],[762,250,PINK],[708,391,RED],[824,391,TEAL],[868,391,PINK],[943,367,TEAL],[659,509,TEAL],[667,562,RED],[843,567,PINK],[961,556,TEAL],[772,318,GOLD,1.3],[931,460,GOLD,1.3],[629,536,GOLD,1.2]]},
};
export function treeLights(box,{reduced}){
  const mq=matchMedia('(max-width:700px)');
  function place(){
    const d=mq.matches?LIGHTS.tall:LIGHTS.wide,r=box.parentElement.getBoundingClientRect(),k=Math.max(r.width/d.size[0],r.height/d.size[1]),ox=(r.width-d.size[0]*k)/2,oy=(r.height-d.size[1]*k)*d.pos;
    box.replaceChildren(...d.list.map(([x,y,c,s=1],i)=>{const e=document.createElement('i'),w=46*s*k*1.5;e.style.cssText=`left:${ox+x*k-w/2}px;top:${oy+y*k-w/2}px;width:${w}px;height:${w}px;--c:${c};animation-duration:${2.6+i*37%23/10}s;animation-delay:${-(i*53%40)/10}s`;return e;}));
  }
  place();addEventListener('resize',place);mq.addEventListener?.('change',place);box.dataset.still=String(!!reduced);
}
// 눈: 먼 눈(작고 느림)부터 가까운 눈(크고 빠름)까지 세 겹. 방 그림 바로 앞, 포코요와 카드 뒤에서 내립니다.
export function snow(canvas,{reduced}={}){
  if(reduced)return;
  const x=canvas.getContext('2d'),dot=document.createElement('canvas');dot.width=dot.height=64;
  const d=dot.getContext('2d'),g=d.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'#fff');g.addColorStop(.45,'#fffdf8f2');g.addColorStop(.75,'#fff8ec66');g.addColorStop(1,'#fff8ec00');d.fillStyle=g;d.fillRect(0,0,64,64);
  const LAYERS=[{part:.5,r:[1.6,2.6],v:[24,34],a:.72},{part:.34,r:[2.8,4],v:[32,46],a:.9},{part:.16,r:[4.4,6],v:[48,64],a:.95}]; // 반지름(px), 초당 낙하(px), 진하기
  const mix=([a,b],t)=>a+(b-a)*t;let W=0,H=0,flakes=[];
  function make(l){const t=Math.random();return{l,x:Math.random(),y:Math.random(),r:mix(l.r,t),v:mix(l.v,t),a:l.a*(.8+Math.random()*.2),sw:8+Math.random()*16,w:.35+Math.random()*.5,p:Math.random()*7};}
  function size(){
    const r=canvas.getBoundingClientRect(),k=Math.min(1.5,devicePixelRatio||1);W=r.width;H=r.height;canvas.width=W*k;canvas.height=H*k;x.setTransform(k,0,0,k,0,0);
    const n=Math.round(Math.min(140,Math.max(64,W*H/7000)));if(flakes.length!==n)flakes=LAYERS.flatMap(l=>Array.from({length:Math.round(n*l.part)},()=>make(l)));
  }
  size();addEventListener('resize',size);
  let last=performance.now();
  (function tick(now){
    const dt=Math.min(.05,Math.max(0,(now-last)/1000)),t=now/1000;last=now;x.clearRect(0,0,W,H);
    for(const f of flakes){
      f.y+=f.v*dt/H;f.x+=f.v*.12*dt/W;if(f.y>1.03){f.y=-.03;f.x=Math.random();}if(f.x>1.03)f.x-=1.06;
      const fade=Math.min(1,(1.02-f.y)/.24); // 바닥 가까이에서 녹듯이 사라짐
      if(fade<=0)continue;x.globalAlpha=f.a*fade;const s=f.r*3.3;x.drawImage(dot,f.x*W+Math.sin(t*f.w+f.p)*f.sw-s/2,f.y*H-s/2,s,s);
    }
    x.globalAlpha=1;requestAnimationFrame(tick);
  })(last);
}
// 하트와 금빛 반짝임: 1.7초 뒤 모두 사라짐
export function celebrate(canvas){
  const r=canvas.getBoundingClientRect(),k=Math.min(2,devicePixelRatio||1),x=canvas.getContext('2d');canvas.width=r.width*k;canvas.height=r.height*k;x.scale(k,k);
  const W=r.width,H=r.height,bits=Array.from({length:30},(_,i)=>{const a=Math.random()*Math.PI*2,q=.22+Math.random()*.16;return{heart:i%5<2,x:W*(.5+Math.cos(a)*q),y:H*(.5+Math.sin(a)*q*1.05),vx:Math.cos(a)*W*.05,vy:-H*(.05+Math.random()*.09),d:Math.random()*.55,l:.8+Math.random()*.35,s:(i%5<2?9:4)+Math.random()*6,r:(Math.random()-.5)*.6};});
  const t0=performance.now();let raf;
  const heart=s=>{x.beginPath();x.moveTo(0,s*.35);x.bezierCurveTo(-s*1.1,-s*.35,-s*.55,-s*1.05,0,-s*.45);x.bezierCurveTo(s*.55,-s*1.05,s*1.1,-s*.35,0,s*.35);x.fill();};
  const spark=s=>{x.beginPath();for(let i=0;i<8;i++){const a=i*Math.PI/4,q=i%2?s*.22:s;x[i?'lineTo':'moveTo'](Math.cos(a)*q,Math.sin(a)*q);}x.closePath();x.fill();};
  (function tick(now){const t=(now-t0)/1000;x.clearRect(0,0,W,H);
    for(const b of bits){const p=(t-b.d)/b.l;if(p<=0||p>=1)continue;x.save();x.globalAlpha=Math.sin(Math.PI*p)*.95;x.translate(b.x+b.vx*p,b.y+b.vy*p);x.rotate(b.r*(b.heart?1:p*3));const s=b.s*(.6+.4*Math.min(1,p*4));x.fillStyle=b.heart?'#f0606c':'#ffdf8a';b.heart?heart(s):spark(s);x.restore();}
    if(t<1.75)raf=requestAnimationFrame(tick);else x.clearRect(0,0,W,H);})(t0);
  return()=>{cancelAnimationFrame(raf);x.clearRect(0,0,W,H);};
}
