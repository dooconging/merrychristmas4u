// 🏕️ 캠프파이어 · 마시멜로우 굽기
// 꾹 누르고 있으면 꼬치를 불 가까이 내려서 익고, 손을 떼면 들어 올려요. 노릇할 때 먹으면 가장 맛있어요.
// 굽는 모습은 같은 방 사람들에게도 보여요(숫자만 보내고, 익는 빛깔은 각자 화면에서 계산해요).
import { actionOf } from '../keys.js';
import * as THREE from 'three';
import { G, wait, clamp, lerp } from '../game.js';
import { send } from '../net.js';
import { sfx } from '../ui.js';
import { CAMP } from '../campScene.js';
import { flameGeo, flameMat } from '../flame.js';
import { begin, finish, V } from './common.js';
import { nearSeat, seatAlt, sitOn, toggleSeat } from './seat.js';

const RATE = 0.15; // 1초에 익는 정도(0 하양 → 1 탐)
const GOOD = [0.5, 0.78]; // 노릇노릇한 때
const TONES = [[0, 0xfffaf2], [0.3, 0xfbe9c6], [0.55, 0xe8b264], [0.75, 0xc07a35], [0.9, 0x6e3d1f], [1, 0x241814]].map(([k, c]) => [k, new THREE.Color(c)]);
const tone = (p, out) => { for (let i = 1; i < TONES.length; i++) if (p <= TONES[i][0] || i === TONES.length - 1) { const [a, ca] = TONES[i - 1], [b, cb] = TONES[i]; return out.copy(ca).lerp(cb, clamp((p - a) / (b - a), 0, 1)); } };

// ── 꼬치와 마시멜로우(나와 다른 눈사람이 함께 써요)
const stickM = new THREE.MeshStandardMaterial({ color: 0x8a5a36, roughness: 0.9 });
const stickG = new THREE.CylinderGeometry(0.014, 0.018, 1, 7); stickG.translate(0, 0.5, 0); stickG.rotateX(Math.PI / 2); // 손에서 +z로 뻗음
const mallowG = new THREE.CapsuleGeometry(0.085, 0.07, 8, 18);
const fireU = { uTime: { value: 0 }, uBoost: { value: 0.4 } };
const sticks = new Set();
const tip = V(), hand = V(), want = V();
function giveStick(sm, p = 0) {
  if (sm.stick) { sm.stick.p = p; return sm.stick; }
  const g = new THREE.Group(), rod = new THREE.Mesh(stickG, stickM), m = new THREE.Mesh(mallowG, new THREE.MeshStandardMaterial({ color: 0xfffaf2, roughness: 0.65 }));
  const burn = new THREE.Mesh(flameGeo, flameMat(fireU, 5.5)); burn.scale.set(0.36, 0.5, 1); burn.renderOrder = 5; burn.visible = false;
  g.add(rod, m, burn); sm.root.add(g);
  const s = sm.stick = { sm, g, rod, m, burn, p, down: false, lift: 1, eat: 0, bites: 1, out: 0, tip: V(0, 0.8, 1) };
  sticks.add(s); return s;
}
function dropStick(sm) { const s = sm.stick; if (!s) return; s.g.removeFromParent(); s.m.material.dispose(); s.burn.material.dispose(); sticks.delete(s); sm.stick = null; }

// 매 프레임: 꼬치 자세, 익는 빛깔
export function campTick(dt, t) {
  fireU.uTime.value = t;
  for (const s of sticks) {
    const { sm } = s;
    if (s.down && !s.eat) s.p = Math.min(1.05, s.p + dt * RATE * (1 + Math.sin(t * 2.2) * 0.15));
    s.lift = lerp(s.lift, s.down ? 0 : 1, Math.min(1, dt * 7));
    const d = Math.hypot(sm.pos.x - CAMP.x, sm.pos.z - CAMP.z), reach = clamp(d - lerp(0.5, 0.82, s.lift), 0.5, 2.6); // 끝이 불꽃에 닿을 만큼
    hand.set(-0.3, 0.42, 0.2);
    want.set(-0.02, G.W.camp.y - sm.pos.y + lerp(0.62, 1.12, s.lift), reach);
    if (s.eat) want.set(0, 0.6, 0.42); // 입 앞으로
    s.tip.lerp(want, Math.min(1, dt * (s.eat ? 6 : 8)));
    tip.copy(s.tip);
    s.rod.position.copy(s.eat ? hand.set(-0.3, 0.42, 0.34) : hand); s.rod.lookAt(sm.root.localToWorld(tip.clone())); s.rod.scale.set(1, 1, Math.max(0.1, hand.distanceTo(tip) + 0.06));
    s.m.position.copy(tip); s.m.rotation.set(0, 0, Math.PI / 2); s.m.scale.setScalar(Math.max(0.001, s.bites * (1 + clamp(s.p, 0, 0.8) * 0.18))); s.m.visible = s.bites > 0.01;
    tone(s.p, s.m.material.color);
    s.burn.visible = s.p >= 1 && s.m.visible && !s.eat; s.burn.position.set(tip.x, tip.y - 0.03, tip.z);
    if (s.burn.visible) s.burn.rotation.y = Math.atan2(G.camera.position.x - sm.pos.x, G.camera.position.z - sm.pos.z) - sm.heading;
  }
}
async function eatUp(s, mine) {
  s.down = false;
  if (s.p >= 1) { if (mine) sfx.whoosh(); await wait(350); }
  s.eat = 1; await wait(650);
  for (const b of [0.72, 0.4, 0]) { if (s.sm.stick !== s) return; s.bites = b; if (mine) sfx.crunch(); await wait(330); }
  if (s.p >= GOOD[0] && s.p <= GOOD[1]) { s.sm.emote('heart'); if (mine) sfx.sparkle(); } else s.sm.setExpr(s.p >= 1 ? 'sulk' : 'smile', 1400);
}
const renew = (s) => Object.assign(s, { p: 0, eat: 0, bites: 1, down: false });

// ── 화면 아래 굽기 판
function roastHud({ onHold, onEat, onAgain, onStop }) {
  const el = document.createElement('div'); el.className = 'fish-hud roast-hud';
  el.innerHTML = `<p class="msg" role="status"></p><div class="gauge" aria-hidden="true"><i class="zone"></i><i class="mark"></i></div>
    <div class="row"><button type="button" class="big"></button><button type="button" class="stop eat">먹기</button><button type="button" class="stop quit">그만하기</button></div>`;
  const $ = (q) => el.querySelector(q), big = $('.big');
  $('.zone').style.left = GOOD[0] * 100 + '%'; $('.zone').style.width = (GOOD[1] - GOOD[0]) * 100 + '%';
  document.body.appendChild(el);
  let done = false;
  const press = (e) => { e.preventDefault(); if (done) onAgain(); else onHold(true); }, rel = () => onHold(false);
  big.addEventListener('pointerdown', (e) => { if (e.button > 0) return; try { big.setPointerCapture(e.pointerId); } catch {} press(e); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) big.addEventListener(t, rel);
  big.addEventListener('contextmenu', (e) => e.preventDefault());
  $('.eat').addEventListener('click', () => onEat()); $('.quit').addEventListener('click', () => onStop());
  const kd = (e) => { if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) press(e); } else if (actionOf(e.code) === 'act' && !e.repeat && !e.target.closest?.('input,textarea')) onEat(); else if (e.key === 'Escape') onStop(); }; // 상호작용 키(F)로 먹기. Enter는 채팅
  const ku = (e) => { if (e.code === 'Space') { e.preventDefault(); rel(); } };
  addEventListener('keydown', kd); addEventListener('keyup', ku); addEventListener('blur', rel);
  return {
    msg(t) { if ($('.msg').textContent !== t) $('.msg').textContent = t; },
    mark(p) { $('.mark').style.left = clamp(p, 0, 1) * 100 + '%'; },
    state(m) { done = m === 'done'; el.dataset.mode = m; big.textContent = done ? '하나 더 굽기' : '꾹 눌러 굽기'; big.disabled = m === 'eat'; $('.eat').hidden = done; $('.eat').disabled = m === 'eat'; },
    eatable(on) { $('.eat').disabled = !on; },
    close() { removeEventListener('keydown', kd); removeEventListener('keyup', ku); removeEventListener('blur', rel); el.remove(); },
  };
}
const words = (p) => (p >= 1 ? '앗, 불이 붙었어요. 얼른 먹어요!' : p > GOOD[1] ? '조금 진해졌어요. 이제 들어 올려요' : p >= GOOD[0] ? '지금이 딱 노릇노릇해요. 먹어 볼까요?' : p > 0.25 ? '달콤한 냄새가 나기 시작해요' : '꾹 누르면 불 가까이, 손을 떼면 들어 올려요');
const taste = (p) => (p >= 1 ? '새까맣게 탔어요. 그래도 속은 달콤해요.' : p > GOOD[1] ? '진하게 구워져 캐러멜 향이 솔솔 나요.' : p >= GOOD[0] ? '겉은 바삭, 속은 사르르. 딱 알맞게 구웠어요!' : p > 0.25 ? '살짝 따뜻해요. 조금 더 구우면 더 맛있어요.' : '아직 말랑말랑 하얀 마시멜로우예요.');

const tell = (hole, p = 0) => send({ t: 'fx', kind: 'roast', d: { hole, p: Math.round(p * 100) / 100 } }); // hole: 0 새로 들기, 1 내리기, 2 올리기, 3 먹기
async function roast() {
  if (G.busy || G.rise) return;
  const P = G.player, s0 = !G.seat && nearSeat();
  if (s0) sitOn(s0); // 빈 통나무가 곁에 있으면 앉아서 구워요
  const a = Math.atan2(P.pos.x - CAMP.x, P.pos.z - CAMP.z);
  if (G.seat) await begin('camp'); else await begin('camp', { x: CAMP.x + Math.sin(a) * 1.75, z: CAMP.z + Math.cos(a) * 1.75, face: a + Math.PI });
  for (let i = 0; i < 40 && G.seat && P.seatT < 1; i++) await wait(50);
  // 불과 눈사람을 옆에서 함께 보는 자리
  const b = Math.atan2(P.pos.x - CAMP.x, P.pos.z - CAMP.z), y = G.W.camp.y, r = Math.hypot(P.pos.x - CAMP.x, P.pos.z - CAMP.z) * 0.6, tall = innerHeight > innerWidth, D = tall ? 5 : 3.9;
  const look = V(CAMP.x + Math.sin(b) * r, y + (tall ? 0.45 : 0.6), CAMP.z + Math.cos(b) * r);
  // 기둥과 전구 줄이 없는, 광장 쪽에 가까운 자리에서 봐요
  const [pos] = [-1.25, 1.25].map((q) => V(look.x + Math.sin(b + q) * D, y + 2.1, look.z + Math.cos(b + q) * D)).sort((m, n) => Math.hypot(m.x, m.z) - Math.hypot(n.x, n.z));
  G.cam.override = { pos, look };
  const s = giveStick(P); tell(0);
  let state = 'roast';
  const hud = roastHud({
    onHold(on) { if (state !== 'roast' || s.down === on) return; s.down = on; if (on) sfx.rustle(); tell(on ? 1 : 2, s.p); },
    async onEat() {
      if (state !== 'roast' || s.p < 0.05) return;
      state = 'eat'; hud.state('eat'); const p = s.p; tell(3, p);
      await eatUp(s, true); if (state !== 'eat') return;
      state = 'done'; hud.state('done'); hud.msg(taste(p));
    },
    onAgain() { if (state !== 'done') return; renew(s); tell(0); state = 'roast'; hud.state('roast'); },
    onStop() { if (state === 'off') return; state = 'off'; hud.close(); dropStick(P); finish(); },
  });
  hud.state('roast');
  let lit = false;
  const loop = () => {
    if (state === 'off') return;
    if (state === 'roast') { hud.msg(words(s.p)); hud.eatable(s.p >= 0.05); if (s.p >= 1 && !lit) { lit = true; sfx.flare(); } if (s.p < 1) lit = false; }
    hud.mark(s.p); requestAnimationFrame(loop);
  };
  loop();
}
G.campRoast = roast;

export const camp = {
  key: 'camp',
  button() { return { label: '마시멜로우 굽기', sub: '불가에 앉아 천천히 쉬어 가요', alt: seatAlt() }; },
  start: roast,
  alt: toggleSeat, // 통나무에 앉기
  onFx(peer, kind, d) {
    if (kind !== 'roast') return;
    const p = clamp(+d.p || 0, 0, 1.05), s = giveStick(peer.sm, p);
    if (d.hole === 0) renew(s); else if (d.hole === 1) s.down = true; else if (d.hole === 2) s.down = false; else if (d.hole === 3) eatUp(s, false);
  },
  // 같은 방 사람이 굽기를 시작하고 끝낼 때(나중에 들어와도 꼬치가 보이게)
  onAct(peer, place) { if (place === 'camp') giveStick(peer.sm); else dropStick(peer.sm); },
  gone(sm) { dropStick(sm); },
};
