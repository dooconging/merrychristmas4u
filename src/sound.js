// 소리. 배경음·버튼·카드·대답은 파일, 종·종이 닫힘·긁는 소리는 브라우저에서 바로 만듭니다.
const URLS={fire:'./assets/sound/fire.m4a',click:'./assets/sound/click.wav',open:'./assets/sound/open.mp3',sad:'./assets/sound/sad.mp3',win:'./assets/sound/win.mp3'};
const GAIN={fire:1,click:.75,open:1.25,sad:.8,win:.85};
const BGM=.3; // 배경음 크기
const FIRE=.27; // 벽난로 소리 크기. 파일은 배경음과 같은 평균 크기로 맞춰 두었고, 배경음(.3)보다 살짝 작게 들림
const FIRE_LOOP=[.5,33.259977]; // fire.m4a에서 이어 붙여 반복하는 구간(초): tools/make_fire.py가 알려 준 값
const TAP=.32; // 발 차는 소리 크기
let ctx,master,noise,rub,bgm,bgmGain,fireGain,on=true,voice=null;
const raw={},buf={};
export const isOn=()=>on;
export function setOn(v){on=v;if(master)master.gain.setTargetAtTime(v?1:0,ctx.currentTime,.015);if(v)music();else{bgm?.pause();stopVoice();}}
export function preload(){for(const k in URLS)raw[k]||=fetch(URLS[k]).then(r=>{if(!r.ok)throw 0;return r.arrayBuffer();}).catch(()=>null);}
export function wake(){ // 첫 누름 뒤에만 소리를 켤 수 있음(브라우저 규칙)
  if(!on)return;
  try{
    if(!ctx){
      ctx=new(window.AudioContext||window.webkitAudioContext)();master=ctx.createGain();master.connect(ctx.destination);
      preload();for(const k in raw)buf[k]=raw[k].then(b=>b&&ctx.decodeAudioData(b)).catch(()=>null);
    }
    ctx.resume().catch(()=>{});music();hearth();
  }catch{}
}
function music(){
  if(!on||document.hidden)return;
  if(!bgm){
    bgm=new Audio('./assets/sound/bgm.mp3');bgm.loop=true;bgm.preload='auto';
    if(ctx)try{bgmGain=ctx.createGain();bgmGain.gain.value=0;ctx.createMediaElementSource(bgm).connect(bgmGain);bgmGain.connect(master);bgmGain.gain.setTargetAtTime(BGM,ctx.currentTime,.7);}catch{bgmGain=null;}
    if(!bgmGain)bgm.volume=BGM;
  }
  if(bgm.paused)bgm.play().catch(()=>{});
}
document.addEventListener('visibilitychange',()=>{if(document.hidden){bgm?.pause();stopVoice();fireGain?.gain.setTargetAtTime(0,ctx.currentTime,.05);}else if(ctx&&on){ctx.resume().catch(()=>{});music();fireGain?.gain.setTargetAtTime(FIRE,ctx.currentTime,.5);}});
async function play(name,hold){ // hold: 울음·환호처럼 서로 겹치지 않아야 하는 소리
  wake();if(!ctx||!on)return;
  if(hold)stopVoice();const me=hold?(voice={}):null;
  const b=await buf[name];if(!b||!on||(me&&voice!==me))return;
  const s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=b;g.gain.value=GAIN[name];s.connect(g);g.connect(master);s.start();
  if(me){me.s=s;me.g=g;duck(.4);s.onended=()=>{if(voice===me){voice=null;duck(1);}};}
}
function duck(k){if(bgmGain)bgmGain.gain.setTargetAtTime(BGM*k,ctx.currentTime,.25);if(fireGain&&!document.hidden)fireGain.gain.setTargetAtTime(FIRE*k,ctx.currentTime,.25);} // 대답 소리가 나는 동안 배경음을 줄임
export function stopVoice(){const v=voice;voice=null;if(!v)return;if(v.s){v.g.gain.setTargetAtTime(0,ctx.currentTime,.06);v.s.stop(ctx.currentTime+.3);}duck(1);}
export const click=()=>play('click'),open=()=>play('open'),sad=()=>play('sad',true),win=()=>play('win',true);
export function bell(hz,delay=0,dur=.5,vol=.04){if(!ctx||!on)return;const t=ctx.currentTime+delay;[[1,1],[2.76,.22]].forEach(([m,k])=>{const o=ctx.createOscillator(),g=ctx.createGain();o.frequency.value=hz*m;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol*k,t+.008);g.gain.exponentialRampToValueAtTime(.0005,t+dur*(m>1?.5:1));o.connect(g);g.connect(master);o.start(t);o.stop(t+dur+.05);});}
let thud;
export function tap(){ // 발로 바닥을 '탁': 짧은 나무 울림. 배경음보다 크지 않게
  if(!ctx||!on||document.hidden)return;
  if(!thud){const n=ctx.sampleRate*.13|0;thud=ctx.createBuffer(1,n,ctx.sampleRate);const d=thud.getChannelData(0);let lp=0;
    for(let i=0;i<n;i++){const t=i/ctx.sampleRate;lp+=((Math.random()*2-1)-lp)*.3;d[i]=Math.min(1,i/40)*(lp*.55*Math.exp(-t/.011)+.6*Math.sin(2*Math.PI*(118*t+1.1*(1-Math.exp(-t/.02))))*Math.exp(-t/.03)+.2*Math.sin(2*Math.PI*310*t)*Math.exp(-t/.018))*Math.min(1,(n-i)/200);}}
  const s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=thud;g.gain.value=TAP;s.connect(g);g.connect(master);s.start();
}
function source(){if(!noise){const n=ctx.sampleRate*2|0;noise=ctx.createBuffer(1,n,ctx.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<n;i++)d[i]=Math.random()*2-1;}const s=ctx.createBufferSource();s.buffer=noise;s.loop=true;return s;}
export function paper(dur=.8,vol=.05){if(!ctx||!on)return;const t=ctx.currentTime,s=source(),f=ctx.createBiquadFilter(),g=ctx.createGain();f.type='bandpass';f.Q.value=.7;f.frequency.setValueAtTime(700,t);f.frequency.linearRampToValueAtTime(2600,t+dur*.5);f.frequency.linearRampToValueAtTime(900,t+dur);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+dur*.35);g.gain.linearRampToValueAtTime(vol*.3,t+dur*.6);g.gain.exponentialRampToValueAtTime(.0005,t+dur);s.connect(f);f.connect(g);g.connect(master);s.start(t);s.stop(t+dur);}
export function scratch(){if(!ctx||!on)return;if(!rub){const s=source(),f=ctx.createBiquadFilter(),g=ctx.createGain();f.type='highpass';f.frequency.value=2600;g.gain.value=0;s.connect(f);f.connect(g);g.connect(master);s.start();rub={gain:g};}const g=rub.gain.gain,t=ctx.currentTime;g.cancelScheduledValues(t);g.setTargetAtTime(.035,t,.015);g.setTargetAtTime(0,t+.07,.05);}

// ---- 벽난로 소리는 fire.m4a. 아래 crackle은 파일을 못 불러왔을 때 쓰는 대신 소리입니다.
export function crackle(rate,sec=24){
  const n=rate*sec|0,d=new Float32Array(n),R=Math.random;
  let a=0,b=0;for(let i=0;i<n;i++){const w=R()*2-1,t=i/rate;a+=(w-a)*.018;b+=(w-b)*.16;d[i]=a*.22*(.75+.25*Math.sin(t*Math.PI*2*5/sec)+.2*Math.sin(t*Math.PI*2*13/sec))+b*.007;}
  const snap=(at,amp,tau,hp,tone)=>{let prev=0,lp=0;const m=Math.ceil(tau*8*rate);for(let i=0;i<m;i++){const t=i/rate,w=(R()*2-1)*Math.exp(-t/tau);lp+=(w-lp)*.72;const h=lp-prev*hp;prev=lp;const v=(h+tone.k*Math.sin(2*Math.PI*tone.f*t)*Math.exp(-t/(tau*2.2)))*amp*Math.min(1,i/3);d[(at+i)%n]+=v;}};
  for(let t=0;t<sec;){ // 아주 작은 잔소리
    t+=-Math.log(1-R())/9;snap(t*rate%n|0,.012+.035*R()**3,.0007+R()*.0016,.85,{k:.2,f:1800+R()*2600});}
  for(let t=.4;t<sec-1;){ // 또렷한 '타닥': 두세 번 잇달아 튐
    t+=.35-Math.log(1-R())*.75;let u=t;const c=R()<.45?1:R()<.7?2:4;const amp=.07+.16*R()**2;
    for(let i=0;i<c;i++){snap(u*rate%n|0,amp*(.55+.45*R()),.0016+R()*.004,.7,{k:.55,f:520+R()*1500});u+=.028+R()*.11;}}
  return d;
}
function hearth(){ // 벽난로 소리는 하나만: 이미 시작했으면 다시 만들지 않음
  if(fireGain||!ctx)return;fireGain=ctx.createGain();fireGain.gain.value=0;fireGain.connect(master);
  Promise.resolve(buf.fire).catch(()=>null).then(b=>{
    const s=ctx.createBufferSource(),f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=9000;
    if(b){s.buffer=b;s.loop=true;s.loopStart=FIRE_LOOP[0];s.loopEnd=Math.min(FIRE_LOOP[1],b.duration);s.connect(fireGain);s.start(0,FIRE_LOOP[0]);}
    else{const d=crackle(ctx.sampleRate),c=ctx.createBuffer(1,d.length,ctx.sampleRate);c.copyToChannel(d,0);s.buffer=c;s.loop=true;s.connect(f);f.connect(fireGain);s.start();} // 파일이 없을 때만 직접 만든 소리
    fireGain.gain.setTargetAtTime(document.hidden?0:FIRE,ctx.currentTime,1.2);
  });
}
