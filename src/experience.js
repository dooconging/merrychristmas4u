import {updateUI} from './ui-state.js';
import {Pocoyo,IDLES} from './pocoyo.js';
import {Scratch,bindScratchPointer} from './scratch.js';
import {treeLights,snow,celebrate} from './effects.js';
import {room} from './room.js';
import {ddayLines} from './dday.js';
import * as sfx from './sound.js';
const $=s=>document.querySelector(s);
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const character=$('#character'),dialog=$('#card-dialog'),held=$('#held-card'),cardCanvas=$('#card3d');
const TEXT={start:'나를 눌러봐!',give:'짠! 너한테 줄 게 있어!',message:'이번 크리스마스, 나랑 같이 보낼래?',yes:'그럼 25일에 만나! ♡',no:'다시 생각해봐줘 plz....'};

// ---- 상태: 정해진 순서로만 이동합니다. 허용되지 않은 전환은 무시되어 연타해도 꼬이지 않습니다.
const NEXT={loading:['idle','error'],idle:['greeting'],greeting:['offering'],offering:['offered'],offered:['lifting'],lifting:['closed','closing'],closed:['opening','closing'],opening:['open','closing'],open:['closing','leaving'],closing:['offered'],leaving:['accepted','sad'],sad:['sad','accepted'],accepted:[],error:[]};
let phase='loading',run=0,lastIdle=-1,card=null,cardReady=null,fallback=false,stopFx=null,busy=false;
function go(next){if(!NEXT[phase].includes(next))return false;phase=next;document.body.dataset.phase=next;return true;}
const wait=ms=>new Promise(r=>setTimeout(r,ms)),T=ms=>reduced?Math.min(ms,30):ms;
const say=t=>{$('#announcement').textContent=t;};

// ---- 대사: 이전 글이 사라진 뒤(200ms) 새 글이 나타남(260ms)
let lineJob=0,lineShown=false;
async function line(text){
  const id=++lineJob;
  if(lineShown){updateUI({lineOn:false});lineShown=false;await wait(T(200));if(id!==lineJob)return;}
  if(!text)return;
  updateUI({line:text,lineOn:false});await wait(30);if(id!==lineJob)return;updateUI({lineOn:true});lineShown=true;say(text);
}

// ---- 소리: 모든 버튼은 같은 누름 소리. 첫 조작에서 배경음 시작
sfx.preload();
for(const[t,v]of[['pointerdown','touch'],['keydown','key']])addEventListener(t,()=>{document.documentElement.dataset.input=v;},{capture:true,passive:true});
for(const t of['pointerup','keydown'])addEventListener(t,e=>{if(!e.target.closest?.('#sound'))sfx.wake();},{capture:true,passive:true});
addEventListener('click',e=>{const b=e.target.closest?.('button');if(b&&!b.disabled&&b.id!=='sound')sfx.click();},true);

// ---- 배경
snow($('#snow'),{reduced});treeLights($('#lights'),{reduced});room({scene:$('#scene'),sky:$('#sky'),fire:$('#fire'),glow:$('#fire-glow'),reduced});
$('#sound').onclick=()=>{const v=!sfx.isOn();sfx.setOn(v);$('#sound').setAttribute('aria-pressed',String(v));$('#sound').setAttribute('aria-label',v?'소리 끄기':'소리 켜기');$('#sound-lines').setAttribute('d',v?'M14 8c3 2 3 6 0 8m3-11c5 4 5 10 0 14':'m16 9 5 6m0-6-5 6');if(v)sfx.click();};

// ---- 포코요
const shadow=$('.contact-shadow');
const pocoyo=new Pocoyo($('#pocoyo'),{reduced,onLift:v=>{shadow.style.setProperty('--lift',Math.min(1,v/90).toFixed(3));},onTap:()=>sfx.tap()});
function remember(k){try{sessionStorage.setItem('idle',k);}catch{}}
function reset(){
  run++;busy=false;stopFx?.();stopFx=null;card?.hide();if(dialog.open)dialog.close();dialog.classList.remove('closing');
  phase='idle';document.body.dataset.phase='idle';delete document.body.dataset.rest;
  if(lastIdle<0){try{lastIdle=Number(sessionStorage.getItem('idle')??-1);}catch{}}
  let k=Math.floor(Math.random()*IDLES.length);if(k===lastIdle)k=(k+1+Math.floor(Math.random()*(IDLES.length-1)))%IDLES.length;lastIdle=k;remember(k);
  pocoyo.blush(false);pocoyo.idle(k);document.body.dataset.idle=IDLES[k].name;held.hidden=true;character.disabled=false;character.setAttribute('aria-label','포코요 누르기');$('#leave').hidden=true;
  resetScratch();sfx.stopVoice();line(TEXT.start);
}
async function greet(){
  if(!go('greeting'))return;const id=++run;line('');loadCard();character.disabled=true;
  await pocoyo.wake();if(id!==run||!go('offering'))return;
  await pocoyo.hide();if(id!==run)return;
  line(TEXT.give);sfx.bell(784,.05,.6,.03);sfx.bell(1046,.16,.7,.022);
  await pocoyo.show();if(id!==run||!go('offered'))return;
  pocoyo.hold();held.hidden=false;character.disabled=false;character.setAttribute('aria-label','크리스마스 카드 받기');
}
character.onclick=()=>{if(phase==='idle')greet();else if(phase==='offered')takeCard();};
held.onclick=()=>takeCard();$('#leave').onclick=()=>{if(phase==='sad'||phase==='accepted')reset();};

// ---- 카드
const scratch=new Scratch();
function zone(){ // 위쪽 안내와 아래 버튼 사이
  const m=Math.max(10,innerWidth*.026),short=innerHeight<520,y=short?54:Math.max(84,innerHeight*.11),end=innerHeight-(short?70:Math.max(112,innerHeight*.15)),w=Math.min(innerWidth-m*2,1080);
  return{x:(innerWidth-w)/2,y,w,h:Math.max(120,end-y)};
}
function loadCard(){
  return cardReady||=import('./card3d.js').then(async m=>{try{await Promise.all([document.fonts?.load('700 40px Pretendard','가A'),document.fonts?.ready]);}catch{}return m.createCard3D({canvas:cardCanvas,scratch,reduced,getZone:zone,getHeld:()=>pocoyo.heldOnScreen(),onLost:()=>useFallback(true)});}).then(c=>{card=c;if(new URLSearchParams(location.search).has('debug'))window.__card=c;return c;}).catch(e=>{console.warn('3D 카드를 사용할 수 없어 간단한 카드로 보여줍니다.',e?.message||e);useFallback();return null;});
}
function useFallback(live){ // WebGL·이미지 실패 시: 평면 카드에서도 실제로 긁을 수 있음
  if(fallback)return;fallback=true;card?.hide();card=null;cardCanvas.hidden=true;$('#fallback').hidden=false;scratch.setLabel(1);
  const c=scratch.canvas;c.id='scratch2d';c.tabIndex=0;c.setAttribute('role','button');c.setAttribute('aria-label','금박. 누른 채 문지르거나 Enter를 누르면 메시지가 나타나요');$('#fallback-foil').append(c);
  bindScratchPointer(c,scratch,e=>{const r=c.getBoundingClientRect(),u=(e.clientX-r.left)/r.width,v=(e.clientY-r.top)/r.height;return{u,v,inside:u>=0&&u<=1&&v>=0&&v<=1};},{enabled:()=>phase==='open'});
  c.addEventListener('keydown',keyCard);
  if(live){if(phase==='lifting')go('closed');if(phase==='closed')go('opening');if(phase==='opening'){go('open');opened();}}
}
const surface=()=>fallback?scratch.canvas:cardCanvas;
async function takeCard(){ // 손에 든 카드가 그대로 화면 가운데로 커짐
  if(!go('lifting'))return;const id=run;sfx.wake();line('');dialog.classList.remove('closing');dialog.showModal();cardCanvas.setAttribute('aria-label','닫힌 크리스마스 카드. 2026 MERRY CHRISTMAS. 누르면 열려요');
  if(!card&&!fallback)await Promise.race([loadCard(),wait(12000).then(()=>{if(!card)useFallback();})]);
  if(id!==run||phase!=='lifting')return;
  if(!card){go('closed');go('opening');go('open');held.hidden=true;opened();return;}
  const p=card.lift();held.hidden=true;pocoyo.handOver();await p;
  if(id!==run||!go('closed'))return;
  $('#cue-slot').style.top=`${Math.max(8,card.closedTop()-66)}px`;updateUI({cueOn:true});say('열어봐!');cardCanvas.focus({preventScroll:true});
}
async function openCard(){ // 표지가 책등을 축으로 열림
  if(!card||!go('opening'))return;const id=run;updateUI({cueOn:false});sfx.open();
  await card.openCover();if(id!==run||!go('open'))return;opened();
}
function opened(){
  cardCanvas.setAttribute('aria-label',scratch.revealed?'펼친 크리스마스 카드':`펼친 크리스마스 카드. ${ddayLines().filter(Boolean).join(' ')} 오른쪽 금박을 누른 채 문지르거나 Enter를 누르면 메시지가 나타나요`);
  if(scratch.revealed)choices();else{updateUI({reveal:true});surface().focus({preventScroll:true});}
}
async function closeCard(){
  if(!['lifting','closed','opening','open'].includes(phase)||!go('closing'))return;const id=run;hideCardUI();dialog.classList.add('closing');sfx.paper(.5,.03);
  if(card)await card.close();else await wait(T(260));
  if(id!==run)return;dialog.close();dialog.classList.remove('closing');
  pocoyo.hold();held.hidden=false;go('offered');line(TEXT.give);held.focus({preventScroll:true});
}
function hideCardUI(){choiceJob++;updateUI({cueOn:false,reveal:false,yes1:false,no1:false});}
$('#close').onclick=closeCard;$('#cue').onclick=openCard;
dialog.addEventListener('cancel',e=>{e.preventDefault();closeCard();});
dialog.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();closeCard();}});
// 닫힌 카드: 기울이려고 끈 것과 누른 것을 구분
let down=null;
cardCanvas.addEventListener('pointerdown',e=>{down={x:e.clientX,y:e.clientY};if(phase==='closed')cardCanvas.dataset.press='';});
for(const t of['pointerup','pointercancel','pointerleave'])cardCanvas.addEventListener(t,()=>{delete cardCanvas.dataset.press;});
cardCanvas.addEventListener('click',e=>{if(phase==='closed'&&card&&(!down||Math.hypot(e.clientX-down.x,e.clientY-down.y)<14)&&card.hit(e))openCard();});
cardCanvas.addEventListener('pointermove',e=>{if(phase==='closed'&&card&&e.pointerType==='mouse')cardCanvas.style.cursor=card.hit(e)?'pointer':'default';else if(phase==='open'&&!scratch.revealed)cardCanvas.style.cursor='grab';else cardCanvas.style.cursor='default';},{passive:true});

// ---- 스크래치
scratch.on(type=>{if(type==='stroke'){sfx.scratch();}if(type==='reveal')revealed();});
let choiceJob=0;
async function revealed(){
  $('#fallback-foil').classList.add('revealed');$('#message-text').textContent=TEXT.message;updateUI({reveal:false});say(TEXT.message);
  [659.25,783.99,1046.5].forEach((f,i)=>sfx.bell(f,i*.1,.9,.04));navigator.vibrate?.([15,35,25]);
  const job=++choiceJob;await wait(T(1150));if(job===choiceJob)choices(); // 남은 금박이 다 사라진 뒤
}
async function choices(){
  if(phase!=='open')return;const job=++choiceJob;updateUI({yes1:true});await wait(T(170));if(job!==choiceJob||phase!=='open')return;updateUI({no1:true});
  if(document.activeElement===surface()||document.activeElement===document.body||document.activeElement?.id==='reveal-accessible')$('#yes1').focus({preventScroll:true});
}
function resetScratch(){choiceJob++;scratch.label=fallback?1:0;scratch.paint();$('#fallback-foil').classList.remove('revealed');$('#message-text').textContent='';updateUI({cueOn:false,reveal:false,yes1:false,no1:false,yes2:false,no2:false});}
function revealNow(){if(phase==='open'&&!scratch.revealed){sfx.wake();scratch.reveal();}}
function keyCard(e){if(e.key!=='Enter'&&e.key!==' ')return;e.preventDefault();if(phase==='closed')openCard();else revealNow();}
cardCanvas.addEventListener('keydown',keyCard);$('#reveal-accessible').onclick=revealNow;

// ---- 대답
async function leaveCard(){ // 카드가 닫히며 작아지고 방으로 돌아옴
  if(!go('leaving'))return false;const id=run;hideCardUI();dialog.classList.add('closing');sfx.paper(.5,.03);pocoyo.start([['ready',1000]],true);
  if(card)await card.close(true);else await wait(T(260));
  if(id!==run)return false;dialog.close();dialog.classList.remove('closing');return true;
}
async function accept(){
  if(busy||(phase!=='open'&&phase!=='sad'))return;busy=true;sfx.win();
  if(phase==='open'&&!await leaveCard()){busy=false;return;}
  updateUI({yes2:false,no2:false});if(!go('accepted')){busy=false;return;}
  const id=run;busy=false;held.hidden=true;character.disabled=true;line(TEXT.yes);pocoyo.blush(true);
  if(!reduced)stopFx=celebrate($('#fx'));
  await pocoyo.jump();if(id!==run)return;pocoyo.happy();document.body.dataset.rest='';$('#leave').hidden=false;
}
async function decline(){
  if(busy||(phase!=='open'&&phase!=='sad'))return;busy=true;sfx.sad();
  const again=phase==='sad';
  if(!again&&!await leaveCard()){busy=false;return;}
  updateUI({yes2:false,no2:false});if(!go('sad')){busy=false;return;}
  const id=run;held.hidden=true;character.disabled=true;$('#leave').hidden=false;
  line(TEXT.no);if(!again)pocoyo.blush(true);
  await pocoyo.sad(again);if(id!==run)return;pocoyo.sadLoop();
  updateUI({yes2:true});await wait(T(150));if(id!==run||phase!=='sad'){busy=false;return;}updateUI({no2:true});busy=false;
  if(again||document.activeElement===document.body)$('#yes2').focus({preventScroll:true});
}
$('#yes1').onclick=$('#yes2').onclick=accept;$('#no1').onclick=$('#no2').onclick=decline;

// ---- 시작
pocoyo.load().then(()=>{reset();(window.requestIdleCallback||(f=>setTimeout(f,600)))(()=>loadCard());}).catch(e=>{
  console.error('Character image failed to load',e);go('error');$('#error').hidden=false;$('#retry').onclick=()=>location.reload();
});
