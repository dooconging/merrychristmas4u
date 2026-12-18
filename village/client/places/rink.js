// 🎣 8. 반짝 호수 · 남쪽은 얼음 낚시터(rink), 북쪽은 얼음 썰매장(skate). 가운데 울타리로 나뉘어 있어요
// 낚시: 양동이를 들고 얼음 위 마음에 드는 곳으로 가서 → 얼음을 콩콩 깨서 구멍을 내고 → 찌가 쏙 들어가면(입질) → 움직이는 표시가 초록 칸에 올 때 낚아채기!
// 썰매: 얼음판 위를 미끄러지며 마음대로 돌아다녀요. 다른 사람 썰매에 쿵 부딪히면 서로 튕겨 나가요.
import * as THREE from 'three';
import { G, tween, wait, easeInOut } from '../game.js';
import { send } from '../net.js';
import { toast, sfx, openModal, closeModal } from '../ui.js';
import { sledLoop } from '../sound.js';
import { PLACES, RINK, FISH } from '../../shared/rules.js';
const FISH_Z = RINK.z + 0.55, SLED_Z = RINK.z - 0.5; // 울타리에서 이만큼 떨어진 곳까지만(낚시는 남쪽, 썰매는 북쪽)
import { HOLE, ICE_Y, rinkK, makeCatch, makeBucket } from '../rinkScene.js';
import { makeSled } from '../sledScene.js';
import { cam, goTo, steerInput, setYawBehind } from '../player.js';
import { begin, finish, V } from './common.js';
import { recordCatch, dexStrip, openDex } from '../dex.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const SPOT = PLACES.rink;
const BREAK_HITS = 7;

// 내 낚시 기록과 물고기 도감은 dex.js(이 기기에만 저장)

function pickFish() {
  const tot = FISH.reduce((s, f) => s + f.w, 0); let r = Math.random() * tot;
  for (let i = 0; i < FISH.length; i++) { r -= FISH[i].w; if (r <= 0) return i; }
  return 0;
}

// 화면 아래 낚시 판: 안내 글, 깨기 막대 / 타이밍 막대, 큰 버튼 하나
function fishHud() {
  const el = document.createElement('div'); el.className = 'fish-hud';
  el.innerHTML = `<p class="msg"></p><div class="gauge" aria-hidden="true"><i class="zone"></i><i class="fill"></i><i class="mark"></i></div>
    <div class="row"><button type="button" class="big"><span class="lb"></span></button><button type="button" class="stop">치우기</button></div>`;
  document.body.appendChild(el);
  const $ = (s) => el.querySelector(s);
  let onPress = null, onStop = null;
  const press = (e) => { e.preventDefault(); if (!onPress) return; const b = $('.big'); b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); onPress(); };
  $('.big').addEventListener('pointerdown', press);
  $('.stop').addEventListener('click', () => onStop?.());
  const key = (e) => { if (e.code === 'Space' && !e.repeat) press(e); if (e.key === 'Escape') onStop?.(); };
  addEventListener('keydown', key);
  return {
    msg(t) { $('.msg').innerHTML = t; },
    button(label, fn, cls = '') { $('.lb').textContent = label; $('.big').className = 'big ' + cls; onPress = fn; },
    mode(m) { el.dataset.mode = m; }, // break | wait | bite
    fill(k) { $('.fill').style.width = (clamp(k, 0, 1) * 100).toFixed(1) + '%'; },
    zone(a, w) { const z = $('.zone'); z.style.left = a * 100 + '%'; z.style.width = w * 100 + '%'; },
    mark(k) { $('.mark').style.left = (k * 100).toFixed(2) + '%'; },
    flash(c) { const g = $('.gauge'); g.classList.remove('hit', 'miss'); void g.offsetWidth; g.classList.add(c); },
    onStop(fn) { onStop = fn; },
    close() { removeEventListener('keydown', key); el.remove(); },
  };
}

// 낚싯대: 눈사람 오른손 쪽에서 구멍 위로 뻗은 대 + 줄 + 빨간·흰 찌
function makeRod(P, H) {
  const g = new THREE.Group(); G.scene.add(g);
  const f = V(Math.sin(H.face), 0, Math.cos(H.face)), side = V(-f.z, 0, f.x);
  const base = V(P.pos.x, P.pos.y + 0.5, P.pos.z).addScaledVector(side, -0.3).addScaledVector(f, 0.2);
  const rod = new THREE.Group(); rod.position.copy(base); g.add(rod);
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.025, 1.3, 8), new THREE.MeshStandardMaterial({ color: 0x8a5a33, roughness: 0.6 }));
  stick.position.y = 0.65; rod.add(stick);
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.25, 10), new THREE.MeshStandardMaterial({ color: 0x2b2f36 })); grip.position.y = 0.12; rod.add(grip);
  const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 12), new THREE.MeshStandardMaterial({ color: 0xc8373d, metalness: 0.3 })); reel.rotation.z = Math.PI / 2; reel.position.set(0.04, 0.3, 0); rod.add(reel);
  const dirDown = f.clone().multiplyScalar(0.66).add(V(0, 0.6, 0)).normalize(), dirUp = f.clone().multiplyScalar(0.35).add(V(0, 0.94, 0)).normalize();
  const qDown = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dirDown), qUp = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dirUp);
  rod.quaternion.copy(qDown); // 구멍 쪽으로 기울임
  const tip = new THREE.Object3D(); tip.position.y = 1.3; rod.add(tip);
  const bob = new THREE.Group(); g.add(bob);
  const bw = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 8, 0, 7, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xc8373d })); bob.add(bw);
  const br = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 8, 0, 7, Math.PI / 2, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xffffff })); bob.add(br);
  bob.position.set(H.x, ICE_Y + 0.05, H.z);
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(), V()]), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 })); line.frustumCulled = false; g.add(line);
  const tw = V();
  let dip = 0, t = 0, lift = 0, lk = 0;
  return {
    g, rod, bob,
    get dip() { return dip; }, set dip(v) { dip = v; }, get lift() { return lift; }, set lift(v) { lift = v; },
    update(dt) {
      t += dt;
      lk += (lift - lk) * Math.min(1, dt * 14); rod.quaternion.slerpQuaternions(qDown, qUp, lk);
      bob.position.y = ICE_Y + 0.05 + Math.sin(t * 2.2) * 0.012 - dip * 0.09 + lk * 0.35;
      tip.getWorldPosition(tw);
      line.geometry.setFromPoints([tw, bob.position.clone().add(V(0, 0.05, 0))]);
    },
    dispose() { G.scene.remove(g); g.traverse((o) => { o.geometry?.dispose?.(); }); },
  };
}

export const rink = {
  key: 'rink',
  button() { return { label: '얼음 낚시', sub: '얼음을 깨고 물고기를 낚아요', alt2: { label: '물고기 도감' } }; },
  alt2() { openDex(); },

  // ── 🎣 얼음 낚시: 양동이를 들고 얼음 위를 걷다가 → 마음에 드는 곳에서 얼음 깨기 → 낚은 물고기는 양동이에 쏙
  async start() {
    await begin('rink', { x: SPOT.x, z: SPOT.z, face: HOLE.face });
    if (G.acting !== 'rink') return;
    const P = G.player;
    setYawBehind();
    const hud = fishHud();
    let done = false, rod = null, fishM = null, hole = null, carry = true, t = 0, last = performance.now(), raf = 0, newKinds = 0;
    // 양동이: 처음엔 오른손에 들고 다녀요
    const bucket = makeBucket(); bucket.scale.setScalar(0.001); G.scene.add(bucket);
    const mitt = V(), prevPos = P.pos.clone();
    let pop = 0;
    // 얼음 깰 자리 미리보기(눈사람 앞 바닥의 동그라미)
    const mark = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.4, 32), new THREE.MeshBasicMaterial({ color: 0xa7b6ff, transparent: true, opacity: 0.85, depthWrite: false }));
    mark.rotation.x = -Math.PI / 2; mark.renderOrder = 5; G.scene.add(mark);
    const ahead = () => ({ x: P.pos.x + Math.sin(P.heading) * 1.0, z: P.pos.z + Math.cos(P.heading) * 1.0 });
    const spotOk = (h) => {
      if (rinkK(h.x, h.z) > 0.88 || rinkK(P.pos.x, P.pos.z) > 0.92) return '얼음 가운데 쪽으로 조금 더 들어가요';
      if (h.z < FISH_Z + 0.4) return '울타리 너머는 썰매장이에요. 낚시터 쪽으로 조금 와요';
      for (const o of G.W.holes) if (o !== hole && Math.hypot(o.x - h.x, o.z - h.z) < 1.4) return '여기엔 벌써 구멍이 있어요. 조금 옆으로 가 봐요';
      return '';
    };
    const loop = () => {
      if (done) return;
      const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
      pop = Math.min(1, pop + dt * 4); const ps = pop < 1 ? 1 + Math.sin(pop * Math.PI) * 0.2 : 1;
      if (carry) { // 손에 매달려 걸음마다 살랑
        P.armR.updateWorldMatrix(true, false); P.armR.localToWorld(mitt.set(0, 0.28, 0));
        const moved = Math.hypot(P.pos.x - prevPos.x, P.pos.z - prevPos.z) / Math.max(dt, 1e-3);
        bucket.position.set(mitt.x, mitt.y - 0.36, mitt.z); bucket.rotation.set(Math.sin(t * 9) * 0.1 * Math.min(1, moved / 2), P.heading, 0);
        bucket.scale.setScalar(Math.max(0.001, pop * ps) * 0.85);
        const h = ahead(), bad = spotOk(h); mark.visible = true; mark.position.set(h.x, ICE_Y + 0.02, h.z);
        mark.material.color.set(bad ? 0xc8cfe6 : 0xa7b6ff); mark.material.opacity = bad ? 0.45 : 0.75 + Math.sin(t * 5) * 0.2;
      } else mark.visible = false;
      prevPos.copy(P.pos);
      bucket.wiggle(t); rod?.update(dt);
      raf = requestAnimationFrame(loop);
    };
    loop(); sfx.tap();
    // 치우기: 낚싯대·찌·줄, 들고 있던 물고기, 양동이(담긴 물고기까지)를 정리하고 구멍도 금방 다시 얼어요
    const end = () => {
      if (done) return; done = true; hud.close(); cancelAnimationFrame(raf);
      G.freeWalk = null; G.steer = false; document.body.classList.remove('steering');
      G.scene.remove(mark);
      if (rod) { const r = rod; tween(260, (k) => r.g.scale.setScalar(Math.max(0.001, 1 - k))).then(() => r.dispose()); }
      if (fishM) { G.scene.remove(fishM); fishM = null; }
      const s0 = bucket.scale.x; tween(320, (k) => bucket.scale.setScalar(Math.max(0.001, s0 * (1 - k)))).then(() => G.scene.remove(bucket));
      sfx.rustle();
      if (hole) { hole.refreeze(2.5); send({ t: 'fx', kind: 'fish', d: { x: 3 } }); }
      toast(newKinds ? '낚시 용품을 치웠어요. 새로 만난 물고기는 도감에서 다시 볼 수 있어요' : '낚시 용품을 깨끗이 치웠어요', newKinds ? 2600 : 1600);
      finish();
    };
    hud.onStop(end);
    // 1) 자리 고르기: 양동이를 들고 얼음 위를 자유롭게 걸어요
    let lim = Math.max(0.9, rinkK(P.pos.x, P.pos.z));
    G.freeWalk = { clamp(p) {
      if (p.z < FISH_Z) p.z = FISH_Z; // 낚시터(남쪽) 안에서만
      const k = rinkK(p.x, p.z); if (k <= lim) { lim = Math.max(0.9, k); return; } const sc = lim / k; p.x = RINK.x + (p.x - RINK.x) * sc; p.z = RINK.z + (p.z - RINK.z) * sc;
    } };
    G.steer = true; document.body.classList.add('steering');
    hud.mode('walk'); hud.msg('<b>양동이를 들고</b> 얼음 위 마음에 드는 곳으로 가요');
    const chosen = await new Promise((res) => {
      hud.button('여기서 얼음 깨기', () => { const h = ahead(), bad = spotOk(h); if (bad) { toast(bad, 1800); sfx.tap(); return; } res({ ...h, face: P.heading }); });
      hud.onStop(() => { end(); res(null); });
    });
    if (!chosen || done) return;
    hud.onStop(end);
    G.freeWalk = null; G.steer = false; document.body.classList.remove('steering');
    // 양동이를 옆에 내려놓아요
    carry = false;
    const f = V(Math.sin(chosen.face), 0, Math.cos(chosen.face)), side = V(-f.z, 0, f.x);
    { const a = bucket.position.clone(), b = V(P.pos.x, ICE_Y, P.pos.z).addScaledVector(side, 0.72).addScaledVector(f, -0.15);
      const r0 = bucket.rotation.y; bucket.scale.setScalar(0.85);
      await tween(380, (k) => { bucket.position.lerpVectors(a, b, k).add(V(0, Math.sin(k * Math.PI) * 0.15, 0)); bucket.rotation.set(0, r0 + k * 0.6, 0); }, easeInOut);
      sfx.plop(); }
    const hp = V(chosen.x, ICE_Y, chosen.z);
    hole = G.W.makeHole(chosen.x, chosen.z); hole.face = chosen.face;
    // 옆에서 비스듬히: 눈사람과 얼음 구멍, 양동이가 함께 보이게
    cam.override = { pos: hp.clone().addScaledVector(side, 2.7).addScaledVector(f, 0.9).add(V(0, 2.0, 0)), look: P.pos.clone().setY(0).lerp(hp, 0.6).add(V(0, 0.45, 0)) };
    // 2) 얼음 깨기
    hud.mode('break'); hud.msg('<b>얼음 깨기</b> · 버튼을 콩콩 눌러 얼음에 구멍을 내요'); hud.fill(0);
    let hits = 0;
    await new Promise((res) => {
      hud.button('얼음 깨기', () => {
        if (hits >= BREAK_HITS) return;
        hits++; const k = hits / BREAK_HITS;
        sfx.crack(); P.jump?.(); G.W.burst(hp.clone().add(V(0, 0.08, 0)), { color: 0xe6f6ff, n: 14, speed: 1.4, up: 1.6, life: 0.6, size: 0.1, gravity: -6 });
        hole.set(Math.min(1, k)); hud.fill(k);
        if (hits >= BREAK_HITS) {
          sfx.splash(); hole.set(2); G.W.burst(hp.clone().add(V(0, 0.05, 0)), { color: 0x9fd2ee, n: 24, speed: 1.2, up: 2.2, life: 0.8, size: 0.12, gravity: -7 });
          P.setExpr('wow', 1400); toast('퐁! 구멍이 뚫렸어요', 1400);
          send({ t: 'fx', kind: 'fish', d: { x: 1, sx: Math.round(hp.x * 100) / 100, sz: Math.round(hp.z * 100) / 100 } });
          setTimeout(res, 700);
        }
      });
      hud.onStop(() => { end(); res(); });
    });
    if (done) return;
    hud.onStop(end);
    // 3) 낚시: 기다림 → 입질 → 타이밍 맞춰 낚아채기 (몇 번이고 다시)
    rod = makeRod(P, hole);
    while (!done) {
      const res = await oneCast(P, rod, hud, () => done);
      if (done) break;
      if (res.fish < 0) continue;
      // 낚음!
      const F = FISH[res.fish], cm = F.max ? Math.round(F.min + (F.max - F.min) * (0.35 + 0.65 * res.q * Math.random())) : 0;
      fishM = makeCatch(F); fishM.position.copy(hp); G.scene.add(fishM);
      sfx.splash(); P.setExpr('wow', 1500); send({ t: 'fx', kind: 'fish', d: { x: 2, id: res.fish, p: cm } });
      const to = V(P.pos.x, P.pos.y + 1.6, P.pos.z).addScaledVector(f, 0.45);
      await tween(800, (k) => { fishM.position.lerpVectors(hp, to, k).add(V(0, Math.sin(k * Math.PI) * 1.2, 0)); fishM.rotation.set(Math.sin(k * 20) * 0.6, k * 9, Math.PI / 2 * k); }, easeInOut);
      const t0 = performance.now(), wig = () => { if (!fishM || done) return; const k = (performance.now() - t0) / 1000; fishM.rotation.set(Math.sin(k * 14) * 0.5, chosen.face + Math.PI / 2, Math.PI / 2); fishM.position.y = to.y + Math.sin(k * 6) * 0.04; requestAnimationFrame(wig); };
      if (F.name !== '낡은 장화') wig();
      if (F.name === '별빛 물고기' || F.name === '황금 잉어') { sfx.sparkle(); G.W.burst(to, { color: F.color, n: 30, speed: 1.8, up: 1.5, life: 1.2, size: 0.13, gravity: -1 }); }
      else if (F.name === '낡은 장화') sfx.sad(); else sfx.ding();
      P.setExpr(F.name === '낡은 장화' ? 'sulk' : 'smile', 2400);
      // 기록
      const rec = recordCatch(F, cm); if (rec.isNew) newKinds++;
      hud.mode('result');
      const again = await resultCard(F, cm, rec);
      // 양동이에 쏙: 포물선을 그리며 날아가 양동이 안에 머리를 내밀고 담겨요
      if (fishM) {
        const fm = fishM; fishM = null;
        const a = fm.position.clone(), b = bucket.position.clone().add(V(0, 0.45, 0));
        await tween(520, (k) => { fm.position.lerpVectors(a, b, k).add(V(0, Math.sin(k * Math.PI) * 0.6, 0)); fm.rotation.set(-k * 1.4, chosen.face + k * 3, Math.PI / 2 * (1 - k)); fm.scale.setScalar(1 - k * 0.25); });
        G.scene.remove(fm);
        if (!done) { bucket.addFish(F); sfx.plop(); G.W.burst(bucket.position.clone().add(V(0, 0.35, 0)), { color: 0x9fd2ee, n: 10, speed: 0.8, up: 1.4, life: 0.5, size: 0.07, gravity: -6 }); }
      }
      if (!again) { await wait(480); break; }
    }
    end();
  },

  onFx(peer, kind, d) {
    if (kind === 'fish') {
      if (d.x === 1) { peer.fishHole?.dispose(); const h = G.W.makeHole(d.sx ?? HOLE.x, d.sz ?? HOLE.z); h.set(2); h.refreeze(300); peer.fishHole = h; return; } // 다른 사람이 고른 자리에 구멍
      if (d.x === 3) { if (peer.fishHole) { peer.fishHole.refreeze(2.5); peer.fishHole = null; } return; } // 다른 사람이 치움
      if (d.x === 2 && FISH[d.id]) { // 다른 사람이 낚은 물고기가 머리 위로 폴짝
        const F = FISH[d.id], m = makeCatch(F), sm = peer.sm; G.scene.add(m); sm.setExpr(F.name === '낡은 장화' ? 'sulk' : 'wow', 2000);
        const t0 = performance.now(), go = () => { const k = (performance.now() - t0) / 2600; if (k >= 1) { G.scene.remove(m); return; } m.position.set(sm.pos.x, sm.pos.y + 1.7 + Math.sin(Math.min(1, k * 3) * Math.PI / 2) * 0.3, sm.pos.z); m.rotation.set(Math.sin(k * 30) * 0.4, k * 6, Math.PI / 2); m.scale.setScalar(Math.min(1, k * 6) * (k > 0.85 ? (1 - k) / 0.15 : 1)); requestAnimationFrame(go); };
        go(); if (F.name === '별빛 물고기' || F.name === '황금 잉어') G.W.burst(V(sm.pos.x, sm.pos.y + 1.8, sm.pos.z), { color: F.color, n: 20, speed: 1.4 });
      }
    }
    if (kind === 'icesled') { // 다른 사람이 썰매에 올라탐/내림
      if (d.p === 1 && !peer.iceSled) { peer.iceSled = makeSled(); peer.iceSled.scale.setScalar(1.75); peer.iceSled.position.set(0, -0.06, -0.05); peer.sm.root.add(peer.iceSled); }
      if (d.p === 0 && peer.iceSled) { peer.sm.root.remove(peer.iceSled); peer.iceSled = null; }
    }
    if (kind === 'bump') { // 누군가 부딪힘: 그 자리에 눈가루, 내가 맞았으면 튕겨 나감
      G.W.burst(V(d.x, ICE_Y + 0.3, d.z), { color: 0xffffff, n: 16, speed: 2, up: 1.2, life: 0.6, size: 0.12 });
      if (me.sledding && Math.hypot(G.player.pos.x - d.x, G.player.pos.z - d.z) < 2.4) me.hit = { x: d.sx || 0, z: d.sz || 0 };
    }
  },
};

const me = { sledding: false, hit: null };

// ⛸️ 쌩쌩 얼음 썰매장: 호수 북쪽 길. 썰매에 올라 방향을 틀고 밀어서 달려요
const SKATE = PLACES.skate;
export const skate = {
  key: 'skate',
  button() { return { label: '얼음 썰매 타기', sub: '방향을 틀고 밀어서 쌩쌩 달려요' }; },
  async start() {
    await begin('skate', {});
    await goTo(SKATE.x - 2.4, Math.min(SKATE.z, SLED_Z - 1), -Math.PI / 2); // 썰매장 안쪽(서쪽)을 보고 서요
    if (G.acting !== 'skate') return;
    await iceSled(G.player, 'skate');
    finish();
  },
};

// 한 번 던지기: 기다리다 입질이 오면 타이밍 맞춰 누르기. { fish: 번호 | -1, q: 정확도 0~1, early }
async function oneCast(P, rod, hud, isDone) {
  hud.mode('wait'); hud.msg('찌를 지켜봐요… <b>쏙 들어가면</b> 낚아채기!'); hud.fill(0); hud.mark(-1);
  rod.dip = 0; rod.lift = 0;
  let early = false;
  hud.button('낚아채기', () => { early = true; });
  const waitMs = 1600 + Math.random() * 3600, t0 = performance.now();
  // 기다리는 동안 찌가 살짝살짝 톡톡(헛입질)
  while (performance.now() - t0 < waitMs) {
    if (isDone()) return { fish: -1 };
    if (early) { sfx.tap(); rod.lift = 1; await wait(250); rod.lift = 0; hud.msg('앗, 너무 일찍 당겼어요! 물고기가 놀랐어요… 다시 기다려요'); await wait(1300); return { fish: -1, early: true }; }
    rod.dip = Math.random() < 0.02 ? 0.4 : rod.dip * 0.9;
    await wait(50);
  }
  // 입질!
  const idx = pickFish(), F = FISH[idx];
  rod.dip = 1; sfx.plop(); P.setExpr('wow', 900);
  hud.mode('bite'); hud.msg(`<b>입질이에요!</b> 표시가 초록 칸에 올 때 누르세요`);
  const zw = F.zone, za = 0.12 + Math.random() * (0.76 - zw); hud.zone(za, zw);
  const period = 1500 - (0.26 - zw) * 3200; // 귀한 물고기일수록 칸이 좁고 표시가 빨라요
  const tb = performance.now();
  let res = null;
  hud.button('낚아채기!', () => {
    if (res) return;
    const ph = ((performance.now() - tb) / period) % 1, m = ph < 0.5 ? ph * 2 : 2 - ph * 2;
    if (m >= za && m <= za + zw) { const q = 1 - Math.abs(m - (za + zw / 2)) / (zw / 2); res = { fish: idx, q }; hud.flash('hit'); }
    else { res = { fish: -1 }; hud.flash('miss'); }
  }, 'hot');
  while (!res) {
    if (isDone()) return { fish: -1 };
    const ph = ((performance.now() - tb) / period) % 1; hud.mark(ph < 0.5 ? ph * 2 : 2 - ph * 2);
    rod.dip = 0.7 + Math.sin(performance.now() / 70) * 0.3;
    if (performance.now() - tb > period * 3.2) res = { fish: -1, gone: true };
    await wait(16);
  }
  rod.dip = 0; rod.lift = 1; setTimeout(() => (rod.lift = 0), 600);
  if (res.fish < 0) {
    sfx.sad(); P.setExpr('sulk', 1400);
    hud.msg(res.gone ? '물고기가 미끼만 먹고 가 버렸어요… 다시 기다려요' : '아깝다! 물고기가 도망갔어요… 다시 기다려요');
    await wait(1500);
  }
  return res;
}

function resultCard(F, cm, { log, isNew, isBest, kindBest }) {
  return new Promise((res) => {
    const boot = F.name === '낡은 장화', got = FISH.filter((f) => log.dex[f.name]).length;
    const s = openModal(`<div class="fish-card">
      <div class="big-emoji">${F.emoji}</div>
      <h2>${boot ? '어라? 낡은 장화를 낚았어요' : `${F.name}를 낚았어요!`}</h2>
      ${cm ? `<p class="size"><b>${cm}</b>cm ${isBest ? '<span class="best">내 최고 기록!</span>' : kindBest && !isNew ? `<span class="best">${F.name} 최고 기록!</span>` : ''}</p>` : '<p class="size">물고기는 아니지만… 추억이에요</p>'}
      ${isNew ? `<p class="dex-new"><span>도감에 새로 올렸어요</span><b>${got}/${FISH.length}</b></p>` : ''}
      ${dexStrip(log, isNew ? F.name : null)}
      <p class="log">지금까지 ${log.count}마리${log.best ? ` · 최고 ${log.best.name} ${log.best.cm}cm` : ''}</p>
      <div class="btns"><button type="button" class="btn btn-primary again">한 번 더 낚기</button><button type="button" class="btn btn-ghost quit">치우기</button></div>
    </div>`, { center: true, onClose: () => res(false) });
    s.querySelector('.again').addEventListener('click', () => { closeModal(true); res(true); });
    s.querySelector('.quit').addEventListener('click', () => { closeModal(true); res(false); });
  });
}

// 얼음 썰매: 방향키·패드로 방향을 틀고, 💨 밀기로 앞으로 쭉. 얼음이라 옆으로 스르르 미끄러져요.
async function iceSled(P, place) {
  const sledM = makeSled(); sledM.scale.setScalar(1.75); sledM.position.set(0, -0.06, -0.05); P.root.add(sledM); // 눈사람이 쏙 앉을 만큼 큰 썰매
  send({ t: 'fx', kind: 'icesled', d: { p: 1 } });
  me.sledding = true; me.hit = null;
  G.steer = true; document.body.classList.add('steering');
  toast('방향키(패드)로 방향을 틀고, 💨 밀기로 쭉! 다른 썰매에 부딪혀 봐요', 3200);
  const vel = new THREE.Vector2(0, 0);
  let heading = P.heading, stop = false, wob = 0;
  cam.free = { dist: 6.2, pitch: 0.55, follow: heading };
  const el = document.createElement('div'); el.className = 'sled-hud ice';
  el.innerHTML = `<div class="speed" aria-hidden="true"><i></i><b></b></div>
    <div class="row"><button type="button" class="kick">밀기</button><button type="button" class="stop">내리기</button></div>`;
  document.body.appendChild(el);
  const bar = el.querySelector('.speed i'), btn = el.querySelector('.kick');
  const push = (e) => { e?.preventDefault(); const f = new THREE.Vector2(Math.sin(heading), Math.cos(heading)); vel.addScaledVector(f, 2.4); if (vel.length() > 8) vel.setLength(8); sfx.whoosh(); P.setExpr('smile', 700); btn.classList.remove('pop'); void btn.offsetWidth; btn.classList.add('pop'); };
  btn.addEventListener('pointerdown', push);
  el.querySelector('.stop').addEventListener('click', () => (stop = true));
  const key = (e) => { if (e.code === 'Space' && !e.repeat) push(e); if (e.key === 'Escape') stop = true; };
  addEventListener('keydown', key);
  const snd = sledLoop();
  const cool = new Map();
  let last = performance.now(), ping = performance.now();
  while (!stop && G.acting === place) {
    await new Promise((r) => requestAnimationFrame(r));
    const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (now - ping > 3000) { ping = now; send({ t: 'fx', kind: 'icesled', d: { p: 1 } }); } // 늦게 들어온 사람에게도 썰매가 보이게
    const { ix, iy } = steerInput();
    heading -= ix * 2.4 * dt;
    const fw = new THREE.Vector2(Math.sin(heading), Math.cos(heading));
    if (iy > 0) vel.addScaledVector(fw, iy * 3.2 * dt);
    if (iy < 0) vel.multiplyScalar(Math.max(0, 1 + iy * 2.2 * dt));
    // 날이 있어 앞뒤로는 잘 미끄러지고, 옆으로는 천천히 멈춤(드리프트)
    const along = vel.dot(fw), perp = vel.clone().addScaledVector(fw, -along);
    perp.multiplyScalar(Math.max(0, 1 - 1.4 * dt));
    vel.copy(fw).multiplyScalar(along).add(perp).multiplyScalar(Math.max(0, 1 - 0.12 * dt));
    // 누가 나를 쿵!
    if (me.hit) { vel.x += me.hit.x; vel.y += me.hit.z; me.hit = null; wob = 1; sfx.pop(); P.setExpr('wow', 1200); if (vel.length() > 9) vel.setLength(9); }
    let nx = P.pos.x + vel.x * dt, nz = P.pos.z + vel.y * dt;
    // 얼음판 가장자리: 눈 둔덕에 퐁 튕김
    const k = rinkK(nx, nz);
    if (k > 0.96) {
      const gx = (nx - RINK.x) / (RINK.rx * RINK.rx), gz = (nz - RINK.z) / (RINK.rz * RINK.rz), gl = Math.hypot(gx, gz), n = new THREE.Vector2(gx / gl, gz / gl);
      const vn = vel.dot(n);
      if (vn > 0) { vel.addScaledVector(n, -1.6 * vn); if (vn > 1.5) { sfx.crunch(); wob = 0.6; G.W.burst(V(nx, ICE_Y + 0.2, nz), { color: 0xffffff, n: 12, speed: 1.4, up: 1.4, life: 0.6, size: 0.12 }); } }
      const s = 0.96 / k; nx = RINK.x + (nx - RINK.x) * s; nz = RINK.z + (nz - RINK.z) * s;
    }
    // 가운데 울타리(남쪽 낚시터)에도 퐁 튕김
    if (nz > SLED_Z) {
      if (vel.y > 0) { const vn = vel.y; vel.y = -vn * 0.6; if (vn > 1.5) { sfx.crunch(); wob = 0.6; G.W.burst(V(nx, ICE_Y + 0.3, SLED_Z + 0.3), { color: 0xffffff, n: 12, speed: 1.4, up: 1.4, life: 0.6, size: 0.12 }); } }
      nz = SLED_Z;
    }
    // 다른 눈사람과 부딪힘
    for (const [uid, peer] of G.peers) {
      const sm = peer.sm, dx = nx - sm.pos.x, dz = nz - sm.pos.z, d = Math.hypot(dx, dz);
      if (d > 1.0 || d < 1e-4) continue;
      const n = new THREE.Vector2(dx / d, dz / d); nx = sm.pos.x + n.x * 1.0; nz = sm.pos.z + n.y * 1.0;
      const vn = vel.dot(n);
      if (vn < 0 && (cool.get(uid) || 0) < now) {
        cool.set(uid, now + 500);
        const give = -vn * 0.9; vel.addScaledVector(n, -vn * 1.5); // 나는 튕겨 나오고
        send({ t: 'fx', kind: 'bump', d: { x: Math.round((sm.pos.x + n.x * 0.5) * 100) / 100, z: Math.round((sm.pos.z + n.y * 0.5) * 100) / 100, sx: Math.round(-n.x * give * 100) / 100, sz: Math.round(-n.y * give * 100) / 100 } }); // 상대는 밀려나요
        sfx.pop(); wob = 0.8; P.setExpr('wow', 1000); G.W.burst(V(sm.pos.x + n.x * 0.5, ICE_Y + 0.3, sm.pos.z + n.y * 0.5), { color: 0xffffff, n: 16, speed: 2, up: 1.2, life: 0.6, size: 0.12 });
        if (!peer.iceSled) { sm.setExpr('wow', 1000); sm.jump?.(); }
      }
    }
    P.pos.x = nx; P.pos.z = nz;
    const sp = vel.length();
    P.heading = heading; cam.free.follow = heading;
    wob = Math.max(0, wob - dt * 2);
    sledM.rotation.z = Math.sin(now / 60) * 0.12 * wob; P.root.rotation.z = Math.sin(now / 60) * 0.05 * wob;
    bar.style.width = Math.min(100, sp / 8 * 100).toFixed(1) + '%';
    snd.set?.(sp * 1.2);
  }
  removeEventListener('keydown', key); el.remove(); snd.stop?.();
  P.root.remove(sledM); P.root.rotation.z = 0;
  me.sledding = false;
  send({ t: 'fx', kind: 'icesled', d: { p: 0 } });
  G.steer = false; document.body.classList.remove('steering'); cam.free = null;
}
