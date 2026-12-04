// 금박 스크래치: 그림은 화면 밖 캔버스에 그리고, 3D 카드(CanvasTexture)나 대체 화면이 그 캔버스를 사용합니다.
// 좌표는 항상 0~1 UV라서 카드가 기울거나 화면 크기가 바뀌어도 진행 상태가 그대로 유지됩니다.
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
export const SCRATCH_SIZE=[1140,740];
const REVEAL_AT=.65;

export class Scratch{
  constructor(){
    this.canvas=document.createElement('canvas');
    [this.canvas.width,this.canvas.height]=SCRATCH_SIZE;
    this.ctx=this.canvas.getContext('2d',{willReadFrequently:true});
    this.listeners=new Set();this.label=1;this.touched=false;this.revealed=false;this.last=null;this.steps=0;this.progress=0;this.paint();
  }
  on(fn){this.listeners.add(fn);return()=>this.listeners.delete(fn);}
  emit(type){this.listeners.forEach(fn=>fn(type,this.progress));}
  paint(){ // 금박 바탕은 한 번만 만들어 두고, 글자는 따로 얹습니다(카드가 열릴 때 서서히 나타남).
    const [w,h]=SCRATCH_SIZE;
    if(!this.base){
      const b=this.base=document.createElement('canvas');b.width=w;b.height=h;const c=b.getContext('2d');
      c.beginPath();c.roundRect?c.roundRect(0,0,w,h,36):c.rect(0,0,w,h);c.clip();
      const g=c.createLinearGradient(0,0,w,h);
      [[0,'#b98a3c'],[.2,'#e6c377'],[.42,'#f6e2a6'],[.58,'#cda050'],[.8,'#ecd08a'],[1,'#bb8d41']].forEach(([p,col])=>g.addColorStop(p,col));
      c.fillStyle=g;c.fillRect(0,0,w,h);
      c.globalAlpha=.14;for(let i=0;i<2600;i++){c.fillStyle=i%2?'#fff8dc':'#6b4515';c.fillRect(Math.random()*w,Math.random()*h,1.6,Math.random()*4+1);}
      c.globalAlpha=1;c.strokeStyle='#fff4c8b0';c.lineWidth=3;c.beginPath();c.roundRect?c.roundRect(20,20,w-40,h-40,26):c.rect(20,20,w-40,h-40);c.stroke();
    }
    this.revealed=false;this.progress=0;this.last=null;this.touched=false;this.draw();
  }
  draw(){
    const c=this.ctx,[w,h]=SCRATCH_SIZE;c.globalCompositeOperation='source-over';c.globalAlpha=1;c.clearRect(0,0,w,h);c.drawImage(this.base,0,0);
    c.globalAlpha=this.label;c.textAlign='center';c.textBaseline='middle';c.fillStyle='#4a2a08';c.font='650 76px Pretendard,sans-serif';c.fillText('Scratch for a surprise!',w/2,h/2);c.globalAlpha=1;this.emit('paint');
  }
  setLabel(a){if(this.touched||this.revealed||Math.abs(a-this.label)<.02&&a!==1&&a!==0||a===this.label)return;this.label=a;this.draw();}
  begin(p){if(this.revealed)return;this.touched=true;this.last=p;this.line(p,{u:p.u+.0005,v:p.v});}
  move(p){if(this.revealed||!this.last)return;this.line(this.last,p);this.last=p;if(++this.steps%6===0)this.measure();}
  end(){if(!this.last)return;this.last=null;this.measure();}
  line(a,b){
    const c=this.ctx,[w,h]=SCRATCH_SIZE;c.globalCompositeOperation='destination-out';c.globalAlpha=1;c.lineCap=c.lineJoin='round';c.lineWidth=132;
    c.beginPath();c.moveTo(a.u*w,a.v*h);c.lineTo(b.u*w,b.v*h);c.stroke();this.emit('stroke');
  }
  measure(){
    const [w,h]=SCRATCH_SIZE,d=this.ctx.getImageData(0,0,w,h).data;let clear=0,total=0;
    for(let i=3;i<d.length;i+=4*37){total++;if(d[i]<80)clear++;}
    this.progress=clamp(clear/total,0,1);this.emit('progress');if(this.progress>REVEAL_AT)this.reveal();
  }
  reveal(){if(this.revealed)return;this.revealed=true;this.last=null;this.emit('reveal');}
}

// 포인터 입력 연결. toUV(event) → {u,v,inside}. 영역을 벗어나도 캡처로 계속 추적하고, 취소·유실되면 반드시 끝냅니다.
export function bindScratchPointer(el,scratch,toUV,{enabled=()=>true,onStart,onEnd,onMove}={}){
  let active=null,prev=null;
  el.addEventListener('pointerdown',e=>{
    if(active!==null||scratch.revealed||!enabled()||(e.pointerType==='mouse'&&e.button!==0))return;
    const p=toUV(e);if(!p||!p.inside)return;
    e.preventDefault();active=e.pointerId;try{el.setPointerCapture(e.pointerId);}catch{}
    onStart?.();scratch.begin(p);prev=p;onMove?.(p,.05);
  });
  el.addEventListener('pointermove',e=>{
    if(e.pointerId!==active)return;
    if(e.pointerType==='mouse'&&!(e.buttons&1)){stop(e);return;}
    e.preventDefault();
    const list=e.getCoalescedEvents?.();
    for(const item of(list?.length?list:[e])){const p=toUV(item);if(p){scratch.move(p);onMove?.(p,prev?Math.hypot(p.u-prev.u,p.v-prev.v):0);prev=p;}}
  });
  const stop=e=>{if(e&&e.pointerId!==active)return;const id=active;active=null;scratch.end();try{if(el.hasPointerCapture(id))el.releasePointerCapture(id);}catch{}onEnd?.();};
  for(const t of['pointerup','pointercancel','lostpointercapture'])el.addEventListener(t,e=>{if(active!==null&&e.pointerId===active)stop(e);});
  return{get active(){return active!==null;},cancel(){if(active!==null)stop();}};
}
