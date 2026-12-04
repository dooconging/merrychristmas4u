// 소리. 배경음·버튼·카드·대답은 파일, 종·종이 닫힘·긁는 소리는 브라우저에서 바로 만듭니다.
const URLS={click:'./assets/sound/click.wav',open:'./assets/sound/open.mp3',sad:'./assets/sound/sad.mp3',win:'./assets/sound/win.mp3'};
const GAIN={click:.75,open:1.25,sad:.8,win:.85};
const BGM=.3; // 배경음 크기
let ctx,master,noise,rub,bgm,bgmGain,on=true,voice=null;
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
    ctx.resume().catch(()=>{});music();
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
document.addEventListener('visibilitychange',()=>{if(document.hidden){bgm?.pause();stopVoice();}else if(ctx&&on){ctx.resume().catch(()=>{});music();}});
async function play(name,hold){ // hold: 울음·환호처럼 서로 겹치지 않아야 하는 소리
  wake();if(!ctx||!on)return;
  if(hold)stopVoice();const me=hold?(voice={}):null;
  const b=await buf[name];if(!b||!on||(me&&voice!==me))return;
  const s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=b;g.gain.value=GAIN[name];s.connect(g);g.connect(master);s.start();
  if(me){me.s=s;me.g=g;duck(.4);s.onended=()=>{if(voice===me){voice=null;duck(1);}};}
}
function duck(k){if(bgmGain)bgmGain.gain.setTargetAtTime(BGM*k,ctx.currentTime,.25);} // 대답 소리가 나는 동안 배경음을 줄임
export function stopVoice(){const v=voice;voice=null;if(!v)return;if(v.s){v.g.gain.setTargetAtTime(0,ctx.currentTime,.06);v.s.stop(ctx.currentTime+.3);}duck(1);}
export const click=()=>play('click'),open=()=>play('open'),sad=()=>play('sad',true),win=()=>play('win',true);
export function bell(hz,delay=0,dur=.5,vol=.04){if(!ctx||!on)return;const t=ctx.currentTime+delay;[[1,1],[2.76,.22]].forEach(([m,k])=>{const o=ctx.createOscillator(),g=ctx.createGain();o.frequency.value=hz*m;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol*k,t+.008);g.gain.exponentialRampToValueAtTime(.0005,t+dur*(m>1?.5:1));o.connect(g);g.connect(master);o.start(t);o.stop(t+dur+.05);});}
function source(){if(!noise){const n=ctx.sampleRate*2|0;noise=ctx.createBuffer(1,n,ctx.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<n;i++)d[i]=Math.random()*2-1;}const s=ctx.createBufferSource();s.buffer=noise;s.loop=true;return s;}
export function paper(dur=.8,vol=.05){if(!ctx||!on)return;const t=ctx.currentTime,s=source(),f=ctx.createBiquadFilter(),g=ctx.createGain();f.type='bandpass';f.Q.value=.7;f.frequency.setValueAtTime(700,t);f.frequency.linearRampToValueAtTime(2600,t+dur*.5);f.frequency.linearRampToValueAtTime(900,t+dur);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+dur*.35);g.gain.linearRampToValueAtTime(vol*.3,t+dur*.6);g.gain.exponentialRampToValueAtTime(.0005,t+dur);s.connect(f);f.connect(g);g.connect(master);s.start(t);s.stop(t+dur);}
export function scratch(){if(!ctx||!on)return;if(!rub){const s=source(),f=ctx.createBiquadFilter(),g=ctx.createGain();f.type='highpass';f.frequency.value=2600;g.gain.value=0;s.connect(f);f.connect(g);g.connect(master);s.start();rub={gain:g};}const g=rub.gain.gain,t=ctx.currentTime;g.cancelScheduledValues(t);g.setTargetAtTime(.035,t,.015);g.setTargetAtTime(0,t+.07,.05);}
