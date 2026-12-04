import {EYES} from './cheeks.js';
// 포코요 프레임 재생기. 모든 프레임은 같은 크기·같은 발 기준선으로 정렬된 그림입니다.
const CELL=[554,581],COLS=6,BASELINE=558.6,HEAD=96; // HEAD: 뛰어오를 때 쓰는 위쪽 여백
const F={};
'doze0 doze1 doze2 doze3 doze4 sit lookL lookR blink joy joyWink sitSmile push squat rise0 rise1 rise2 rise3 cheer stand ready reach behind peek half low hip chest chestSmile offer offerWink offerEmpty turnR chestMid offerMid settle'.split(' ').forEach((n,i)=>{F[n]=[0,i];});
'sad1 sad2 sad3 sad4 sad5 sad6 sad7 sad8 reachBoth hideBoth peekBoth halfBoth lowBoth cheerJoy standJoy'.split(' ').forEach((n,i)=>{F[n]=[1,i];});
// 카드가 보이는 프레임의 네 꼭짓점(왼위, 오른위, 오른아래, 왼아래)
const Q={hip:[[380.5,328.2],[463.1,351.4],[433.7,456.5],[351.1,433.3]],chest:[[397.5,264.8],[482.6,275.7],[468.8,383.9],[383.7,373]],chestSmile:[[397.6,261.9],[482.8,271.8],[470.2,380.2],[385,370.2]],offer:[[415.5,231.1],[500.1,245],[482.4,352.7],[397.8,338.7]]};
Q.chestMid=Q.chestSmile;Q.offerMid=Q.offerWink=Q.offer;
const HELD=Q.offer;
// 발 차기: 옷자락(HEM) 아래의 두 다리만 떼어 움직입니다. 옷과 손은 그 위에 다시 그려 이음새를 가립니다.
const HEM=[[204,460],[217,455.5],[231,450.5],[246,449.5],[282,449.5],[297,450.5],[311,455],[324,459.5]],MID=264,HIP=[[240,452],[288,452]];
const swing=p=>p<.42?1-(1-p/.42)**3:p<.5?1:p<.68?1-((p-.5)/.18)**2:0,HIT=.68;

const RISE=[['sitSmile',240],['push',110],['squat',95],['rise0',80],['rise1',60],['rise2',60],['rise3',75,-4],['cheer',110,-18],['cheer',190,-8],['settle',110],['ready',300]];
export const IDLES=[
  {name:'doze',loop:[['doze0',1300],['doze1',120],['doze2',120],['doze3',120],['doze4',1500],['doze3',130],['doze2',130],['doze1',130]],wake:[['doze0',50],['blink',70],['sit',160]]},
  {name:'look',loop:[['sit',1400],['blink',110],['sit',500],['turnR',90],['lookR',1200],['turnR',90],['sit',900],['blink',110],['lookL',1300],['blink',110]],wake:[['blink',70],['sit',140]]},
  {name:'joy',loop:[['joy',1500],['joyWink',420],['joy',900],['joyWink',240],['joy',160],['joyWink',260]],wake:[['joyWink',170],['joy',120]]},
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
const kick=side=>[['sad6',330,0,side],['sad6',330,0,side]]; // 탁탁(1: 화면 오른발, -1: 왼발)
const LOOK_DOWN=[['sad6',1000],['sad7',260],['sad8',900],['sad7',260],['sad6',260]];
const SAD_LOOP=[...kick(1),...LOOK_DOWN,...kick(-1),...LOOK_DOWN];

export class Pocoyo{
  constructor(canvas,{reduced=false,onLift,onTap}={}){
    this.canvas=canvas;this.ctx=canvas.getContext('2d');this.reduced=reduced;this.onLift=onLift;this.onTap=onTap;this.sheets=[];this.clip=null;this.drawn='';this.glintAt=-1e9;this.blushAt=null;
    canvas.width=CELL[0]*1.4|0;canvas.height=(CELL[1]+HEAD)*1.4|0;
  }
  async load(){
    this.sheets=await Promise.all(['pocoyo-frames','pocoyo-frames-2'].map(async n=>{const i=new Image();i.src=`./assets/${n}.webp`;await i.decode();return i;}));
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
  blush(on){this.blushAt=on?performance.now():null;} // '당연하지!'를 고르면 볼이 발그레해짐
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
    const k0=this.clip||c,[name,ms,move=0,side=0]=k0.frames[k0.i],p=Math.min(1,Math.max(0,(now-k0.at)/ms)),dy=typeof move==='function'?move(p):move;
    const [sheet,n]=F[name],W=this.canvas.width,H=this.canvas.height,k=W/CELL[0],foot=side?swing(p):0;
    const hit=side&&p>HIT?Math.exp(-(p-HIT)*14):0,tap=`${k0.i}|${k0.at}`;
    if(hit&&this.tapped!==tap){this.tapped=tap;this.onTap?.();}
    const breath=(this.reduced||dy?0:Math.sin(now/900)*.0048)-hit*.007,g=(now-this.glintAt)/900,glint=g>0&&g<1&&Q[name];
    const pink=this.blushAt==null?0:this.reduced?1:Math.min(1,(now-this.blushAt)/500);
    const key=`${pink.toFixed(2)}|${name}|${side}|${foot.toFixed(3)}|${dy.toFixed(1)}|${breath.toFixed(4)}|${glint?g.toFixed(3):''}`;if(key===this.drawn)return;this.drawn=key;
    const x=this.ctx;x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,W,H);x.save();x.translate(0,(HEAD+BASELINE+dy)*k);x.scale(1,1+breath);
    if(foot)this.kicking(x,k,sheet,n,side,foot,pink);
    else{x.drawImage(this.sheets[sheet],n%COLS*CELL[0],(n/COLS|0)*CELL[1],...CELL,0,-BASELINE*k,W,CELL[1]*k);if(pink){x.save();x.scale(k,k);x.translate(0,-BASELINE);this.cheeks(x,sheet,n,pink);x.restore();}}
    if(glint){ // 카드를 꺼내는 순간 금박 위로 빛이 한 번 스침
      x.scale(k,k);x.translate(0,-BASELINE);x.beginPath();Q[name].forEach(([a,b],i)=>i?x.lineTo(a,b):x.moveTo(a,b));x.closePath();x.clip();
      const [a,b,d]=[Q[name][0],Q[name][1],Q[name][3]],cx=a[0]+(b[0]-a[0])*(-.4+1.8*g),cy=a[1]+(d[1]-a[1])*.5,ux=(b[0]-a[0])*.34,uy=(b[1]-a[1])*.34+14;
      const gr=x.createLinearGradient(cx-ux,cy-uy,cx+ux,cy+uy);gr.addColorStop(0,'#fff6d800');gr.addColorStop(.5,`rgba(255,247,220,${.62*Math.sin(Math.PI*g)})`);gr.addColorStop(1,'#fff6d800');
      x.globalCompositeOperation='lighter';x.fillStyle=gr;x.fillRect(300,200,254,381);
    }
    x.restore();this.onLift?.(-dy);
  }
  kicking(x,k,sheet,n,side,a,pink){ // 한쪽 다리를 앞으로 들었다가 바닥을 탁 침
    const img=()=>x.drawImage(this.sheets[sheet],n%COLS*CELL[0],(n/COLS|0)*CELL[1],...CELL,0,0,...CELL);
    const hem=(top,down)=>{x.beginPath();x.moveTo(0,top);x.lineTo(CELL[0],top);x.lineTo(CELL[0],down);x.lineTo(HEM[7][0],down);for(let i=7;i>=0;i--)x.lineTo(...HEM[i]);x.lineTo(HEM[0][0],down);x.lineTo(0,down);x.closePath();};
    const leg=(s,top)=>{ // 다리 한쪽만: 가운데에서 바깥, 옷자락 아래(손은 제외). top: 허벅지 윗부분만
      x.beginPath();x.moveTo(MID,453);x.lineTo(MID+s*36,457);x.lineTo(MID+s*52,463);
      if(top){x.lineTo(MID+s*46,470);x.lineTo(MID+s*4,467);x.lineTo(MID,460);}
      else{x.lineTo(MID+s*52,505);x.lineTo(MID+s*90,505);x.lineTo(MID+s*90,CELL[1]);x.lineTo(MID+s*16,CELL[1]);x.lineTo(MID+s*14,552);x.quadraticCurveTo(MID+s*1.5,543,MID,512);}
      x.closePath();x.clip();img();};
    x.save();x.scale(k,k);x.translate(0,-BASELINE);
    for(const s of[-1,1]){x.save();x.translate(0,-7);leg(s,true);x.restore();} // 옷자락 안쪽을 채움
    x.save();x.beginPath();x.rect(222,453,84,8);x.clip();img();x.restore();
    x.save();leg(-side);x.restore();
    const [hx,hy]=HIP[side>0?1:0],bend=()=>{x.translate(hx,hy);x.rotate(-side*a*.3);x.scale(1+.05*a,1-.1*a);x.translate(-hx,-hy);};
    x.save();x.translate(0,-7);bend();leg(side,true);x.restore();
    x.save();bend();leg(side);x.restore();
    x.translate(MID,455);x.rotate(-side*a*.028);x.translate(-MID,-455);hem(0,500);x.clip();img();if(pink)this.cheeks(x,sheet,n,pink);
    x.restore();
  }
  cheeks(x,sheet,n,a){ // 두 볼에 옆으로 긴 분홍 타원(눈 위치에서 아래·바깥쪽)
    const [ax,ay,bx,by,shut]=EYES[sheet][n],r=Math.atan2(by-ay,bx-ax),c=Math.cos(r),s=Math.sin(r),mx=(ax+bx)/2,my=(ay+by)/2,half=Math.hypot(bx-ax,by-ay)/2,down=shut?22:31;
    for(const side of[-1,1]){
      const u=side*(half+11),cx=mx+u*c-down*s,cy=my+u*s+down*c;
      x.save();x.translate(cx,cy);x.rotate(r);x.scale(2.5,1);
      const g=x.createRadialGradient(0,0,0,0,0,10);g.addColorStop(0,`rgba(255,92,132,${.8*a})`);g.addColorStop(.6,`rgba(255,100,138,${.62*a})`);g.addColorStop(1,'rgba(255,110,145,0)');
      x.fillStyle=g;x.beginPath();x.arc(0,0,10,0,Math.PI*2);x.fill();x.restore();
    }
  }
  // 화면 위 카드의 중심·높이·기울기 → 3D 카드가 정확히 이 자리에서 출발
  heldOnScreen(){
    const r=this.canvas.getBoundingClientRect(),s=r.width/CELL[0],p=HELD.map(([x,y])=>[r.left+x*s,r.top+(y+HEAD)*s]);
    return{x:p.reduce((a,q)=>a+q[0],0)/4,y:p.reduce((a,q)=>a+q[1],0)/4,height:Math.hypot(p[0][0]-p[3][0],p[0][1]-p[3][1]),angle:Math.atan2(p[1][1]-p[0][1],p[1][0]-p[0][0])};
  }
}
