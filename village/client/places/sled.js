// 🛷 7. 썰매장 · 썰매 타러 가기
// 줄을 따라 리프트 컨테이너에 타고 꼭대기로(올라가는 동안 화면을 끌어 마음대로 둘러봐요)
// → 썰매에 앉아 언덕을 크게 도는 얼음 레일로 슝. 속도내기를 너무 많이 누르면 붕 튕겨 나가요.
import * as THREE from 'three';
import { G, tween, wait, easeInOut, linear } from '../game.js';
import { send } from '../net.js';
import { toast, sfx } from '../ui.js';
import { sledLoop } from '../sound.js';
import { SLED, makeCabin, makeSled } from '../sledScene.js';
import { goTo, cam } from '../player.js';
import { begin, finish, V } from './common.js';

const LIFT_MS = 14000; // 높은 언덕이라 천천히 올라가며 마을을 둘러봐요
// 속도 막대 = 속도 / LIMIT. 그냥 타면 절반쯤, 가끔 누르면 노랑~주황, 쉬지 않고 연달아 20번쯤 누르면 끝에 닿아 튕겨 나가요.
const BOOST = 1.0, LIMIT = 22, CRUISE = 9;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export const sled = {
  key: 'sled',
  button() { return { label: '썰매 타러 가기', sub: '리프트를 타고 올라가요' }; },

  async start() {
    await begin('sled', {});
    const P = G.player;
    toast('줄을 따라 리프트까지 가요', 1800);
    for (const q of SLED.queue) { if (G.acting !== 'sled') return; await goTo(q.x, q.z); }
    send({ t: 'fx', kind: 'sled', d: {} });
    await lift(P, true);
    await railRide(P, true);
    cam.free = null;
    finish();
  },

  // 다른 사람 화면: 같은 장면을 그대로 재생(튕겨 나갔다는 소식이 오면 그 자리에서 튕겨 나감)
  onFx(peer, kind, d) {
    if (kind !== 'sled') return;
    if (d.p != null) { peer.sm.sledCrash = true; return; }
    peer.scripted = true; peer.sm.sledCrash = false;
    lift(peer.sm, false).then(() => railRide(peer.sm, false)).finally(() => { peer.scripted = false; });
  },
};

// 프레임마다 fn(dt)를 부르다가 fn이 true를 돌려주면 끝
const every = (fn) => new Promise((resolve) => { const W = G.W; const u = (dt) => { if (fn(Math.min(dt, 0.05))) { W.updaters.splice(W.updaters.indexOf(u), 1); resolve(); } }; W.updaters.push(u); });

// 1) 리프트: 컨테이너에 타서 꼭대기까지. 카메라는 화면을 끌어 마음대로 돌려 볼 수 있어요.
async function lift(sm, mine) {
  const W = G.W;
  if (mine) G.riding = true;
  const cabin = makeCabin(); G.scene.add(cabin);
  cabin.position.copy(W.sledCabinAt(0, 1)); cabin.rotation.y = SLED.liftYaw + Math.PI / 2;
  const inCabin = () => cabin.position.clone().add(V(0, 0.08, 0));
  if (mine) {
    cam.override = null; cam.free = { dist: 7, pitch: 0.4 };
    cam.yaw = SLED.liftYaw + Math.PI; cam.dragYaw = 0; cam.dragPitch = 0; // 처음엔 마을 쪽을 보며 출발
    sfx.door();
  }
  const from = sm.pos.clone();
  await tween(600, (k) => { sm.pos.lerpVectors(from, inCabin(), k); }, easeInOut);
  sm.heading = SLED.liftYaw + Math.PI; if (mine) sm.faceTo = undefined;
  if (mine) { sm.setExpr('smile', 1500); toast('화면을 끌어서 마을과 하늘을 둘러보세요', 2600); }
  await tween(LIFT_MS, (k) => {
    cabin.position.copy(W.sledCabinAt(k, 1)); cabin.rotation.z = Math.sin(k * 30) * 0.02;
    sm.pos.copy(inCabin());
  }, easeInOut);
  // 데크에 내려 출발대까지 걸어감
  const walk = async (to, ms) => { const a = sm.pos.clone(); sm.heading = Math.atan2(to.x - a.x, to.z - a.z); await tween(ms, (k) => { sm.pos.lerpVectors(a, to, k); sm.pos.y = a.y + (to.y - a.y) * k + Math.abs(Math.sin(k * Math.PI * 4)) * 0.08; }, linear); };
  await walk(SLED.top.clone(), 450);
  G.scene.remove(cabin);
  const t0 = SLED.curve.getTangentAt(0);
  await walk(SLED.start.clone().addScaledVector(t0, -0.6).setY(SLED.top.y), 1100);
}

// 2) 레일 타기: 비탈이 가파를수록 빨라지고, 오르막 둔덕에서는 살짝 느려져요. 굽은 곳에서는 썰매가 안쪽으로 기울어요.
async function railRide(sm, mine) {
  const W = G.W;
  const sledM = makeSled(); G.scene.add(sledM);
  sledM.rotation.order = 'YXZ';
  const place = (u, roll = 0) => {
    const p = SLED.curve.getPointAt(u), t = SLED.curve.getTangentAt(u);
    sledM.position.copy(p).add(V(0, 0.03, 0)); sledM.rotation.set(Math.asin(clamp(-t.y, -1, 1)), Math.atan2(t.x, t.z), roll); // 내리막이면 앞코가 숙여짐
    sm.pos.copy(p).add(V(0, 0.12, 0)); sm.heading = Math.atan2(t.x, t.z);
    return { p, t };
  };
  place(0);
  if (mine) { cam.free = { dist: 5.2, pitch: 0.42, follow: sm.heading }; toast('출발!', 1200); sm.setExpr('wow', 1200); }
  await wait(700);
  let s = 0, v = 1.6, sprayT = 0, crashed = false, roll = 0;
  const loop = mine ? sledLoop() : null;
  const hud = mine ? sledHud(() => {
    if (crashed || s / SLED.length > 0.93) return;
    v += BOOST; sfx.crunch(); sm.jump();
    W.burst(sm.pos.clone().add(V(0, 0.1, 0)), { color: 0xffffff, n: 8, speed: 1.2, up: 1, size: 0.08, gravity: -3, life: 0.5 });
  }) : null;
  if (mine) { sfx.whoosh(); sm.setExpr('smile'); toast('속도내기로 빨라져요. 너무 많이 누르면 튕겨 나가요!', 2600); }
  await every((dt) => {
    const u = Math.min(1, s / SLED.length), t = SLED.curve.getTangentAt(u);
    v += (-t.y * 9.8 * 0.36 - 0.12 - v * 0.02) * dt;
    if (v > CRUISE) v -= (v - CRUISE) * 0.3 * dt; // 속도내기로 낸 속도는 천천히 줄어요
    if (u > 0.94) v -= Math.max(0, v - 2) * 2.2 * dt + 0.6 * dt; // 끝에서 눈 둔덕으로 부드럽게 멈춤
    v = Math.max(u < 0.98 ? 1.4 : 0, v);
    if ((mine && v >= LIMIT) || (!mine && sm.sledCrash)) { crashed = true; return true; }
    s += v * dt;
    // 굽은 정도 × 속도만큼 안쪽으로 기울기
    const u2 = Math.min(1, u + 0.01), t2 = SLED.curve.getTangentAt(u2), turn = t.x * t2.z - t.z * t2.x;
    roll += (clamp(turn * v * 6, -0.45, 0.45) - roll) * Math.min(1, dt * 5);
    const { p } = place(Math.min(1, s / SLED.length), roll);
    const danger = clamp((v / LIMIT - 0.8) / 0.2, 0, 1);
    sledM.rotation.z += (Math.random() - 0.5) * danger * 0.14; sm.pos.x += (Math.random() - 0.5) * danger * 0.05; // 너무 빠르면 덜컹덜컹
    if (mine) { hud.set(v / LIMIT); if (danger > 0.3 && sm.expr !== 'wow') sm.setExpr('wow', 600); cam.free.follow = Math.atan2(t.x, t.z); }
    loop?.set(v);
    sprayT -= dt;
    if (sprayT <= 0 && v > 3) { sprayT = Math.max(0.05, 0.5 / v); W.burst(p.clone().add(V(0, 0.1, 0)), { color: 0xffffff, n: 4, speed: 0.6, up: 0.8, size: 0.07, gravity: -3, life: 0.5 }); }
    return s >= SLED.length || (u > 0.98 && v <= 0.05);
  });
  loop?.stop(); hud?.close();
  if (crashed) {
    if (mine) send({ t: 'fx', kind: 'sled', d: { p: 1 } });
    const u = Math.min(1, s / SLED.length), t = SLED.curve.getTangentAt(u);
    await flyOff(sm, sledM, SLED.curve.getPointAt(u), new THREE.Vector2(t.x, t.z).normalize().multiplyScalar(v), Math.atan2(t.x, t.z), mine);
    return;
  }
  // 썰매에서 폴짝 내려 기뻐함
  const end = sm.pos.clone(), off = new THREE.Vector3().crossVectors(SLED.curve.getTangentAt(1), V(0, 1, 0)).normalize().multiplyScalar(1.05);
  const land = end.clone().add(off); land.y = G.standY(land.x, land.z);
  if (mine) { cam.free = null; cam.override = { pos: land.clone().add(off.clone().multiplyScalar(2.6)).add(V(0, 1.6, 0)), look: land.clone().add(V(0, 0.6, 0)) }; }
  await tween(500, (k) => { sm.pos.lerpVectors(end, land, k); sm.pos.y += Math.sin(Math.PI * k) * 0.5; }, linear);
  sm.heading = Math.atan2(off.x, off.z);
  if (mine) { G.riding = false; sm.setExpr('smile', 2200); sfx.chime(); toast('슝! 또 타고 싶어요', 2000); }
  sm.jump(); W.burst(land.clone().add(V(0, 0.2, 0)), { color: 0xffffff, n: 14, speed: 1, up: 1.4, size: 0.1 });
  await wait(700); sm.wave?.();
  await wait(600);
  G.scene.remove(sledM);
}

// 속도 막대 + 속도내기 버튼. 스페이스바로도 속도를 내요.
function sledHud(boost) {
  const el = document.createElement('div'); el.className = 'sled-hud';
  el.innerHTML = `<div class="speed" aria-hidden="true"><i></i><b></b></div>
    <div class="row"><button type="button" class="kick"><span>💨</span>속도내기</button></div>`;
  document.body.appendChild(el);
  const bar = el.querySelector('.speed i'), btn = el.querySelector('.kick'), wrap = el.querySelector('.speed');
  const kick = (e) => { e.preventDefault(); boost(); btn.classList.remove('pop'); void btn.offsetWidth; btn.classList.add('pop'); };
  btn.addEventListener('pointerdown', kick);
  const key = (e) => { if (e.code === 'Space' && !e.repeat) kick(e); };
  addEventListener('keydown', key);
  return {
    set(k) { const c = Math.min(1, k); bar.style.width = (c * 100).toFixed(1) + '%'; wrap.classList.toggle('hot', c > 0.8); },
    close() { removeEventListener('keydown', key); el.remove(); },
  };
}

// 너무 빨라서 썰매에서 붕 튕겨 나가 눈밭에 폭 박힘 → 툭툭 털고 아쉬운 콩콩
async function flyOff(sm, sledM, p0, vel2, h, mine) {
  const W = G.W, dir = V(vel2.x, 0, vel2.y).normalize(), side = V(dir.z, 0, -dir.x).multiplyScalar(Math.random() < 0.5 ? 1 : -1);
  const vel = dir.clone().multiplyScalar(vel2.length() * 0.35).addScaledVector(side, 2.5).add(V(0, 6, 0));
  const sv = dir.clone().multiplyScalar(vel2.length() * 0.3).addScaledVector(side, -1.5).add(V(0, 3, 0));
  const pos = p0.clone().add(V(0, 0.15, 0)), sp = p0.clone();
  sm.setExpr('wow', 3000);
  if (mine) { sfx.pop(); toast('앗! 너무 빨라서 튕겨 나갔어요', 2400); cam.free = null; cam.override = { pos: p0.clone().addScaledVector(dir, -5).add(V(0, 6, 0)), look: p0.clone().addScaledVector(dir, 3) }; }
  let landed = false, sLanded = false, spin = 0;
  const lim = (q) => { const d = Math.hypot(q.x, q.z); if (d > 48) { q.x *= 48 / d; q.z *= 48 / d; } return q; }; // 마을 밖으로는 안 날아가요
  const pp = new THREE.Vector3();
  await every((dt) => {
    if (!landed) {
      pp.copy(pos); vel.y -= 9.8 * dt; pos.addScaledVector(vel, dt); lim(pos); spin += dt * 9;
      sm.pos.copy(pos); sm.root.rotation.x = spin; sm.heading += dt * 4;
      const gy = G.standY(pos.x, pos.z);
      if (vel.y < 0 && pos.y <= gy) { landed = true; pos.y = gy; sm.pos.copy(pos); sm.root.rotation.x = 0; W.burst(pos.clone().add(V(0, 0.2, 0)), { color: 0xffffff, n: 26, speed: 2, up: 2, size: 0.12 }); if (mine) sfx.crunch(); }
    }
    if (!sLanded) {
      pp.copy(sp); sv.y -= 9.8 * dt; sp.addScaledVector(sv, dt); lim(sp); sledM.position.copy(sp); sledM.rotation.x += dt * 7; sledM.rotation.z += dt * 3;
      const gy = G.standY(sp.x, sp.z); if (sv.y < 0 && sp.y <= gy + 0.05) { sLanded = true; sp.y = gy + 0.05; sledM.position.copy(sp); sledM.rotation.set(0.2, h, 2.8); }
    }
    if (mine) cam.override.look.lerp(pos, Math.min(1, dt * 4));
    return landed && sLanded;
  });
  sm.shrink = 0.6; await tween(500, (k) => { sm.shrink = 0.6 + 0.4 * k; }, easeInOut); sm.shrink = 1;
  sm.heading = Math.atan2(dir.x, dir.z); sm.setExpr('sulk', 2600);
  if (mine) { cam.override = { pos: pos.clone().addScaledVector(dir, 3.2).add(V(0, 1.8, 0)), look: pos.clone().add(V(0, 0.7, 0)) }; sm.faceTo = undefined; sfx.sad?.(); G.riding = false; }
  for (let i = 0; i < 3; i++) { sm.jump(); await wait(560); }
  if (mine) toast('속도내기는 조금씩만 눌러 보세요. 다시 타러 가요!', 2400);
  await wait(500);
  G.scene.remove(sledM);
}
