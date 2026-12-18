// 장소들이 함께 쓰는 시작·끝 처리
import * as THREE from 'three';
import { G } from '../game.js';
import { send } from '../net.js';
import { cam, goTo, setYawBehind } from '../player.js';
import { setAction, closeModal } from '../ui.js';
import { PLACES } from '../../shared/rules.js';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);

// 행동 시작: 눈사람은 행동이 끝날 때까지 움직이지 않고, 같은 방 사람들 화면에는 머리 위 말풍선이 뜹니다.
export async function begin(key, { x, z, face, camera } = {}) {
  G.busy = true; G.acting = key; G.autoPath = null; document.body.classList.add('acting');
  setAction({ state: 'progress' });
  send({ t: 'act', place: key });
  if (camera) cam.override = camera;
  if (x !== undefined) await goTo(x, z, face);
}
export function finish() {
  closeModal(true);
  G.busy = false; G.acting = null; document.body.classList.remove('acting');
  cam.override = null; cam.free = null; G.steer = false; document.body.classList.remove('steering');
  if (G.player) setYawBehind();
  send({ t: 'act', place: null });
  G.refreshButton?.();
}
// 장소 안에서 그만두기(닫기, Escape): 아무것도 저장되지 않음
export const cancel = () => finish();

export const placeY = (key) => G.standY(PLACES[key].x, PLACES[key].z);
// 저장이 필요한 장소인데 서버에 닿지 않을 때
export const serverDown = () => !G.apiOk;
