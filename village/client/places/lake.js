// ⛲ 2. 소원 분수 · 동전 던지기
// 힘 막대의 표시가 세 그릇 칸 중 하나에 왔을 때 눌러야 그 그릇에 쏙. 빗나가면 분수에 맞고 튕겨서 눈사람에게 돌아와요.
import * as THREE from 'three';
import { G, tween, wait, easeOut, linear } from '../game.js';
import { api, send } from '../net.js';
import { openModal, closeModal, toast, sfx } from '../ui.js';
import { PLACES, HOLES, COOLDOWN, COIN_DAILY_COUNT, COLORS, coinResult } from '../../shared/rules.js';
import { FOUNTAIN, FDIR, TIERS, newCoinSpot, rimSpot } from '../fountain.js';
import { begin, finish, V } from './common.js';

const spot = PLACES.lake;
// 앞(f) = 분수 쪽, 왼쪽(l). 예전처럼 분수가 서쪽이면 f=(-1,0), l=(0,1)
const fw = FDIR, lf = { x: fw.z, z: -fw.x };
const rel = (o, back, left, y) => V(o.x - fw.x * back + lf.x * left, y, o.z - fw.z * back + lf.z * left);
const PERIOD = 1300; // 표시가 한 번 왕복하는 시간(ms)

export const lake = {
  key: 'lake',
  button() {
    const left = (G.coinReadyAt || 0) - Date.now();
    const sub = (G.mine?.coinCounted || 0) >= COIN_DAILY_COUNT ? '오늘은 팻말에 더 세지 않아요' : '';
    if (left > 0) return { label: '동전 던지기', state: 'gray', cool: 1 - left / COOLDOWN, sub };
    return { label: '동전 던지기', sub };
  },

  async start() {
    // 눈사람은 던지는 자리에서 분수를 바라보고, 카메라는 옆에서 눈사람과 분수를 함께 봄
    const camSide = { pos: rel(spot, 3.4, 2.6, 2.9), look: rel(FOUNTAIN, 1.0, -0.6, 1.9) }; // 눈사람 등 뒤에서 분수를 봄
    await begin('lake', { x: spot.x, z: spot.z, face: Math.atan2(fw.x, fw.z), camera: camSide });
    const P = G.player;
    P.setExpr('smile');
    openModal(`<p class="big-msg">소원을 떠올려 보세요</p><p class="sub" style="text-align:center;margin:0">글은 쓰지 않아요</p>`, { center: true, onClose: finish });
    await wait(1400);
    if (G.acting !== 'lake') return;
    const zones = HOLES.map((h) => `<span class="zone z${HOLES.indexOf(h)}" style="left:${h.zone[0] * 100}%;width:${(h.zone[1] - h.zone[0]) * 100}%"><b>${h.name}</b></span>`).join('');
    const s = openModal(`<h2>동전 던지기</h2><p class="sub">움직이는 표시가 <b>아래 · 가운데 · 꼭대기</b> 칸에 올 때 눌러요. 칸 밖이면 동전이 분수에 맞고 튕겨 나와요.</p>
      <div class="power" aria-hidden="true">${zones}<i class="mark"></i></div>
      <div class="row center"><button class="btn btn-primary btn-lg" type="button" id="go" autofocus>던지기</button></div>`, { onClose: finish });
    const mark = s.querySelector('.mark');
    const t0 = performance.now(); let raf, stopped = false;
    const powerAt = () => { const ph = ((performance.now() - t0) / PERIOD) % 1; return ph < 0.5 ? ph * 2 : 2 - ph * 2; };
    const loop = () => { if (stopped) return; mark.style.left = powerAt() * 100 + '%'; raf = requestAnimationFrame(loop); };
    loop();
    s.querySelector('#go').addEventListener('click', async () => {
      if (stopped) return;
      stopped = true; cancelAnimationFrame(raf);
      const p = powerAt(); mark.style.left = p * 100 + '%';
      const r = coinResult(p);
      s.querySelector('.power').classList.add(r.hole >= 0 ? 'hit' : 'miss');
      await wait(300);
      closeModal(true);
      await throwCoin(p, r);
      finish();
    }, { once: true });
  },

  onFx(peer, kind, d) {
    if (kind !== 'coin') return;
    peer.sm.throw();
    const from = peer.sm.pos.clone().add(V(0, 1, 0));
    if (d.hole >= 0 && d.hole <= 2) intoFountain(from, V(d.x, TIERS[d.hole].y, d.z), d.hole, false);
    else bounceBack(from, rimSpot(coinResult(d.p ?? 0).hit, peer.sm.pos.x, peer.sm.pos.z), peer.sm, false);
  },
};

const coinMesh = () => { const m = new THREE.Mesh(G.W.coinGeo, G.W.coinMat); G.scene.add(m); return m; };
// 포물선으로 날아가기(위로 h만큼 솟음)
const arc = (m, a, b, h, ms, spin = 14) => tween(ms, (k) => { m.position.lerpVectors(a, b, k); m.position.y += Math.sin(Math.PI * k) * h; m.rotation.x = k * spin; }, linear);

// 그릇에 쏙: 물보라와 퐁당, 천천히 가라앉음
async function intoFountain(from, to, hole, mine) {
  const W = G.W, m = coinMesh(); m.position.copy(from);
  await arc(m, from, to, 1.6 + hole * 0.6, 900);
  W.burst(V(to.x, to.y + 0.05, to.z), { color: 0xbfeaff, n: 26, speed: 1.1, up: 1.8, size: 0.12 });
  sfx.plop(); if (mine) sfx.sparkle();
  await tween(500, (k) => { m.position.set(to.x, to.y - k * 0.05, to.z); m.rotation.set(0, k * 4, 0); }, easeOut);
  setTimeout(() => G.scene.remove(m), mine ? 1500 : 400); // 저장된 동전이 그 자리에 나타날 때까지 잠깐 남김
}

// 빗나감: 분수에 맞고 '팅' 튕겨서 던진 눈사람 손으로 돌아옴. 눈사람은 아쉬워서 콩콩
async function bounceBack(from, hit, sm, mine) {
  const W = G.W, m = coinMesh(); m.position.copy(from);
  await arc(m, from, hit, 1.4 + Math.max(0, hit.y - from.y) * 0.4, 800);
  sfx.clink(); W.burst(hit.clone(), { color: 0xffe08a, n: 12, speed: 1.2, up: 0.8, size: 0.08, gravity: -2, life: 0.5 });
  const hand = () => sm.pos.clone().add(V(0, 0.9, 0));
  const start = hit.clone();
  await tween(750, (k) => { const h = hand(); m.position.lerpVectors(start, h, k); m.position.y += Math.sin(Math.PI * k) * 1.3; m.rotation.x = -k * 18; m.rotation.z = k * 6; }, linear);
  sfx.clink();
  await tween(160, (k) => { m.position.copy(hand()); m.scale.setScalar(1 - k * 0.7); });
  G.scene.remove(m);
  const cp = G.cam.override?.pos; if (mine && cp) sm.faceTo = Math.atan2(cp.x - sm.pos.x, cp.z - sm.pos.z); // 아쉬운 얼굴이 보이게 돌아섬
  sm.setExpr('sulk', 2600); if (mine) sfx.sad();
  sm.jump(); await wait(600); sm.jump(); await wait(600); sm.jump();
}

async function throwCoin(p, { hole, hit }) {
  const P = G.player, W = G.W;
  P.setExpr('base'); P.throw(); sfx.whoosh();
  const from = P.pos.clone().add(V(-0.12, 1.0, 0.12));
  G.coinReadyAt = Date.now() + COOLDOWN;
  setTimeout(() => G.refreshButton?.(), COOLDOWN + 100);
  if (hole < 0) {
    send({ t: 'fx', kind: 'coin', d: { hole: -1, p: +p.toFixed(3) } });
    await bounceBack(from, rimSpot(hit, P.pos.x, P.pos.z), P, true);
    toast(['조금 약했어요', '그릇 가장자리에 맞았어요', '꼭대기 그릇에 맞고 튕겼어요', '너무 세게 던졌어요'][hit] + '! 동전이 돌아왔어요', 2600);
    await wait(700);
    return;
  }
  const to = newCoinSpot(hole, P.pos.x, P.pos.z);
  send({ t: 'fx', kind: 'coin', d: { x: +to.x.toFixed(2), z: +to.z.toFixed(2), hole, p: +p.toFixed(3) } });
  // 카메라가 동전을 따라 분수 쪽으로
  G.cam.override = { pos: rel(spot, 2.8, 2.2, 2.8 + hole * 0.7), look: V(to.x, to.y, to.z) };
  const saving = api('/coin', { x: to.x, z: to.z, hole }); // 날아가는 동안 저장
  await intoFountain(from, to, hole, true);
  toast(`${HOLES[hole].name} 그릇에 쏙! ${HOLES[hole].msg}`, 3000); P.setExpr('smile', 2400); sfx.chime(); P.jump();
  const res = await saving;
  if (res.ok) {
    G.mine && (G.mine.coinCounted = res.countedToday);
    W.setCoinSign(res.coins); W.setCoins(res.coins.recent);
    if (G.world) G.world.coins = res.coins;
  } else { // 연결이 끊겨도 던지기는 됨. 그 동전은 내 화면에만 보임
    W.setCoins([{ id: Date.now(), uid: G.me.id, color: G.me.color, x: to.x, z: to.z, hole }, ...(G.world?.coins?.recent || [])]);
  }
  await wait(1200);
}
