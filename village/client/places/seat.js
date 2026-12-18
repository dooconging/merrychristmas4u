// 🪑 쉬기: 오두막의 의자 넷과 침대(둘이 나란히), 모닥불 둘레의 통나무(여덟 자리).
// 어느 자리에 누가 있는지는 방 서버가 정하고(먼저 앉은 사람이 주인), 같은 방 사람들 화면에도 똑같이 보여요.
import * as THREE from 'three';
import { G, lerp, angDiff, easeInOut } from '../game.js';
import { send } from '../net.js';
import { unlockWalk } from '../player.js';
import { toast, sfx } from '../ui.js';

const HOP = 0.5; // 폴짝 올라앉고 내려오는 시간(초)
const v = new THREE.Vector3();
export const seatById = (id) => G.W.seats.find((s) => s.id === id) || null;
const taken = (s) => [...G.peers.values()].some((p) => p.seat === s);

// 손이 닿는 빈자리 가운데 가장 가까운 곳
export function nearSeat() {
  const p = G.player?.pos; if (!p) return null;
  const indoor = G.W.insideCabin(p.x, p.z); let best = null, bd = Infinity;
  for (const s of G.W.seats) {
    if (!!s.camp === indoor || s.reach(p.x, p.z) > s.near) continue;
    const d = Math.hypot(p.x - s.at.x, p.z - s.at.z);
    if (d < bd && !taken(s)) { bd = d; best = s; }
  }
  return best;
}

// 눈사람을 자리로 옮겨 놓기(매 프레임). 흔들의자에 앉으면 의자와 함께 흔들려요
export function rest(sm, seat, dt) {
  if (sm.seat !== seat) { sm.seat = seat; sm.seatT = 0; sm.seatFrom = sm.pos.clone(); sm.setPose(seat.kind); }
  sm.seatT = Math.min(1, sm.seatT + dt / HOP);
  const k = easeInOut(sm.seatT);
  seat.obj.updateWorldMatrix(true, false);
  seat.obj.localToWorld(v.copy(seat.spot));
  sm.pos.lerpVectors(sm.seatFrom, v, k); sm.pos.y += Math.sin(k * Math.PI) * 0.35;
  sm.heading += angDiff(sm.heading, seat.face) * Math.min(1, dt * 10);
  sm.tilt = seat.rocks ? seat.obj.rotation.x : 0;
}
export function unrest(sm) { sm.seat = null; sm.tilt = 0; sm.setPose(null); }

export function sitOn(s) {
  if (!s || G.busy || G.rise) return; // 내려오는 중에 두 번 눌러도 다시 앉지 않게
  const P = G.player;
  unlockWalk(); G.autoPath = null; G.goTarget = null;
  G.seat = s; G.seatArmed = false; G.seatBack = { x: P.pos.x, z: P.pos.z };
  P.faceTo = undefined; rest(P, s, 0); sfx.whoosh(); setTimeout(() => sfx.step('wood'), HOP * 1000);
  send({ t: 'sit', s: s.id });
  G.refreshButton?.();
}
export function stand() {
  const P = G.player; if (!G.seat) return;
  const out = G.seat.camp; G.seat = null; unrest(P); sfx.pop();
  G.rise = { from: P.pos.clone(), to: new THREE.Vector3(G.seatBack.x, out ? G.standY(G.seatBack.x, G.seatBack.z) : G.W.seatFloor, G.seatBack.z), t: 0 };
  send({ t: 'sit', s: 0 });
  G.refreshButton?.();
}
// 같은 자리에 거의 동시에 앉았을 때: 서버가 먼저 받은 사람이 주인
export function seatBusy() { if (!G.seat) return; stand(); toast('다른 눈사람이 먼저 자리를 잡았어요', 2000); }
export const resendSeat = () => { if (G.seat) send({ t: 'sit', s: G.seat.id }); };

// 내 눈사람: 앉아 있거나 내려오는 중이면 여기서 움직이고 true. 걷기를 누르면 저절로 일어나요
G.seatTick = (dt, wantsToWalk) => {
  const P = G.player;
  if (G.seat) {
    rest(P, G.seat, dt);
    if (!wantsToWalk && P.seatT >= 1) G.seatArmed = true; // 앉기 전부터 누르고 있던 방향으로는 일어나지 않게
    if (wantsToWalk && G.seatArmed) stand(); else return true;
  }
  if (G.rise) {
    const r = G.rise; r.t = Math.min(1, r.t + dt / (HOP * 0.8)); const k = easeInOut(r.t);
    P.pos.lerpVectors(r.from, r.to, k); P.pos.y += Math.sin(k * Math.PI) * 0.3;
    if (r.t >= 1) G.rise = null;
    return true;
  }
  return false;
};

const words = (s) => (s.kind === 'lie' ? { icon: '🛏️', label: '침대에 눕기' } : { icon: '🪑', label: s.camp ? '통나무에 앉기' : s.rocks ? '흔들의자에 앉기' : '의자에 앉기' });
export const seatAlt = () => { const s = nearSeat(); return s ? words(s) : null; };
export const toggleSeat = () => (G.seat ? stand() : sitOn(nearSeat()));
export const seat = {
  key: 'seat',
  button() {
    if (G.seat?.camp) return { key: 'seat', label: '마시멜로우 굽기', state: 'on', alt: { label: '일어나기' }, sub: '걷기 시작해도 일어나요' };
    if (G.seat) return { key: 'seat', icon: '☃️', label: '일어나기', state: 'on', sub: '걷기 시작해도 일어나요' };
    const s = nearSeat(); return s ? { key: 'seat', state: 'on', ...words(s) } : null;
  },
  start() { if (G.seat?.camp) G.campRoast(); else toggleSeat(); },
  alt: toggleSeat,
};
