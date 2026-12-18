// 내 눈사람 움직이기와 3인칭 카메라
import * as THREE from 'three';
import { G, clamp, lerp, angDiff } from './game.js';
import { collide, standY, edgeK, edgeInward } from './world.js';
import { PLACES } from '../shared/rules.js';
import { actionOf, MOVES } from './keys.js';

const SPEED = 3; // 1초에 3m
const keys = new Set();
// 걷기 키: 설정에서 바꿀 수 있고(keys.js), 방향키는 늘 걷기예요
const moveOf = (e) => { const a = actionOf(e.code); return MOVES.has(a) ? a : null; };
const stick = { x: 0, y: 0, id: null, ox: 0, oy: 0 };
const look = { id: null, lx: 0, ly: 0, dragging: false, lastDrag: -1e9, moved: 0 };
// 패드를 한 방향으로 3초 동안 누르고 있으면 테두리 원이 다 차면서 저절로 잠기고, 손을 떼도 계속 걸어요.
// 걷는 중에 패드를 누르면 멈춰요.
const LOCK_HOLD = 3;
const hold = { t: 0, x: 0, y: 0 };
const lock = { on: false, x: 0, y: 0, stuck: 0, el: null, pad: null, stopId: null };
function knobTo(x, y) { const pad = lock.pad; if (!pad) return; const m = pad.offsetWidth / 2 * 0.62; pad.querySelector('.pad-knob').style.transform = x || y ? `translate(${x * m}px,${-y * m}px)` : ''; }
function engageLock(x, y) {
  const l = Math.hypot(x, y) || 1;
  Object.assign(lock, { on: true, x: x / l, y: y / l, stuck: 0 });
  stick.id = null; stick.x = stick.y = 0; hold.t = 0; // 지금 누르고 있는 손가락은 더 이상 방향을 바꾸지 않음
  const pad = lock.pad; if (pad) { pad.classList.remove('on'); pad.classList.add('locked'); pad.style.setProperty('--hold', 0); }
  knobTo(lock.x, lock.y); if (lock.el) lock.el.hidden = false;
}
export function unlockWalk() {
  if (!lock.on) return;
  lock.on = false; lock.pad?.classList.remove('locked'); if (stick.id === null) knobTo(0, 0); if (lock.el) lock.el.hidden = true;
}

// 마우스는 왼쪽 버튼이 지금 눌려 있는지, 손가락은 닿아 있는 것만으로 충분
const pressed = (e) => e.pointerType !== 'mouse' || (e.buttons & 1) === 1;
function endLook() { if (look.id === null) return; look.id = null; look.dragging = false; look.lastDrag = performance.now(); }
function releaseStick() { if (stick.id === null) return; stick.id = null; stick.x = stick.y = 0; lock.pad?.classList.remove('on'); if (!lock.on) knobTo(0, 0); }
function releaseMove() { keys.clear(); releaseStick(); }

export const cam = {
  yaw: Math.PI, pitch: 0.32, dist: 6.2, dragYaw: 0, dragPitch: 0,
  override: null, // 행동 중 카메라 자리 { pos, look }
  zoom: 1, zoomTo: 1, // 화면 크기: 1이 기본, 작을수록 가까이(휠·두 손가락·＋－ 버튼)
  free: null, // 행동 중이지만 끌어서 마음대로 둘러보기 { dist, pitch, follow? }: follow가 있으면 손을 떼고 잠시 뒤 그쪽 뒤로 돌아옴
  blend: 0,
};

// 확대·축소: 거리에 곱하는 값. 가장 가까이는 눈사람 얼굴이 크게, 가장 멀리는 둘레가 넓게
const ZOOM_MIN = 0.3, ZOOM_MAX = 1.8;
export function zoomBy(k) { if (cam.override || cam.free || G.skyDrag) return; cam.zoomTo = clamp(cam.zoomTo * k, ZOOM_MIN, ZOOM_MAX); G.onZoom?.(cam.zoomTo <= ZOOM_MIN + 1e-3, cam.zoomTo >= ZOOM_MAX - 1e-3); }

export function setupInput(canvas, onTap) {
  // 휠과 트랙패드(오므리기는 ctrlKey가 붙은 휠로 들어와요)
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const px = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1);
    zoomBy(Math.exp(clamp(px, -120, 120) * (e.ctrlKey ? 0.01 : 0.0016)));
  }, { passive: false });
  for (const t of ['gesturestart', 'gesturechange']) addEventListener(t, (e) => e.preventDefault(), { passive: false }); // 사파리가 페이지째 키우지 않게
  // 두 손가락 벌리기·오므리기
  const touches = new Map(); let gap = 0;
  const spread = () => { const [a, b] = [...touches.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.size === 2) { endLook(); gap = spread(); }
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = touches.get(e.pointerId); if (!p) return; p.x = e.clientX; p.y = e.clientY;
    if (touches.size === 2 && gap > 0) { const g = spread(); if (g > 10) { zoomBy(gap / g); gap = g; } }
  });
  const lift = (e) => { if (touches.delete(e.pointerId)) gap = 0; };
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(t, lift);
  addEventListener('blur', () => { touches.clear(); gap = 0; });

  // 글자(e.key)가 아니라 키 자리(e.code)로 알아봐요: 한글 입력 상태면 W가 'ㅈ'로 들어오거든요
  addEventListener('keydown', (e) => {
    const k = moveOf(e);
    if (!k || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input,textarea')) return; // ⌘+A 같은 단축키와 글쓰기는 그대로
    e.preventDefault(); if (e.repeat) return;
    keys.add(k); G.autoPath = null;
  });
  addEventListener('keyup', (e) => {
    if (e.key === 'Meta') keys.clear(); // 맥은 ⌘를 누른 동안 뗀 키를 알려주지 않아요
    const k = moveOf(e); if (k) keys.delete(k);
  });
  // 다른 창으로 가면 뗐다는 신호가 오지 않아서, 누르고 있던 것을 모두 놓아요
  const letGo = () => { releaseMove(); endLook(); };
  addEventListener('blur', letGo);
  document.addEventListener('visibilitychange', () => { if (document.hidden) letGo(); });

  // 화면 왼쪽 아래 방향 패드: 마우스로 눌러도, 손가락으로 끌어도 됩니다.
  const pad = document.getElementById('pad'), knob = pad.querySelector('.pad-knob');
  lock.pad = pad; lock.el = document.getElementById('pad-lock');
  const padMove = (e) => {
    const r = pad.getBoundingClientRect(), R = r.width / 2;
    let dx = e.clientX - (r.left + R), dy = e.clientY - (r.top + R); const d = Math.hypot(dx, dy), m = R * 0.62;
    if (d > m) { dx *= m / d; dy *= m / d; }
    stick.x = dx / m; stick.y = -dy / m; knob.style.transform = `translate(${dx}px,${dy}px)`;
  };
  pad.addEventListener('pointerdown', (e) => {
    if (stick.id !== null || (G.busy && !G.steer) || !pressed(e)) return;
    e.preventDefault(); try { pad.setPointerCapture(e.pointerId); } catch {}
    if (lock.on) { unlockWalk(); lock.stopId = e.pointerId; pad.classList.add('stopping'); return; } // 걷는 중에 누르면 멈추기만
    stick.id = e.pointerId; pad.classList.add('on'); G.autoPath = null; padMove(e);
  });
  pad.addEventListener('pointermove', (e) => { if (e.pointerId !== stick.id) return; if (pressed(e)) padMove(e); else releaseStick(); });
  const padEnd = (e) => {
    if (e.pointerId === lock.stopId) { lock.stopId = null; pad.classList.remove('stopping'); return; }
    if (e.pointerId === stick.id) releaseStick();
  };
  pad.addEventListener('pointerup', padEnd); pad.addEventListener('pointercancel', padEnd); pad.addEventListener('lostpointercapture', padEnd);

  canvas.addEventListener('pointerdown', (e) => {
    if (!pressed(e)) return; // 마우스는 왼쪽 버튼만
    canvas.setPointerCapture(e.pointerId);
    if (look.id === null && touches.size < 2) { look.id = e.pointerId; look.lx = e.clientX; look.ly = e.clientY; look.moved = 0; look.sx = e.clientX; look.sy = e.clientY; }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId === look.id) {
      if (!pressed(e)) { endLook(); return; } // 뗐다는 신호를 놓쳤어도, 버튼이 안 눌려 있으면 바로 멈춤
      const dx = e.clientX - look.lx, dy = e.clientY - look.ly; look.lx = e.clientX; look.ly = e.clientY;
      look.moved += Math.abs(dx) + Math.abs(dy);
      if (look.moved > 6) {
        look.dragging = true; look.lastDrag = performance.now();
        if (G.skyDrag) G.skyDrag(dx, dy); // 하늘 올려다보기 중에는 하늘을 둘러봄
        else if (!cam.override) { cam.dragYaw -= dx * 0.006; cam.dragPitch = clamp(cam.dragPitch + dy * 0.004, -0.3, 0.7); }
      }
    }
  });
  canvas.addEventListener('pointerup', (e) => { if (e.pointerId !== look.id) return; if (look.moved <= 6) onTap(e.clientX, e.clientY); endLook(); });
  const drop = (e) => { if (e.pointerId === look.id) endLook(); };
  canvas.addEventListener('pointercancel', drop); canvas.addEventListener('lostpointercapture', drop);
}

// 썰매처럼 행동 중에도 조종할 때 쓰는 방향 입력(키보드 + 패드)
export function steerInput() {
  let ix = stick.x, iy = stick.y;
  if (keys.has('up')) iy += 1;
  if (keys.has('down')) iy -= 1;
  if (keys.has('left')) ix -= 1;
  if (keys.has('right')) ix += 1;
  litArrows(ix, iy);
  return { ix: clamp(ix, -1, 1), iy: clamp(iy, -1, 1) };
}

// 지도에서 장소를 누르면 그곳까지 저절로 걸어갑니다(광장을 거쳐서). 오두막은 문을 열고 드나들어요.
const V2 = (x, z) => new THREE.Vector2(x, z);
export function walkTo(key) {
  const p = PLACES[key], me = G.player.pos, W = G.W, D = W.cabinDoor;
  const out = V2(D.x - 1.15, D.z), inn = V2(D.x + 1.15, D.z);
  const path = [], inside = W.insideCabin(me.x, me.z);
  if (inside && key === 'cabin') { G.autoPath = [V2(p.x - 1.0, p.z)]; return; }
  let sx = me.x, sz = me.z;
  if (inside) { path.push(inn, { act: () => G.door.exit() }); sx = out.x - 0.25; sz = out.y; }
  const dPlaza = Math.hypot(sx, sz), dTarget = Math.hypot(sx - p.x, sz - p.z);
  if (dTarget > 4 && key !== 'tree' && !(key === 'cabin' && Math.hypot(sx - out.x, sz - out.y) < 6)) {
    const a = Math.atan2(sx, sz), b = Math.atan2(p.x, p.z);
    if (dPlaza > 6 && Math.abs(angDiff(a, b)) > 0.5) path.push(V2(Math.sin(a) * 6, Math.cos(a) * 6));
    path.push(V2(Math.sin(b) * 6.5, Math.cos(b) * 6.5));
  }
  if (key === 'cabin') path.push(out, { act: () => G.door.enter() }, V2(p.x - 1.0, p.z));
  else if (key === 'tree') path.push(V2(0, 5));
  else { // 한가운데(받침돌, 계산대 같은 것)가 아니라 테두리 안쪽에서 멈춤
    const from = [...path].reverse().find((q) => q.isVector2) || V2(sx, sz);
    const dx = from.x - p.x, dz = from.y - p.z, d = Math.hypot(dx, dz) || 1, k = Math.min(p.r * 0.5, d);
    path.push(V2(p.x + dx / d * k, p.z + dz / d * k));
  }
  G.autoPath = path;
}

// 행동 시작 때 정해진 자리로 걸어가기(약속을 돌려줌)
export function goTo(x, z, face) {
  return new Promise((resolve) => { G.goTarget = { x, z, face, resolve }; });
}

const prev = new THREE.Vector3(), tryP = new THREE.Vector3();
let autoStuck = 0; // 저절로 걷다 막힌 시간
export function updatePlayer(dt) {
  const P = G.player; if (!P) return false;
  if (!G.busy && !G.goTarget && G.autoPath?.[0]?.act) G.autoPath.shift().act(); // 길 중간의 문 열기
  let ix = 0, iy = 0;
  const turning = G.turnBack > performance.now() && G.autoPath?.length; // 마을 끝에서 돌아서는 중엔 잠깐 조작을 쉬어요
  if ((!G.busy || G.freeWalk) && !turning) { // freeWalk: 행동 중이어도 걸어 다닐 수 있을 때(얼음 낚시 자리 고르기)
    if (keys.has('up')) iy += 1;
    if (keys.has('down')) iy -= 1;
    if (keys.has('left')) ix -= 1;
    if (keys.has('right')) ix += 1;
    ix += stick.x; iy += stick.y;
  }
  if (G.seatTick?.(dt, Math.hypot(ix, iy) > 0.15)) { // 의자나 침대에 있는 동안, 그리고 내려오는 동안
    unlockWalk(); hold.t = 0; litArrows(ix, iy); P.update(dt, false);
    return !!G.rise;
  }
  // 계속 걷기 잠금: 패드를 같은 방향으로 3초 누르면 원이 다 차면서 잠김(키보드는 해당 없음)
  const keyHeld = keys.size > 0, padHeld = stick.id !== null && Math.hypot(stick.x, stick.y) > 0.15;
  if (G.busy || document.body.classList.contains('acting') || G.autoPath?.length || G.goTarget) { unlockWalk(); hold.t = 0; }
  else if (keyHeld) { unlockWalk(); hold.t = 0; }
  else if (padHeld && !lock.on) {
    const l = Math.hypot(stick.x, stick.y), ux = stick.x / l, uy = stick.y / l;
    if (hold.t > 0 && ux * hold.x + uy * hold.y > 0.92) hold.t += dt; else { hold.t = dt; hold.x = ux; hold.y = uy; }
    if (hold.t >= LOCK_HOLD) { engageLock(hold.x, hold.y); ix = lock.x; iy = lock.y; }
  } else {
    hold.t = 0;
    if (lock.on) { ix = lock.x; iy = lock.y; }
  }
  lock.pad?.style.setProperty('--hold', !lock.on && padHeld && hold.t > 0.3 ? Math.min(1, (hold.t - 0.3) / (LOCK_HOLD - 0.3)).toFixed(3) : 0);
  let mx = 0, mz = 0, moving = false;
  G.selfWalk = false; // 지도 길찾기나 문 드나들기처럼 저절로 걷는 중인지(이때만 카메라가 따라 돌아요)
  const len = Math.hypot(ix, iy);
  if (len > 0.15) {
    const k = Math.min(1, len) / len; ix *= k; iy *= k;
    // 지금 화면에 보이는 방향 기준으로 걷기(끌어서 돌린 만큼도 함께)
    const yaw = cam.yaw + cam.dragYaw, fx = Math.sin(yaw), fz = Math.cos(yaw), rx = -fz, rz = fx;
    mx = fx * iy + rx * ix; mz = fz * iy + rz * ix; moving = true;
  } else if (G.goTarget || (G.autoPath && G.autoPath.length && !G.busy)) {
    const t = G.goTarget || { x: G.autoPath[0].x, z: G.autoPath[0].y };
    const dx = t.x - P.pos.x, dz = t.z - P.pos.z, d = Math.hypot(dx, dz);
    if (d < 0.12) {
      if (G.goTarget) { const g = G.goTarget; G.goTarget = null; if (g.face !== undefined) P.faceTo = g.face; g.resolve(); }
      else G.autoPath.shift();
    } else { const s = Math.min(1, d / 0.4); mx = dx / d * s; mz = dz / d * s; moving = true; G.selfWalk = !!G.goTarget || !G.autoPath.edge; }
  }
  if (P.faceTo !== undefined && !moving) {
    P.heading += angDiff(P.heading, P.faceTo) * Math.min(1, dt * 8);
    if (Math.abs(angDiff(P.heading, P.faceTo)) < 0.01) P.faceTo = undefined;
  }
  prev.copy(P.pos);
  if (moving) {
    const sp = SPEED * (G.goTarget ? 1.1 : 1);
    const auto = len <= 0.15 && !G.goTarget && G.autoPath?.length;
    if (auto) { // 저절로 걸을 때 의자나 선물에 막히면 살짝 돌아서 비켜 감
      let best = null;
      for (const a of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) {
        const c = Math.cos(a), s2 = Math.sin(a), ux = mx * c + mz * s2, uz = -mx * s2 + mz * c;
        tryP.set(prev.x + ux * sp * dt, prev.y, prev.z + uz * sp * dt); collide(G.W, tryP, prev);
        const gain = (tryP.x - prev.x) * mx + (tryP.z - prev.z) * mz;
        if (!best || gain > best.gain + 1e-4) best = { gain, ux, uz, x: tryP.x, z: tryP.z };
        if (a === 0 && gain > sp * dt * 0.6) break;
      }
      mx = best.ux; mz = best.uz; P.pos.x = best.x; P.pos.z = best.z;
    } else { P.pos.x += mx * sp * dt; P.pos.z += mz * sp * dt; }
    const want = Math.atan2(mx, mz);
    P.heading += angDiff(P.heading, want) * Math.min(1, dt * 10);
    if (!G.goTarget) collide(G.W, P.pos, prev);
    G.freeWalk?.clamp?.(P.pos);
    // 저절로 걷는 길이 막혀 제자리걸음이면 그 자리에서 멈춰요(마을 끝에서 돌아설 때는 더 빨리, 길어도 3초)
    if (len <= 0.15 && !G.goTarget && G.autoPath?.length) {
      const went = Math.hypot(P.pos.x - prev.x, P.pos.z - prev.z);
      autoStuck = went < SPEED * 0.2 * dt ? autoStuck + dt : 0;
      const edge = G.autoPath.edge;
      if (autoStuck > (edge ? 0.35 : 1.6) || (edge && performance.now() > G.turnBack)) { G.autoPath = null; autoStuck = 0; G.turnBack = 0; }
    } else autoStuck = 0;
  }
  if (lock.on && moving) { // 벽에 막혀 못 가면 스스로 멈춤
    const went = Math.hypot(P.pos.x - prev.x, P.pos.z - prev.z) / Math.max(dt, 1e-3);
    lock.stuck = went < SPEED * 0.25 ? lock.stuck + dt : 0;
    if (lock.stuck > 1.2) unlockWalk();
  }
  // 마을 끝에 닿으면: 걷기 잠금을 풀고, 뒤로 돌아 마을 쪽으로 몇 걸음 걸어 들어와요
  // 직접 걸어 나갈 때만 살펴요: 멈춰 선 채로 끝에 있으면 다시 튕기지 않아요(같은 자리에서 통통 되풀이하지 않게)
  if (!G.busy && !G.riding && !turning && P.pos.z < 30 && len > 0.15) {
    const k = edgeK(P.pos.x, P.pos.z);
    if (k > 1) {
      unlockWalk(); releaseMove(); // 돌아온 뒤 다시 밖으로 걸어 나가지 않게, 누르던 방향은 놓아요
      // 가까운 경계에서 안쪽으로 3m. 나무나 바위 속이면 밖으로 밀어낸 자리로
      const n = edgeInward(P.pos.x, P.pos.z), t = tryP.set(P.pos.x + n.x * 3, P.pos.y, P.pos.z + n.z * 3);
      collide(G.W, t, P.pos);
      autoStuck = 0;
      G.autoPath = Object.assign([new THREE.Vector2(t.x, t.z)], { edge: true }); G.goTarget = null; // edge: 돌아서는 길에는 카메라를 돌리지 않아요
      G.turnBack = performance.now() + 3200;
      G.onEdge?.();
    }
  }
  litArrows(ix, iy);
  if (!G.riding) P.pos.y = lerp(P.pos.y, standY(P.pos.x, P.pos.z), Math.min(1, dt * 14)); // 리프트, 썰매 위에서는 장면이 높이를 정함
  P.update(dt, moving && Math.hypot(P.pos.x - prev.x, P.pos.z - prev.z) > 0.002);
  return moving;
}

let lit = '';
function litArrows(ix, iy) {
  const k = (iy > 0.3 ? 'u' : '') + (iy < -0.3 ? 'd' : '') + (ix < -0.3 ? 'l' : '') + (ix > 0.3 ? 'r' : '');
  if (k === lit) return; lit = k;
  const pad = document.getElementById('pad'); if (!pad) return;
  for (const [c, n] of [['u', 'up'], ['d', 'down'], ['l', 'left'], ['r', 'right']]) pad.querySelector('.' + n).classList.toggle('lit', k.includes(c));
}

const ray = new THREE.Raycaster(), tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), lookAt = new THREE.Vector3();
const curPos = new THREE.Vector3(), curLook = new THREE.Vector3();
let camInit = false;
export function updateCamera(camera, dt, moving) {
  const P = G.player; if (!P) return;
  const now = performance.now();
  const indoor = G.W.insideCabin(P.pos.x, P.pos.z);
  // 직접 걸을 때 카메라는 끌어서 돌린 자리에 그대로 있어요. 저절로 걸을 때만 천천히 눈사람 뒤로 따라가요
  if (moving && G.selfWalk && !look.dragging && now - look.lastDrag > 2000) cam.yaw += angDiff(cam.yaw, P.heading) * Math.min(1, dt * 1.6);
  const F = cam.free;
  if (F && F.follow !== undefined && !look.dragging && now - look.lastDrag > 1500) cam.yaw += angDiff(cam.yaw, F.follow) * Math.min(1, dt * 2.2);
  if (!F) { cam.yaw += cam.dragYaw; cam.dragYaw = 0; }
  else if (F.follow !== undefined && !look.dragging && now - look.lastDrag > 1500) { // 썰매를 타는 동안은 앞을 보게 돌아옴
    cam.dragYaw *= Math.pow(0.02, dt); cam.dragPitch *= Math.pow(0.02, dt); }
  cam.zoom = lerp(cam.zoom, cam.zoomTo, Math.min(1, dt * 9));
  const near = F ? 0 : 1 - clamp((cam.zoom - ZOOM_MIN) / (1 - ZOOM_MIN), 0, 1); // 가까이 갈수록 눈높이에서 보게
  const yaw = cam.yaw + cam.dragYaw, pitch = clamp((F?.pitch ?? cam.pitch - near * 0.2 + (P.poseKind === 'lie' ? (0.35 + near * 0.2) * P.poseK : 0)) + cam.dragPitch, 0.05, 1.2), dist = F?.dist ?? cam.dist * cam.zoom;
  // 가까이 갈수록 얼굴 높이를 보고, 앉거나 누우면 그만큼 낮게
  const eye = (F ? 1.1 : lerp(0.68, 1.1, clamp((cam.zoom - ZOOM_MIN) / (1 - ZOOM_MIN), 0, 1))) - (P.poseKind === 'lie' ? 0.35 : 0.1) * P.poseK + (P.jy || 0) * 0.5; // 높이 뛰면 반쯤 따라 올라가요
  lookAt.set(P.pos.x, P.pos.y + eye, P.pos.z);
  tmpA.set(P.pos.x - Math.sin(yaw) * Math.cos(pitch) * dist, P.pos.y + eye + Math.sin(pitch) * dist, P.pos.z - Math.cos(yaw) * Math.cos(pitch) * dist);
  // 나무나 집이 가리면 카메라를 앞으로 당김
  tmpB.subVectors(tmpA, lookAt); const full = tmpB.length(); tmpB.normalize();
  ray.set(lookAt, tmpB); ray.far = full;
  // 오두막 안에서는 오두막 벽에 카메라가 막히지 않음(카메라 쪽 벽이 낮아지므로)
  const hit = ray.intersectObjects(G.W.blockers, true).find((h) => h.object.visible && !(indoor && h.object.userData.cabinWall));
  if (hit) tmpA.copy(lookAt).addScaledVector(tmpB, Math.max(1.2, hit.distance - 0.3));
  // 행동 중에는 장소에 맞는 자리로
  const k = G.reduce ? 1 : Math.min(1, dt * 4.5);
  if (cam.override) {
    if (typeof cam.override.update === 'function') cam.override.update(dt);
    tmpA.copy(cam.override.pos); lookAt.copy(cam.override.look);
  }
  // 폭죽 올려다보기: 눈사람 뒤에서 낮게 앉아 하늘을 봐요. 걷거나 화면을 끌면 바로 돌아와요
  if (cam.peek && (cam.override || F || moving || look.dragging || now > cam.peek.until)) { cam.peek = null; G.onPeek?.(false); }
  if (cam.peek) {
    const q = cam.peek.at, ya = Math.atan2(q.x - P.pos.x, q.z - P.pos.z), D = 4.3;
    tmpA.set(P.pos.x - Math.sin(ya) * D, P.pos.y + 0.62, P.pos.z - Math.cos(ya) * D);
    const el = Math.atan2(q.y - tmpA.y, Math.hypot(q.x - tmpA.x, q.z - tmpA.z)) * 0.8;
    lookAt.set(tmpA.x + Math.sin(ya) * Math.cos(el) * 8, tmpA.y + Math.sin(el) * 8, tmpA.z + Math.cos(ya) * Math.cos(el) * 8);
    cam.yaw = ya;
  }
  if (!camInit) { curPos.copy(tmpA); curLook.copy(lookAt); camInit = true; }
  const ok = Math.min(1, dt * (G.reduce ? 60 : cam.override?.fast ? 7 : 3.2));
  const kf = F ? Math.min(1, dt * (G.reduce ? 60 : 8)) : k; // 썰매·리프트처럼 움직이는 중엔 바짝 따라감
  const ease = cam.override ? ok : cam.peek ? Math.min(1, dt * (G.reduce ? 60 : 2.6)) : kf;
  curPos.lerp(tmpA, ease); curLook.lerp(lookAt, ease);
  camera.position.copy(curPos); camera.lookAt(curLook);
}
export function snapCamera() { camInit = false; }
export function setYawBehind() { cam.yaw = G.player.heading; cam.dragYaw = 0; cam.dragPitch = 0; }
