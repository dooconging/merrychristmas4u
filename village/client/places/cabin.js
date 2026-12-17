// 🔥 5. 벽난로 오두막 · 태워버리기
// 쓴 글은 서버로 보내지 않고 저장하지도 않습니다. '하나 탔다'는 숫자만 보냅니다.
import * as THREE from 'three';
import { G, tween, wait, linear } from '../game.js';
import { api, send } from '../net.js';
import { openModal, closeModal, textField, toast, holdButton, sfx } from '../ui.js';
import { PLACES, COOLDOWN } from '../../shared/rules.js';
import { begin, finish, V } from './common.js';
import { CABIN } from '../world.js';
import { seatAlt, toggleSeat } from './seat.js';

const spot = PLACES.cabin;
const ballGeo = new THREE.IcosahedronGeometry(0.11, 1);
const ballMat = new THREE.MeshStandardMaterial({ color: 0xfaf6ee, roughness: 0.9, flatShading: true });

export const cabin = {
  key: 'cabin',
  button() {
    const left = (G.burnReadyAt || 0) - Date.now();
    if (left > 0) return { label: '걱정 태우기', state: 'gray', cool: 1 - left / COOLDOWN, sub: '불씨가 다시 살아나는 중이에요', alt: seatAlt() };
    return { label: '걱정 태우기', sub: '무거운 마음은 여기에 두고 가요', alt: seatAlt() };
  },
  alt: toggleSeat, // 벽난로 앞 의자에 앉기

  async start() {
    // 카메라는 벽난로와 눈사람 옆모습이 함께 보이는 자리
    const side = { pos: V(spot.x - 2.5, CABIN.floor + 2.7, spot.z + 2.4), look: V(spot.x + 0.9, CABIN.floor + 0.9, spot.z - 0.15) };
    await begin('cabin', { x: spot.x, z: spot.z, face: Math.PI / 2, camera: side });
    const s = openModal(`<h2>무거운 마음은 여기에 두고 가요.</h2><p class="hint">여기 쓴 글은 어디에도 저장되지 않아요. 종이와 함께 불 속으로 사라져요.</p>
      <div class="paper" id="paper"><div id="f" data-ph="말하지 못한 걱정, 지친 하루의 마음을 적어 보세요" data-label="종이"></div></div>
      <div class="row center"><button class="btn btn-primary btn-lg hold" type="button" id="crumple"><i></i>길게 눌러 구기기</button></div>`, { onClose: finish });
    const f = textField(s, '#f', 'burn', { check: false }); // 아무도 읽지 않으므로 금지어 검사를 하지 않음
    const paper = s.querySelector('#paper'), b = s.querySelector('#crumple');
    let ready = false, lastRustle = 0;
    // 1초 동안 점점 구겨지고, 중간에 떼면 다시 펴짐
    holdButton(b, 1000, {
      onProgress: (k) => { if (ready) return; paper.style.setProperty('--c', k); if (k > 0 && performance.now() - lastRustle > 300) { sfx.rustle(); lastRustle = performance.now(); } },
      onDone: () => { ready = true; f.el.disabled = true; b.innerHTML = '던지기'; b.classList.remove('hold'); },
    });
    b.addEventListener('click', async () => {
      if (!ready) return;
      f.value = ''; // 화면을 닫는 순간 브라우저에서도 지움
      closeModal(true);
      await burnAnimation();
      finish();
    });
  },

  onFx(peer, kind) {
    if (kind === 'scare') { peer.sm.setExpr('wow', 1800); peer.sm.jump(); setTimeout(() => peer.sm.jump(), 450); return; }
    if (kind !== 'burn') return;
    peer.sm.throw();
    setTimeout(() => flare(false), 500);
  },
};

// 종이가 닿는 순간: 불이 '화르륵' 위로 치솟고, 방 안이 금빛으로 확 밝아졌다가, 불티가 굴뚝으로 솟구치며 천천히 가라앉아요
function flare(mine) {
  const W = G.W, at = W.fireAt;
  W.fire.boost = 1.7; W.fire.flash = 1;
  W.burst(at.clone().add(V(0, 0.2, 0)), { color: 0xfff0b0, n: 26, speed: 1.6, up: 1.4, size: 0.16, gravity: 1.2, life: 0.7 }); // 확 터지는 금빛
  W.burst(at.clone().add(V(0, 0.3, 0)), { color: 0xffa040, n: 46, speed: 0.7, up: 3.2, size: 0.12, gravity: -0.4, life: 2.2 }); // 솟구치는 불티
  setTimeout(() => W.burst(at.clone().add(V(0, 0.4, 0)), { color: 0xff7a2a, n: 24, speed: 0.5, up: 2.2, size: 0.1, gravity: -0.3, life: 1.8 }), 450);
  const near = mine || Math.hypot(G.player.pos.x - spot.x, G.player.pos.z - spot.z) < 8;
  if (near) {
    sfx.flare();
    if (W.insideCabin(G.player.pos.x, G.player.pos.z)) { // 화면 가장자리까지 따뜻한 빛이 한 번 번져요
      const el = document.createElement('div'); el.className = 'fire-flash'; document.body.appendChild(el);
      setTimeout(() => el.remove(), 1600);
    }
  }
}

async function burnAnimation() {
  const P = G.player, W = G.W;
  P.throw(); sfx.whoosh();
  const ball = new THREE.Mesh(ballGeo, ballMat), from = P.pos.clone().add(V(0.1, 0.9, 0)), to = W.fireAt.clone();
  ball.position.copy(from); G.scene.add(ball);
  send({ t: 'fx', kind: 'burn', d: {} });
  await tween(600, (k) => { ball.position.lerpVectors(from, to, k); ball.position.y += Math.sin(Math.PI * k) * 0.6; ball.rotation.x = k * 10; }, linear);
  G.scene.remove(ball);
  // 불꽃이 확 커지며 빨강, 주황, 금빛으로. 불티가 위로 날리고 종이는 재가 되어 사라짐(2초)
  flare(true);
  await wait(900);
  toast('비워낸 자리에 행복이 쌓이기를.', 2800); P.setExpr('smile', 1600); P.wave();
  G.burnReadyAt = Date.now() + COOLDOWN;
  setTimeout(() => G.refreshButton?.(), COOLDOWN + 100);
  // 연결이 끊겨도 태우기는 됨. 그동안 태운 종이는 액자 숫자에 세지 않음
  const r = await api('/burn', {});
  if (r.ok) { W.setBurned(r.burned); if (G.world) G.world.burned = r.burned; }
  await wait(1100);
}

// 불 바로 앞까지 가면 불티가 톡 튀어 묻고, 눈사람이 깜짝 놀라 콩콩 뛰며 뒤로 물러나요.
let scareCool = 0;
export function fireScare(dt) {
  const P = G.player, W = G.W; scareCool -= dt;
  if (!P || G.busy || G.seat || G.rise || scareCool > 0 || !W.insideCabin(P.pos.x, P.pos.z)) return;
  const f = W.fireAt;
  if (P.pos.x < f.x - 1.2 || Math.abs(P.pos.z - f.z) > 1.7) return;
  scareCool = 2.5; scare();
}
async function scare() {
  const P = G.player, W = G.W, f = W.fireAt;
  G.busy = true; G.autoPath = null;
  W.fire.boost = Math.max(W.fire.boost, 0.45);
  W.burst(f.clone().add(V(-0.25, 0.25, 0)), { color: 0xffa040, n: 18, speed: 1.4, up: 1.8, size: 0.1, gravity: -2.5, life: 0.8 });
  sfx.crack();
  await wait(200);
  // 몸에 불티가 묻음: 주황 불씨가 반짝, 눈은 동그랗게
  W.burst(P.pos.clone().add(V(0.15, 0.75, 0)), { color: 0xff7a2a, n: 14, speed: 0.7, up: 1.2, size: 0.09, gravity: -1.5, life: 0.7 });
  P.setExpr('wow', 2000); P.faceTo = Math.atan2(f.x - P.pos.x, f.z - P.pos.z); sfx.pop();
  send({ t: 'fx', kind: 'scare', d: {} });
  // 불을 바라본 채로 콩콩 뛰며 뒤로
  const from = P.pos.clone(), to = V(f.x - 3.0, 0, Math.max(f.z - 1.1, Math.min(f.z + 1.1, from.z)));
  P.jump();
  await tween(1000, (k) => {
    if (k > 0.4 && P.jumpT <= 0) P.jump(); // 콩, 콩
    P.pos.x = from.x + (to.x - from.x) * k; P.pos.z = from.z + (to.z - from.z) * k;
  }, linear);
  await wait(250);
  P.setExpr('sulk', 900); P.faceTo = Math.PI / 2;
  G.busy = false; G.refreshButton?.();
}
