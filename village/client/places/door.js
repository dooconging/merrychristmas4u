// 🚪 벽난로 오두막 문: 문 앞에 서면 '문 열고 들어가기', 안쪽 문 앞에선 '문 열고 나가기'
import { G, wait } from '../game.js';
import { goTo, cam } from '../player.js';
import { setAction, arrive, sfx } from '../ui.js';
import { CABIN } from '../world.js';
import { PLACES } from '../../shared/rules.js';

const DZ = (CABIN.z0 + CABIN.z1) / 2;
export const doorOut = { x: CABIN.x0 - 1.15, z: DZ }, doorIn = { x: CABIN.x0 + 1.15, z: DZ };
export function doorZone(p) {
  if (Math.hypot(p.x - doorOut.x, p.z - doorOut.z) < 1.35) return 'out';
  if (Math.hypot(p.x - doorIn.x, p.z - doorIn.z) < 1.25) return 'in';
  return null;
}

async function pass(enter) {
  const W = G.W, P = G.player;
  G.busy = true; setAction({ state: 'progress' });
  const [a, b] = enter ? [doorOut, doorIn] : [doorIn, doorOut], face = enter ? Math.PI / 2 : -Math.PI / 2;
  await goTo(a.x, a.z, face); // 문 앞에 바로 서서
  await wait(150);
  W.door.open = true; sfx.door();
  await wait(420);
  await goTo(b.x + (enter ? 0.25 : -0.25), b.z, face); // 문턱을 넘어
  W.door.open = false;
  await wait(380); sfx.doorShut();
  cam.yaw = enter ? Math.PI / 2 : Math.PI; cam.dragYaw = cam.dragPitch = 0; // 들어가면 방 안쪽을 보고, 나오면 집 앞을 옆에서 보는 자리(카메라가 벽 속으로 들어가지 않게)
  arrive(enter ? `${PLACES.cabin.name} 안이에요` : `${PLACES.cabin.name} 밖으로 나왔어요`, enter ? PLACES.cabin.line : '');
  G.busy = false; G.refreshButton?.();
}

export const door = {
  key: 'door',
  button() { const inside = doorZone(G.player.pos) === 'in'; return { key: 'door', icon: '🚪', label: inside ? '문 열고 나가기' : '문 열고 들어가기', state: 'on' }; },
  start() { return pass(doorZone(G.player.pos) !== 'in'); },
  enter: () => pass(true),
  exit: () => pass(false),
};
