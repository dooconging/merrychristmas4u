// 포코요 프레임 재생기. 모든 프레임은 같은 크기·같은 발 기준선으로 정렬된 그림입니다.
const CELL=[554,581],COLS=6,BASELINE=558.6,HEAD=96; // HEAD: 뛰어오를 때 쓰는 위쪽 여백
const F={};
'doze0 doze1 doze2 doze3 doze4 sit lookL lookR blink joy joyWink sitSmile push squat rise0 rise1 rise2 rise3 cheer stand ready reach behind peek half low hip chest chestSmile offer offerWink offerEmpty turnR chestMid offerMid settle'.split(' ').forEach((n,i)=>{F[n]=[0,i];});
'sad1 sad2 sad3 sad4 sad5 sad6 sad7 sad8 reachBoth hideBoth peekBoth halfBoth lowBoth cheerJoy standJoy'.split(' ').forEach((n,i)=>{F[n]=[1,i];});
// 카드가 보이는 프레임의 네 꼭짓점(왼위, 오른위, 오른아래, 왼아래)
const Q={hip:[[380.5,328.2],[463.1,351.4],[433.7,456.5],[351.1,433.3]],chest:[[397.5,264.8],[482.6,275.7],[468.8,383.9],[383.7,373]],chestSmile:[[397.6,261.9],[482.8,271.8],[470.2,380.2],[385,370.2]],offer:[[415.5,231.1],[500.1,245],[482.4,352.7],[397.8,338.7]]};
Q.chestMid=Q.chestSmile;Q.offerMid=Q.offerWink=Q.offer;
const HELD=Q.offer;
// 턱받침 자세: 몸 8장(발을 번갈아 흔듦) 위에 표정별 머리, 그 앞에 볼을 받친 두 손을 올립니다. 시트는 가로 5칸
const LIE={lieSit:8,lieJoy:9,lieWink:10,lieBlink:11,lieDoze:12},CHIN=[264,390],HEAD_AT=[-17,84],HANDS=13,PIVOT=[247,548];

const RISE=[['sitSmile',240],['push',110],['squat',95],['rise0',80],['rise1',60],['rise2',60],['rise3',75,-4],['cheer',110,-18],['cheer',190,-8],['settle',110],['ready',300]];
export const IDLES=[
  {name:'doze',loop:[['doze0',1300],['doze1',120],['doze2',120],['doze3',120],['doze4',1500],['doze3',130],['doze2',130],['doze1',130]],wake:[['doze0',50],['blink',70],['sit',160]]},
  {name:'look',loop:[['sit',1400],['blink',110],['sit',500],['turnR',90],['lookR',1200],['turnR',90],['sit',900],['blink',110],['lookL',1300],['blink',110]],wake:[['blink',70],['sit',140]]},
  {name:'joy',loop:[['joy',1500],['joyWink',420],['joy',900],['joyWink',240],['joy',160],['joyWink',260]],wake:[['joyWink',170],['joy',120]]},
  {name:'lie',loop:[['lieSit',1700],['lieBlink',110],['lieSit',900],['lieJoy',1500],['lieWink',420],['lieJoy',500],['lieSit',1300],['lieBlink',110],['lieSit',700],['lieDoze',1500],['lieBlink',120]],wake:[['lieBlink',70],['lieJoy',260],['push',120]]},
];
const HIDE=[['reachBoth',150],['hideBoth',560],['peekBoth',140],['halfBoth',130],['lowBoth',130]];
const SHOW=[['hip',150],['chest',150],['chestMid',70],['chestSmile',140],['offer',120]];
const HOLD=[['offer',2300],['offerMid',60],['offerWink',420],['offerMid',60]];
const HOLD_EMPTY=[['offerEmpty',1000]];
const arc=h=>p=>-h*4*p*(1-p);
const JUMP=[['rise3',110],['cheerJoy',440,arc(74)],['rise3',100],['cheerJoy',440,arc(80)],['rise3',100],['cheerJoy',420,arc(66)],['rise3',90],['settle',120]];
const HAPPY=[['standJoy',900],['ready',1300],['standJoy',420],['ready',200],['standJoy',420],['ready',1600]];
const SAD=[['sad1',130],['sad2',120],['sad3',110],['sad4',110],['sad5',120],['sad6',420]];
const SAD_AGAIN=[['sad4',110],['sad3',220],['sad4',110],['sad5',120],['sad6',420]];
const SAD_LOOP=[['sad6',1900],['sad7',260],['sad8',900],['sad7',260]];

export class Pocoyo{
  constructor(canvas,{reduced=false,onLift}={}){
    this.canvas=canvas;this.ctx=canvas.getContext('2d');this.reduced=reduced;this.onLift=onLift;this.sheets=[];this.clip=null;this.drawn='';this.glintAt=-1e9;
    canvas.width=CELL[0]*1.4|0;canvas.height=(CELL[1]+HEAD)*1.4|0;
  }
  async load(){
    this.sheets=await Promise.all(['pocoyo-frames','pocoyo-frames-2','pocoyo-lie'].map(async n=>{const i=new Image();i.src=`./assets/${n}.webp`;await i.decode();return i;}));
    const tick=t=>{this.draw(t);requestAnimationFrame(tick);};requestAnimationFrame(tick);
  }
  start(frames,loop,done){const old=this.clip?.done;if(this.clip)this.clip.done=null;this.clip={frames,loop,done,i:0,at:performance.now()};old?.(false);}
  play(frames){return new Promise(r=>this.start(frames,false,r));}
  idle(k){this.idleClip=IDLES[k];this.start(this.idleClip.loop,true);}
  wake(){return this.play(this.reduced?[['ready',250]]:[...this.idleClip.wake,...RISE]);}
  hide(){return this.play(this.reduced?[['hideBoth',250]]:HIDE);}
  show(){if(!this.reduced)this.glintAt=performance.now()+120;return this.play(this.reduced?[['offer',100]]:SHOW);}
  hold(){this.start(HOLD,true);this.draw(performance.now());}
  handOver(){this.start(HOLD_EMPTY,true);}
  jump(){return this.play(this.reduced?[['standJoy',300]]:JUMP);}
  happy(){this.start(this.reduced?[['standJoy',1000]]:HAPPY,true);}
  sad(again){return this.play(this.reduced?[['sad6',200]]:again?SAD_AGAIN:SAD);}
  sadLoop(){this.start(this.reduced?[['sad6',1000]]:SAD_LOOP,true);}
  draw(now){
    const c=this.clip;if(!c||!this.sheets.length)return;
    while(now-c.at>=c.frames[c.i][1]){
      c.at+=c.frames[c.i][1];
      if(c.i+1<c.frames.length)c.i++;
      else if(c.loop)c.i=0;
      else{const d=c.done;c.done=null;c.at=now;d?.(true);break;}
      if(now-c.at>4000)c.at=now;
    }
    const k0=this.clip||c,[name,ms,move=0]=k0.frames[k0.i],dy=typeof move==='function'?move(Math.min(1,Math.max(0,(now-k0.at)/ms))):move;
    const lie=LIE[name],[sheet,n]=F[name]||[2,0],W=this.canvas.width,H=this.canvas.height,k=W/CELL[0];
    const breath=this.reduced||dy?0:Math.sin(now/900)*(lie?.004:.0048),g=(now-this.glintAt)/900,glint=g>0&&g<1&&Q[name];
    const kick=lie&&!this.reduced?Math.floor(now/135)%8:0,nod=lie&&!this.reduced?Math.sin(now/1100):0;
    const key=`${name}|${kick}|${nod.toFixed(2)}|${dy.toFixed(1)}|${breath.toFixed(4)}|${glint?g.toFixed(3):''}`;if(key===this.drawn)return;this.drawn=key;
    const x=this.ctx;x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,W,H);x.save();x.translate(0,(HEAD+BASELINE+dy)*k);x.scale(1,1+breath);
    if(lie){
      x.drawImage(this.sheets[2],kick%5*CELL[0],(kick/5|0)*CELL[1],...CELL,0,-BASELINE*k,W,CELL[1]*k);
      const put=(c,X,Y)=>x.drawImage(this.sheets[2],c%5*CELL[0],(c/5|0)*CELL[1],...CELL,X,Y,...CELL);
      x.scale(k,k);x.translate(0,-BASELINE);x.translate(...PIVOT);x.rotate(nod*.034);x.translate(-PIVOT[0],-PIVOT[1]); // 손과 머리가 함께 흔들림
      x.save();x.translate(CHIN[0]+HEAD_AT[0],CHIN[1]+HEAD_AT[1]);x.rotate(nod*.016);x.translate(-CHIN[0],-CHIN[1]);put(lie,0,0);x.restore();put(HANDS,0,0);
    }else x.drawImage(this.sheets[sheet],n%COLS*CELL[0],(n/COLS|0)*CELL[1],...CELL,0,-BASELINE*k,W,CELL[1]*k);
    if(glint){ // 카드를 꺼내는 순간 금박 위로 빛이 한 번 스침
      x.scale(k,k);x.translate(0,-BASELINE);x.beginPath();Q[name].forEach(([a,b],i)=>i?x.lineTo(a,b):x.moveTo(a,b));x.closePath();x.clip();
      const [a,b,d]=[Q[name][0],Q[name][1],Q[name][3]],cx=a[0]+(b[0]-a[0])*(-.4+1.8*g),cy=a[1]+(d[1]-a[1])*.5,ux=(b[0]-a[0])*.34,uy=(b[1]-a[1])*.34+14;
      const gr=x.createLinearGradient(cx-ux,cy-uy,cx+ux,cy+uy);gr.addColorStop(0,'#fff6d800');gr.addColorStop(.5,`rgba(255,247,220,${.62*Math.sin(Math.PI*g)})`);gr.addColorStop(1,'#fff6d800');
      x.globalCompositeOperation='lighter';x.fillStyle=gr;x.fillRect(300,200,254,381);
    }
    x.restore();this.onLift?.(-dy);
  }
  // 화면 위 카드의 중심·높이·기울기 → 3D 카드가 정확히 이 자리에서 출발
  heldOnScreen(){
    const r=this.canvas.getBoundingClientRect(),s=r.width/CELL[0],p=HELD.map(([x,y])=>[r.left+x*s,r.top+(y+HEAD)*s]);
    return{x:p.reduce((a,q)=>a+q[0],0)/4,y:p.reduce((a,q)=>a+q[1],0)/4,height:Math.hypot(p[0][0]-p[3][0],p[0][1]-p[3][1]),angle:Math.atan2(p[1][1]-p[0][1],p[1][0]-p[0][0])};
  }
}
