// 🥠 4. 포춘쿠키 가게 · 포장된 쿠키 열기(서버 없이 브라우저에서만)
import * as THREE from 'three';
import { G, wait, esc, fmtDate, tween, easeOut, easeInOut, linear } from '../game.js';
import { send } from '../net.js';
import { openModal, closeModal, toast, sfx } from '../ui.js';
import { PLACES, VILLAGE, fortuneOf, kstDay } from '../../shared/rules.js';
import { begin, finish } from './common.js';
import { mountArt, snapArt, THEMES } from '../fortuneCard.js';

const spot = PLACES.shop;
// 하루 3개까지 열 수 있어요. 몇 개 열었는지는 이 기기에 날짜와 함께 기억해요.
export const COOKIES_PER_DAY = 3;
const openedKey = () => `sobok:cookie:${G.me.id}`;
const openedCount = () => {
  const v = localStorage.getItem(openedKey());
  if (v === kstDay()) return 1; // 예전 방식(하루 1개)으로 저장된 값
  try { const o = JSON.parse(v); return o?.day === kstDay() ? o.n : 0; } catch { return 0; }
};
// 오늘 마지막으로 연 쪽지. 운영자가 문구를 고쳐도 다시 볼 땐 열었던 그대로 보여요.
const lastOpened = () => { try { return JSON.parse(localStorage.getItem(openedKey())).f || null; } catch { return null; } };
const fortuneNth = (n) => fortuneOf(G.me.id, n ? `${kstDay()}#${n}` : kstDay(), G.fortunes); // 첫 쿠키는 예전과 같은 쪽지

export const shop = {
  key: 'shop',
  button() {
    const n = openedCount(), left = COOKIES_PER_DAY - n;
    return left > 0 ? { label: '포춘쿠키 열기', sub: `오늘 ${left}개 남았어요` } : { label: '오늘의 메시지 다시 보기', sub: '내일 또 3개를 열 수 있어요' };
  },

  async start() {
    const W = G.W, B = W.bakery;
    const face = Math.atan2(W.shopCounter.x - spot.x, W.shopCounter.z - spot.z);
    // 카메라: 눈사람 뒤 위쪽에서 가판대와 산타를 함께 비춤
    const camPos = B.toWorld(0.45, 2.85, 6.7), camLook = B.toWorld(-0.1, 1.3, 1.4);
    await begin('shop', { x: spot.x, z: spot.z, face, camera: { pos: camPos, look: camLook } });
    const n = openedCount();
    if (n >= COOKIES_PER_DAY) { showSlip(lastOpened() || fortuneNth(n - 1)); return; }
    const f = fortuneNth(n);
    sfx.bell();
    if (B.stock() === 0 || B.refilling) { B.santa.say('잠깐만요, 굽고 있어요!', 1800); toast('산타가 쿠키를 굽고 있어요. 금방 채워져요'); await B.whenStocked(); }
    else { B.santa.say('호호! 오늘의 메시지가 도착했어요', 1600); B.santa.wave(1.2); }
    await wait(500);
    const ck = B.takeFrom();
    if (!ck) { finish(); return; }
    send({ t: 'fx', kind: 'cookie', d: {} });
    await openCookie(ck, camPos, camLook);
    localStorage.setItem(openedKey(), JSON.stringify({ day: kstDay(), n: n + 1, f }));
    toast(n + 1 < COOKIES_PER_DAY ? `오늘 쿠키가 ${COOKIES_PER_DAY - n - 1}개 더 남았어요` : '오늘의 쿠키를 모두 열었어요', 2200);
    B.afterTake();
    showSlip(f, () => ck.removeFromParent());
  },
  onFx(peer, kind) { if (kind === 'cookie') G.W.bakery.peerTake(); },
};

// 포장된 쿠키가 붕 떠올라 → 리본이 스르르 풀리고 → 비닐이 꽃잎처럼 열리고 → 쿠키가 톡 갈라지며 반짝
async function openCookie(ck, camPos, camLook) {
  const W = G.W, cam = G.camera, u = ck.userData;
  // 화면 폭에 맞춰 카메라 앞 거리 정하기(세로 화면은 조금 더 멀리)
  const hf = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2) * cam.aspect);
  const d = THREE.MathUtils.clamp(0.55 / (2 * Math.tan(hf / 2)), 1.1, 3.0);
  // 카메라가 아직 움직이는 중일 수 있어서, 매 프레임 실제 카메라 화면 한가운데를 다시 잡아요
  const cp = new THREE.Vector3(), dir = new THREE.Vector3();
  const aim = (out) => { cam.getWorldPosition(cp); cam.getWorldDirection(dir); return out.copy(cp).addScaledVector(dir, d); };
  const from = ck.position.clone(), s0 = ck.scale.x, S1 = 1.15, tgt = new THREE.Vector3();
  const yaw0 = ck.rotation.y; let spin = 0;
  const face = () => Math.atan2(cp.x - ck.position.x, cp.z - ck.position.z);
  ck.rotation.set(0, yaw0, 0);
  const label = G.player.label; if (label) label.visible = false; // 이름표가 쿠키를 가리지 않게
  sfx.whoosh();
  await tween(950, (k) => {
    const e = easeOut(k); aim(tgt);
    ck.position.lerpVectors(from, tgt, e); ck.position.y += Math.sin(k * Math.PI) * 0.18;
    ck.scale.setScalar(s0 + (S1 - s0) * e); spin = (1 - e) * Math.PI * 2; ck.rotation.y = face() + spin * (1 - e) + (yaw0 - face()) * (1 - e) * (1 - e);
  }, linear);
  let hover = true;
  (async () => { const t0 = performance.now(); while (hover && ck.parent) { const t = (performance.now() - t0) / 1000; aim(ck.position); ck.position.y += Math.sin(t * 3) * 0.02; ck.rotation.y = face(); await wait(16); } })();
  await wait(150);
  // 리본 풀기
  sfx.rustle();
  const ky = u.knot.position.y, ty = u.tails.map((t) => t.position.y);
  await tween(700, (k) => {
    u.loops.forEach((l, i) => { const s = i ? 1 : -1; l.scale.set(1 - k, (1 - k) * 0.72, 1 - k); l.rotation.z = s * (0.85 + k * 2.4); l.position.x = s * (0.038 + k * 0.05); });
    u.tails.forEach((t, i) => { const s = i ? 1 : -1; t.position.y = ty[i] - k * k * 0.3; t.position.x = s * (0.024 + k * 0.07); t.rotation.z = s * (0.28 + k * 1.6); });
    u.knot.scale.set(1.04 + k * 0.7, 1.04 + k * 0.7, 1); u.knot.position.y = ky - k * 0.12;
    u.ribbon.opacity = 1 - k;
  }, linear);
  // 포장 열기
  sfx.pop();
  const tY = u.tuft.position.y;
  await tween(520, (k) => {
    const e = easeOut(k);
    u.petals.forEach((p) => p.quaternion.setFromAxisAngle(p.userData.axis, e * 1.95));
    u.tuft.position.y = tY + e * 0.25; u.tuft.scale.setScalar(Math.max(0.01, 1 - e));
    u.cello.opacity = 0.4 * (1 - k * 0.45);
  }, linear);
  // 쿠키가 톡 갈라지며 진동과 함께 반짝!
  sfx.crack(); sfx.sparkle(); setTimeout(() => sfx.chime(), 120);
  navigator.vibrate?.([35, 40, 90]);
  flash();
  W.burst(u.ck.getWorldPosition(new THREE.Vector3()), { color: 0xffe08a, n: 46, speed: 1.5, up: 1.4, size: 0.09, gravity: -1.2, life: 1.1 });
  W.burst(u.ck.getWorldPosition(new THREE.Vector3()), { color: 0xffffff, n: 18, speed: 0.9, up: 1.0, size: 0.06, gravity: -0.6, life: 0.9 });
  u.slip.visible = true;
  await tween(380, (k) => {
    const e = easeOut(k);
    // 두 쪽이 양옆으로 벌어지며 입이 서로 마주 보고, 가운데로 쪽지가 쏙
    u.a.position.x = -e * 0.075; u.b.position.x = e * 0.075; u.a.rotation.z = -e * 0.3; u.b.rotation.z = e * 0.3;
    u.a.rotation.y = e * 0.35; u.b.rotation.y = -e * 0.35;
    u.slip.scale.set(0.3 + e * 0.7, 1, 1); u.slip.position.set(e * 0.02, -0.01 + e * 0.03, 0.01); u.slip.rotation.z = -0.15 + Math.sin(k * 9) * 0.1 * (1 - k);
  }, linear);
  await wait(450);
  hover = false;
  if (label) label.visible = true;
}

// 화면이 반짝: 가운데서 퍼지는 따뜻한 빛
function flash() {
  const el = document.createElement('div'); el.className = 'fx-flash'; document.body.appendChild(el);
  el.animate([{ opacity: 0 }, { opacity: 0.9, offset: 0.25 }, { opacity: 0 }], { duration: 650, easing: 'ease-out' }).onfinish = () => el.remove();
}

// 카드: 위에는 오늘의 메시지, 가운데는 메시지와 어울리는 3D 그림, 아래에는 소복소복 로고. 버튼(사진으로 저장·닫기)은 그대로.
function showSlip(f, cleanup) {
  const th = THEMES[f.theme];
  let stop = null;
  const s = openModal(`<div class="fcard" style="--tint:${th.tint}">
      <p class="fcard-kicker">오늘, 당신에게 도착한 작은 메시지.</p>
      <p class="fcard-msg">${esc(f.text)}</p>
      <div class="fcard-art" aria-hidden="true"></div>
      <img class="fcard-logo" src="./img/logo.webp" alt="SobokSobok">
    </div>
    <div class="row center"><button class="btn" type="button" id="save">사진으로 저장</button><button class="btn btn-primary" type="button" id="ok">닫기</button></div>`,
  { center: true, onClose: () => { stop?.(); cleanup?.(); eatAndFinish(); } });
  s.classList.add('fcard-sheet');
  stop = mountArt(s.querySelector('.fcard-art'), f.theme, f.seed);
  s.querySelector('#ok').addEventListener('click', () => closeModal());
  s.querySelector('#save').addEventListener('click', () => saveImage(f));
}
// 카드를 닫으면 눈사람이 활짝 웃으며 콩 뛰어 한 바퀴 빙그르르
async function eatAndFinish() {
  const P = G.player, W = G.W;
  const c = W.shopCounter, dx = c.x - P.pos.x, dz = c.z - P.pos.z, l = Math.hypot(dx, dz) || 1, fx = dx / l, fz = dz / l;
  // 카메라를 눈사람 앞쪽(가게 반대편)으로 옮겨 얼굴이 보이게
  G.cam.override = { pos: new THREE.Vector3(P.pos.x - fx * 3.0 + fz * 0.6, P.pos.y + 1.7, P.pos.z - fz * 3.0 - fx * 0.6), look: new THREE.Vector3(P.pos.x, P.pos.y + 0.85, P.pos.z) };
  P.faceTo = undefined; P.setExpr('smile', 2600); sfx.crunch();
  if (P.label) P.label.visible = false; // 이름표가 웃는 얼굴을 가리지 않게
  const h0 = P.heading, h1 = Math.atan2(-fx, -fz), d0 = ((h1 - h0 + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  await tween(320, (k) => { P.heading = h0 + d0 * k; }); // 카메라 쪽으로 돌아봄
  await wait(150);
  sfx.chime(); P.jump();
  W.burst(P.pos.clone().add(new THREE.Vector3(0, 1.0, 0)), { color: 0xffe08a, n: 24, speed: 1.2, up: 1.6, size: 0.09, gravity: -1.5, life: 1.0 });
  let hopped = false;
  await tween(900, (k) => { P.heading = h1 + k * Math.PI * 2; if (!hopped && k > 0.5) { hopped = true; P.jump(); } }, easeInOut);
  P.heading = h1; P.wave?.();
  await wait(650);
  if (P.label) P.label.visible = true;
  finish();
}

// 저장: 화면의 카드와 같은 모양(메시지 · 3D 그림 · 로고)을 한 장의 그림으로
const loadImg = (src) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
async function saveImage(f) {
  const W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d');
  const th = THEMES[f.theme];
  x.fillStyle = '#151a35'; x.fillRect(0, 0, W, H);
  const pad = 56, cw = W - pad * 2, ch = H - pad * 2;
  const g = x.createLinearGradient(0, pad, 0, pad + ch); g.addColorStop(0, '#ffffff'); g.addColorStop(0.55, th.tint); g.addColorStop(1, '#f5f7ff');
  x.fillStyle = g; x.beginPath(); x.roundRect(pad, pad, cw, ch, 56); x.fill();
  x.textAlign = 'center'; x.fillStyle = '#435cf5'; x.font = '600 34px Pretendard, sans-serif'; x.fillText('오늘, 당신에게 도착한 작은 메시지.', W / 2, pad + 110);
  x.fillStyle = '#151a35'; x.font = '600 60px Pretendard, sans-serif';
  const lines = []; let line = '';
  for (const w of f.text.split(' ')) { const t = line ? line + ' ' + w : w; if (x.measureText(t).width > cw - 140 && line) { lines.push(line); line = w; } else line = t; }
  lines.push(line); lines.forEach((l, i) => x.fillText(l, W / 2, pad + 210 + i * 82));
  const art = snapArt();
  if (art) { const aw = 860, ah = aw * art.height / art.width; x.drawImage(art, (W - aw) / 2, pad + 230 + lines.length * 82, aw, ah); }
  const logo = await loadImg('./img/logo.webp');
  if (logo) { const lw = 300, lh = lw * logo.height / logo.width; x.drawImage(logo, (W - lw) / 2, pad + ch - 70 - lh, lw, lh); }
  x.fillStyle = '#5c6180'; x.font = '600 28px Pretendard, sans-serif'; x.fillText(`${G.me.id} · ${fmtDate(Date.now())}`, W / 2, pad + ch - 34);
  const blob = await new Promise((r) => cv.toBlob(r, 'image/png'));
  const file = new File([blob], `sobok-cookie-${kstDay()}.png`, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: VILLAGE.ko }); return; } catch {} }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast('그림을 저장했어요');
}
