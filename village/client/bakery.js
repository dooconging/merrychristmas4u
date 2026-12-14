// 🥠 포춘쿠키 가게: 앞이 트인 아늑한 빵집.
// 오븐, 선반, 작업대, 가판대(포장된 쿠키), 계산대, 그리고 쿠키를 굽는 산타 점원.
// 가판대의 쿠키가 다 떨어지면 산타가 오븐에서 새로 구워 채워 넣어요.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G, tween, wait, lerp, angDiff, easeOut, linear } from './game.js';
import { sfx } from './sound.js';
import { PLACES } from '../shared/rules.js';

// 가게 자리: 손님(눈사람)이 서는 곳 앞쪽으로 3.1m. 가게 정면(+z)은 마을 가운데를 바라봐요.
export const BAKERY = (() => {
  const s = PLACES.shop, l = Math.hypot(s.x, s.z), dx = s.x / l, dz = s.z / l;
  return { x: s.x + dx * 3.1, z: s.z + dz * 3.1, rot: Math.atan2(-dx, -dz), W: 7, D: 5, H: 3 };
})();

const at = (m, x, y, z) => { m.position.set(x, y, z); return m; };
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o });
const box = (w, h, d, m, x, y, z) => at(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m), x, y, z);
const cyl = (rt, rb, h, m, x, y, z, seg = 14) => at(new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m), x, y, z);
const ball = (r, m, x, y, z, seg = 12) => at(new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(6, seg * 0.7 | 0)), m), x, y, z);
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const FONT = 'Pretendard, "Apple SD Gothic Neo", sans-serif';

// ── 포장된 포춘쿠키: 반짝이 비닐 주머니, 위를 묶은 리본 나비매듭, 안에 노릇한 쿠키
const RIBBONS = [0xd8343c, 0xe8b33a, 0x2f8a52, 0xf07aa8, 0x3d8fd6];
const CELLO = [0xfff2f2, 0xfffbe6, 0xf0fff3, 0xfff0f8, 0xf0f6ff];
const R = 0.13;
// 포춘쿠키: 둥그스름한 원뿔 두 쪽이 가운데서 입을 맞댄 모양(갈라지면 속이 빈 원뿔 두 개)
const cookieTex = canvasTex(128, 128, (x, w, h) => {
  x.fillStyle = '#eaa95b'; x.fillRect(0, 0, w, h);
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,214,150,.35)'); g.addColorStop(1, 'rgba(190,110,40,.25)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 500; i++) { x.fillStyle = i % 3 ? 'rgba(170,95,35,.22)' : 'rgba(255,230,180,.3)'; x.fillRect((i * 53) % w, (i * 97) % h, 1 + (i % 2), 1); }
});
export const cookieMat = new THREE.MeshStandardMaterial({ map: cookieTex, roughness: 0.62, side: THREE.DoubleSide, emissive: 0x6a3a10, emissiveIntensity: 0.14 });
// 반쪽: 끝(-x)은 둥글게 뾰족하고 입(원점)으로 갈수록 볼록하게 넓어지는 원뿔. 앞뒤로 살짝 납작하고 끝이 아래로 처짐.
function cookieHalf(L, R) {
  const pts = []; // 가운데가 가장 볼록, 입은 조금 좁아 접힌 자리가 오목
  for (let i = 0; i <= 16; i++) { const t = i / 16; pts.push(new THREE.Vector2(Math.max(0.0005, R * Math.pow(Math.sin(t * Math.PI * 0.72), 0.62)), -L + t * L)); }
  const g = new THREE.LatheGeometry(pts, 24);
  g.rotateZ(-Math.PI / 2); // 축을 x로: 끝 -x, 입 원점
  g.scale(1, 1, 0.68);
  // 끝으로 갈수록 아래로 휘게(입 위쪽은 가운데로 모이고, 끝은 처져서 둥근 'M' 모양)
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setY(i, p.getY(i) - 3.2 * x * x); }
  g.rotateZ(-0.07);
  g.translate(0.004, 0, 0);
  g.computeVertexNormals();
  return g;
}
const flipWinding = (g) => { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } return g; };
const halfGeo = cookieHalf(0.095, 0.07);
export const cookieGeo = (() => { const a = cookieHalf(0.095, 0.07), b = flipWinding(cookieHalf(0.095, 0.07).scale(-1, 1, 1)); const m = mergeGeometries([a, b]); m.computeBoundingSphere(); return m; })();
const COOKIE_LIFT = 0.066; // 쟁반 위에 세울 때 바닥까지 높이
const petalGeos = [0, 1, 2, 3].map((i) => { const g = new THREE.SphereGeometry(R, 7, 9, i * Math.PI / 2, Math.PI / 2, 0.13 * Math.PI, 0.87 * Math.PI); g.translate(0, R, 0); return g; });
const tuftGeo = new THREE.CylinderGeometry(0.075, 0.048, 0.09, 12, 1, true);
const knotGeo = new THREE.TorusGeometry(0.05, 0.013, 6, 18);
const loopGeo = new THREE.TorusGeometry(0.04, 0.012, 6, 14);
const tailGeo = new THREE.BoxGeometry(0.022, 0.1, 0.005);
const slipTex = canvasTex(256, 56, (x, w, h) => { x.fillStyle = '#fffdf6'; x.fillRect(0, 0, w, h); x.fillStyle = '#d8343c'; for (let i = 0; i < 7; i++) x.fillRect(24 + i * 30, 22, 18, 5); x.fillStyle = '#e8b33a'; x.fillRect(24, 34, 120, 4); });
const slipMat = new THREE.MeshStandardMaterial({ map: slipTex, roughness: 0.9, side: THREE.DoubleSide, emissive: 0xffffff, emissiveIntensity: 0.15 });
const slipGeo = new THREE.PlaneGeometry(0.2, 0.045);

export function makeWrappedCookie(i) {
  const g = new THREE.Group();
  const ribbon = mat(RIBBONS[i % RIBBONS.length], { roughness: 0.4, metalness: 0.1, transparent: true });
  const cello = new THREE.MeshStandardMaterial({ color: CELLO[i % CELLO.length], roughness: 0.1, metalness: 0.05, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide, emissive: 0xffffff, emissiveIntensity: 0.1 });
  const ck = new THREE.Group(); ck.position.y = 0.13; ck.rotation.x = -0.12; g.add(ck);
  const a = new THREE.Mesh(halfGeo, cookieMat);
  const b = new THREE.Mesh(halfGeo, cookieMat); b.scale.x = -1;
  const slip = new THREE.Mesh(slipGeo, slipMat); slip.visible = false;
  ck.add(a, b, slip);
  const petals = petalGeos.map((geo, k) => { const p = new THREE.Mesh(geo, cello); const ph = k * Math.PI / 2 + Math.PI / 4; p.userData.axis = new THREE.Vector3(Math.sin(ph), 0, Math.cos(ph)); p.renderOrder = 2; g.add(p); return p; });
  const tuft = at(new THREE.Mesh(tuftGeo, cello), 0, 0.293, 0); tuft.renderOrder = 2; g.add(tuft);
  const knot = at(new THREE.Mesh(knotGeo, ribbon), 0, 0.252, 0); knot.rotation.x = Math.PI / 2; knot.scale.set(1.04, 1.04, 1); g.add(knot);
  const loops = [-1, 1].map((s) => { const l = at(new THREE.Mesh(loopGeo, ribbon), s * 0.038, 0.278, 0.03); l.rotation.set(0, s * 0.35, s * 0.85); l.scale.set(1, 0.72, 1); g.add(l); return l; });
  const tails = [-1, 1].map((s) => { const t = at(new THREE.Mesh(tailGeo, ribbon), s * 0.024, 0.205, 0.05); t.rotation.z = s * 0.28; g.add(t); return t; });
  g.userData = { ck, a, b, slip, petals, tuft, knot, loops, tails, ribbon, cello };
  return g;
}

// ── 산타 점원: 동글동글한 몸, 흰 수염, 볼 발그레, 앞치마, 기울어진 모자
function makeSanta() {
  const red = mat(0xd42f35, { roughness: 0.75 }), white = mat(0xfffcf6, { roughness: 0.95 }), skin = mat(0xf8d0b2, { roughness: 0.7 });
  const black = mat(0x2a2224, { roughness: 0.55 }), gold = mat(0xf2c14e, { metalness: 0.6, roughness: 0.35 }), pink = mat(0xff8f9c, { roughness: 0.9 });
  const apronM = mat(0xfff7ea, { roughness: 0.95 }), woodM = mat(0xc89462, { roughness: 0.7 }), tin = mat(0xb8bcc4, { metalness: 0.6, roughness: 0.35 });
  const root = new THREE.Group(), bob = new THREE.Group(); root.add(bob);
  for (const s of [-1, 1]) {
    const bt = ball(0.1, black, s * 0.13, 0.07, 0.03); bt.scale.set(1, 0.7, 1.35); bob.add(bt);
    bob.add(cyl(0.085, 0.085, 0.18, red, s * 0.13, 0.2, 0, 10));
  }
  const body = ball(0.37, red, 0, 0.6, 0, 22); body.scale.set(1, 1.02, 0.9); bob.add(body);
  const hem = at(new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.06, 8, 24), white), 0, 0.3, 0); hem.rotation.x = Math.PI / 2; hem.scale.set(1, 0.9, 1); bob.add(hem);
  const apron = at(new THREE.Mesh(new THREE.CylinderGeometry(0.378, 0.33, 0.3, 22, 1, true, -1.0, 2.0), apronM), 0, 0.4, 0); apron.scale.z = 0.92; apronM.side = THREE.DoubleSide; bob.add(apron);
  const belt = cyl(0.372, 0.372, 0.08, black, 0, 0.56, 0, 22); belt.scale.z = 0.9; bob.add(belt);
  bob.add(box(0.12, 0.09, 0.02, gold, 0, 0.56, 0.336));
  const badge = at(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.015, 14), cookieMat), 0, 0.43, 0.322); badge.rotation.x = Math.PI / 2 - 0.25; bob.add(badge);
  // 머리
  const head = new THREE.Group(); head.position.y = 1.07; bob.add(head);
  head.add(ball(0.25, skin, 0, 0, 0, 20));
  const eyes = [-1, 1].map((s) => { const e = ball(0.027, black, s * 0.085, 0.05, 0.226, 8); e.scale.y = 1.3; head.add(e); return e; });
  for (const s of [-1, 1]) {
    const br = box(0.075, 0.022, 0.02, white, s * 0.088, 0.112, 0.22); br.rotation.z = -s * 0.22; head.add(br);
    const ch = ball(0.05, pink, s * 0.14, -0.015, 0.19, 10); ch.scale.set(1, 0.7, 0.5); head.add(ch);
    const mu = at(new THREE.Mesh(new THREE.CapsuleGeometry(0.034, 0.07, 4, 8), white), s * 0.062, -0.055, 0.236); mu.rotation.z = s * 1.25; head.add(mu);
    head.add(ball(0.1, white, s * 0.21, -0.03, -0.05, 10));
  }
  head.add(ball(0.045, mat(0xf2a48c, { roughness: 0.6 }), 0, 0.0, 0.252, 10));
  const beard = ball(0.23, white, 0, -0.15, 0.07, 16); beard.scale.set(1.08, 1.0, 0.75); head.add(beard);
  const hat = new THREE.Group(); hat.position.set(0, 0.12, -0.01); hat.rotation.x = -0.15; head.add(hat);
  const trim = at(new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.055, 8, 22), white), 0, 0.02, 0); trim.rotation.x = Math.PI / 2; hat.add(trim);
  const flop = new THREE.Group(); flop.position.y = 0.04; flop.rotation.z = -0.42; hat.add(flop);
  flop.add(at(new THREE.Mesh(new THREE.ConeGeometry(0.235, 0.44, 18), red), 0, 0.22, 0), ball(0.068, white, 0, 0.45, 0, 10));
  // 팔(어깨에서 돌아감)
  const arm = (s) => {
    const g = new THREE.Group(); g.position.set(s * 0.33, 0.8, 0); bob.add(g);
    g.add(at(new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.2, 4, 10), red), 0, -0.14, 0));
    const cuff = at(new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.03, 6, 14), white), 0, -0.28, 0); cuff.rotation.x = Math.PI / 2; g.add(cuff);
    g.add(ball(0.072, white, 0, -0.335, 0, 10));
    return g;
  };
  const armL = arm(-1), armR = arm(1);
  // 밀대, 쟁반
  const pin = new THREE.Group(); pin.position.set(0, 0.6, 0.4); bob.add(pin);
  { const c = cyl(0.042, 0.042, 0.36, woodM, 0, 0, 0); c.rotation.z = Math.PI / 2; pin.add(c); for (const s of [-1, 1]) { const h = cyl(0.016, 0.016, 0.1, woodM, s * 0.23, 0, 0, 8); h.rotation.z = Math.PI / 2; pin.add(h); } }
  const tray = new THREE.Group(); tray.position.set(0, 0.64, 0.42); tray.visible = false; bob.add(tray);
  tray.add(box(0.56, 0.025, 0.34, tin, 0, 0, 0));
  for (let i = 0; i < 6; i++) { const c = new THREE.Mesh(cookieGeo, cookieMat); c.position.set(-0.18 + (i % 3) * 0.18, COOKIE_LIFT, -0.07 + Math.floor(i / 3) * 0.14); c.rotation.set(0, 0.3 * i - 0.6, 0); tray.add(c); }
  // 말풍선
  const bubbleTex = canvasTex(512, 160, () => {});
  const bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: bubbleTex, depthTest: false, transparent: true }));
  bubble.scale.set(1.5, 0.47, 1); bubble.position.y = 1.95; bubble.renderOrder = 12; bubble.visible = false; root.add(bubble);

  const S = { root, bob, head, eyes, armL, armR, pin, tray, mode: 'roll', time: 0, walkK: 0, waveT: 0, sayT: 0, reach: 0, blink: 2 };
  S.say = (text, ms = 1800) => {
    const c = bubbleTex.image, x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height);
    x.font = `800 46px ${FONT}`; const tw = Math.min(480, x.measureText(text).width + 56), bx = (512 - tw) / 2;
    x.fillStyle = 'rgba(40,30,30,.18)'; x.beginPath(); x.roundRect(bx + 3, 10, tw, 108, 40); x.fill();
    x.fillStyle = '#fffaf2'; x.beginPath(); x.roundRect(bx, 6, tw, 108, 40); x.fill();
    x.beginPath(); x.moveTo(236, 110); x.lineTo(256, 150); x.lineTo(278, 110); x.fill();
    x.fillStyle = '#7a2a2c'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 256, 62, 450);
    bubbleTex.needsUpdate = true; bubble.visible = true; S.sayT = ms / 1000;
  };
  S.wave = (sec = 1.4) => { S.waveT = sec; };
  S.turnTo = (h, ms = 260) => { const h0 = root.rotation.y, d = angDiff(h0, h); return tween(ms, (k) => { root.rotation.y = h0 + d * k; }); };
  S.walkTo = async (x, z) => {
    const p0 = root.position.clone(), dx = x - p0.x, dz = z - p0.z, dist = Math.hypot(dx, dz);
    if (dist < 0.02) return;
    await S.turnTo(Math.atan2(dx, dz), 220);
    const prev = S.mode; S.mode = 'walk';
    await tween(dist / 1.1 * 1000, (k) => { root.position.set(p0.x + dx * k, p0.y, p0.z + dz * k); }, linear);
    S.mode = prev === 'roll' ? 'idle' : prev;
  };
  S.update = (dt) => {
    S.time += dt; const t = S.time;
    let aL = 0, aR = 0, zL = -0.3, zR = 0.3, by = 0, bz = 0, hx = 0;
    S.pin.visible = S.mode === 'roll';
    if (S.mode === 'roll') { // 작업대에서 반죽을 밀어요
      const k = Math.sin(t * 4.6);
      aL = aR = -1.0 + k * 0.22; zL = -0.1; zR = 0.1; S.pin.position.z = 0.42 + k * 0.07; by = Math.abs(k) * 0.012; bz = Math.sin(t * 2.3) * 0.035; hx = 0.22 + Math.sin(t * 2.3) * 0.04;
    } else if (S.mode === 'walk') {
      S.walkK += dt * 9; const k = Math.sin(S.walkK);
      aL = k * 0.5; aR = -k * 0.5; by = Math.abs(k) * 0.06; bz = k * 0.05;
    } else { by = Math.sin(t * 2) * 0.008; bz = Math.sin(t * 1.4) * 0.025; }
    if (S.reach > 0) { aL = aR = -1.25 * S.reach + aL * (1 - S.reach); zL = -0.12; zR = 0.12; }
    if (S.tray.visible) { aL = aR = -1.2; zL = -0.16; zR = 0.16; }
    if (S.waveT > 0) { S.waveT -= dt; zR = 2.55 + Math.sin(t * 14) * 0.38; aR = 0; hx = -0.05; }
    S.armL.rotation.set(aL, 0, zL); S.armR.rotation.set(aR, 0, zR);
    S.bob.position.y = by; S.bob.rotation.z = bz; S.head.rotation.x = hx;
    S.blink -= dt; const sh = S.blink < 0.12 ? 0.15 : 1.3; for (const e of S.eyes) e.scale.y = sh; if (S.blink < 0) S.blink = 2 + Math.random() * 3;
    if (S.sayT > 0) { S.sayT -= dt; bubble.position.y = 1.95 + Math.sin(t * 3) * 0.03; if (S.sayT <= 0) bubble.visible = false; }
  };
  return S;
}

// ── 가게 짓기
export function buildBakery(scene, W, { obb, circle, dotTex }) {
  const { x: bx, z: bz, rot, H } = BAKERY, hw = BAKERY.W / 2, hd = BAKERY.D / 2;
  const shop = new THREE.Group(); shop.position.set(bx, 0, bz); shop.rotation.y = rot; scene.add(shop);
  shop.updateMatrixWorld();
  const toWorld = (x, y, z) => shop.localToWorld(new THREE.Vector3(x, y, z));
  const block = (m) => { W.blockers.push(m); return m; };

  // 재료
  const plaster = canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#f7ead3'; x.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${150 + (i % 60)},${110 + (i % 40)},80,${0.03 + (i % 5) * 0.01})`; x.fillRect((i * 97) % w, (i * 57) % h, 2 + (i % 3), 2); } });
  plaster.wrapS = plaster.wrapT = THREE.RepeatWrapping; plaster.repeat.set(2, 1);
  const wallM = new THREE.MeshStandardMaterial({ map: plaster, roughness: 0.95 });
  const beamM = mat(0x6b4429, { roughness: 0.8 }), woodM = mat(0x9a6b45), woodL = mat(0xd2a676, { roughness: 0.7 }), cream = mat(0xfff6e6, { roughness: 0.8 });
  const redM = mat(0xc8373d, { roughness: 0.7 }), greenM = mat(0x2f6b4c, { roughness: 0.8 }), goldM = mat(0xf2c14e, { metalness: 0.55, roughness: 0.35 });
  const brick = canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#e9d8c4'; x.fillRect(0, 0, w, h); const bh = 32, bw = 64; for (let r = 0; r < 8; r++) for (let c = -1; c < 5; c++) { const ox = (r % 2) * bw / 2; x.fillStyle = ['#b6563f', '#a64a37', '#c0644a', '#9d4434'][(r * 3 + c * 7 + 9) % 4]; x.fillRect(c * bw + ox + 3, r * bh + 3, bw - 6, bh - 6); } });
  brick.wrapS = brick.wrapT = THREE.RepeatWrapping;
  const brickM = (rx, ry) => { const t = brick.clone(); t.repeat.set(rx, ry); t.needsUpdate = true; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }); };
  const checker = canvasTex(128, 128, (x, w, h) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) % 2 ? '#c9524f' : '#fbefdc'; x.fillRect(i * 32, j * 32, 32, 32); } });
  checker.wrapS = checker.wrapT = THREE.RepeatWrapping; checker.repeat.set(3.5, 2.5);
  const shingle = canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#7d2f2b'; x.fillRect(0, 0, w, h); for (let r = 0; r < 8; r++) for (let c = -1; c < 9; c++) { const ox = (r % 2) * 16; x.fillStyle = ['#a8443a', '#963b33', '#b24c40'][(r + c * 2 + 6) % 3]; x.beginPath(); x.arc(c * 32 + ox + 16, r * 32 + 14, 15, 0, Math.PI); x.lineTo(c * 32 + ox + 1, r * 32); x.lineTo(c * 32 + ox + 31, r * 32); x.fill(); } });
  shingle.wrapS = shingle.wrapT = THREE.RepeatWrapping; shingle.repeat.set(3, 4);
  const shingleM = new THREE.MeshStandardMaterial({ map: shingle, roughness: 0.85 });
  const snowM = mat(0xfbfdff, { roughness: 0.9 });

  // 바닥: 빨강·크림 체크 타일, 낮은 돌 기단
  shop.add(box(BAKERY.W + 0.3, 0.14, BAKERY.D + 0.3, mat(0x8f8a86, { roughness: 0.95 }), 0, 0.06, 0));
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(BAKERY.W, BAKERY.D), new THREE.MeshStandardMaterial({ map: checker, roughness: 0.6 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = 0.135; shop.add(floor);

  // 벽(뒤, 양옆)과 나무 뼈대
  shop.add(block(box(BAKERY.W + 0.2, H, 0.2, wallM, 0, H / 2, -hd)));
  for (const s of [-1, 1]) shop.add(block(box(0.2, H, BAKERY.D, wallM, s * hw, H / 2, 0)));
  for (const s of [-1, 1]) {
    shop.add(block(box(0.26, H + 0.05, 0.26, beamM, s * hw, H / 2, hd)), box(0.26, H + 0.05, 0.26, beamM, s * hw, H / 2, -hd));
    shop.add(box(0.06, 0.16, BAKERY.D, beamM, s * (hw + 0.11), 1.2, 0), box(0.06, 0.16, BAKERY.D, beamM, s * (hw - 0.11), 2.9, 0));
  }
  shop.add(box(BAKERY.W, 0.16, 0.06, beamM, 0, 1.2, -hd - 0.11), box(BAKERY.W, 0.16, 0.06, beamM, 0, 2.9, -hd + 0.11));
  shop.add(block(box(BAKERY.W + 0.3, 0.32, 0.28, beamM, 0, H - 0.14, hd)));

  // 지붕: 앞뒤로 긴 박공지붕, 붉은 비늘 기와 위에 눈
  const rise = 1.35, run = hw + 0.35, slope = Math.atan2(rise, run), len = Math.hypot(run, rise) + 0.1;
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(len, 0.12, BAKERY.D + 0.9), [beamM, beamM, shingleM, beamM, beamM, beamM]);
    p.position.set(s * run / 2, H + rise / 2 + 0.04, 0.15); p.rotation.z = -s * slope; shop.add(block(p));
    const sn = new THREE.Mesh(new THREE.BoxGeometry(len * 0.62, 0.07, BAKERY.D + 0.95), snowM);
    sn.position.set(s * run * 0.33, H + rise * 0.69 + 0.13, 0.15); sn.rotation.z = -s * slope; shop.add(sn);
  }
  shop.add(box(0.2, 0.2, BAKERY.D + 1.0, beamM, 0, H + rise + 0.05, 0.15), box(0.36, 0.12, BAKERY.D + 1.0, snowM, 0, H + rise + 0.17, 0.15));
  const gable = new THREE.Shape(); gable.moveTo(-hw - 0.1, 0); gable.lineTo(hw + 0.1, 0); gable.lineTo(0, rise); gable.lineTo(-hw - 0.1, 0);
  for (const z of [hd + 0.02, -hd]) { const gm = new THREE.Mesh(new THREE.ShapeGeometry(gable), new THREE.MeshStandardMaterial({ map: plaster, roughness: 0.95, side: THREE.DoubleSide })); gm.position.set(0, H, z); shop.add(block(gm)); }

  // 간판
  const signTex = canvasTex(640, 160, (x, w, h) => {
    x.fillStyle = '#24533c'; x.beginPath(); x.roundRect(0, 0, w, h, 30); x.fill(); x.strokeStyle = '#f2c14e'; x.lineWidth = 8; x.beginPath(); x.roundRect(10, 10, w - 20, h - 20, 22); x.stroke();
    x.fillStyle = '#ffe2a6'; x.textAlign = 'center'; x.textBaseline = 'middle'; let fs = 70; do { x.font = `800 ${fs}px ${FONT}`; } while (x.measureText(PLACES.shop.name).width > w - 200 && (fs -= 2) > 48); x.fillText(PLACES.shop.name, w / 2 + 30, h / 2 - 8);
    x.font = `700 22px ${FONT}`; x.fillStyle = '#f7c6a0'; x.fillText('FORTUNE COOKIE BAKERY', w / 2 + 30, h / 2 + 46);
    x.fillStyle = '#e3a956'; x.beginPath(); x.ellipse(92, h / 2, 40, 28, 0, Math.PI * 0.05, Math.PI * 1.95); x.fill(); x.strokeStyle = '#a8662a'; x.lineWidth = 5; x.beginPath(); x.moveTo(92, h / 2 - 26); x.lineTo(84, h / 2 + 2); x.stroke();
  });
  shop.add(at(new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.65), new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.6, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 0.18 })), 0, H + 0.48, hd + 0.08));

  // 차양: 빨강·크림 줄무늬, 물결 끝단
  const stripe = canvasTex(512, 64, (x, w, h) => { for (let i = 0; i < 14; i++) { x.fillStyle = i % 2 ? '#fff6ea' : '#d83f45'; x.fillRect(i * w / 14, 0, w / 14 + 1, h); } });
  const awn = new THREE.Mesh(new THREE.BoxGeometry(BAKERY.W + 0.1, 0.05, 0.75), new THREE.MeshStandardMaterial({ map: stripe, roughness: 0.8 }));
  awn.position.set(0, H - 0.36, hd + 0.4); awn.rotation.x = 0.36; shop.add(awn);
  const valTex = canvasTex(512, 64, (x, w, h) => { for (let i = 0; i < 14; i++) { x.fillStyle = i % 2 ? '#fff6ea' : '#d83f45'; x.fillRect(i * w / 14, 0, w / 14 + 1, h); } x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 14; i++) { x.beginPath(); x.arc((i + 1) * w / 14, h + 6, w / 28, 0, Math.PI * 2); x.fill(); } });
  shop.add(at(new THREE.Mesh(new THREE.PlaneGeometry(BAKERY.W + 0.1, 0.22), new THREE.MeshStandardMaterial({ map: valTex, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.8 })), 0, H - 0.6, hd + 0.75));
  // 차양 아래 종이 등
  const paperLamp = new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xff9a3c, emissiveIntensity: 1.2 });
  W.shopLamps = [];
  for (const s of [-1, 1]) { const l = ball(0.19, paperLamp, s * 2.95, 2.1, hd + 0.62, 14); l.scale.y = 1.25; shop.add(l); W.shopLamps.push(l); }

  // 반짝이는 줄전구(대들보 앞, 차양 끝)
  const ledPos = [], ledCol = [], PAL = [[1, 0.78, 0.4], [1, 0.45, 0.4], [0.55, 0.95, 0.6], [1, 0.92, 0.7]];
  const addLeds = (ax, ay, az, bx2, by2, bz2, n, sag) => { for (let i = 0; i <= n; i++) { const u = i / n; const v = toWorld(lerp(ax, bx2, u), lerp(ay, by2, u) - Math.abs(Math.sin(u * Math.PI * sag)) * 0.12, lerp(az, bz2, u)); ledPos.push(v.x, v.y, v.z); ledCol.push(...PAL[i % 4]); } };
  addLeds(-hw, H - 0.02, hd + 0.17, hw, H - 0.02, hd + 0.17, 30, 5);
  addLeds(-hw, H + 0.02, hd + 0.2, 0, H + rise - 0.05, hd + 0.2, 14, 0); addLeds(0, H + rise - 0.05, hd + 0.2, hw, H + 0.02, hd + 0.2, 14, 0);
  const ledGeo = new THREE.BufferGeometry(); ledGeo.setAttribute('position', new THREE.Float32BufferAttribute(ledPos, 3)); ledGeo.setAttribute('color', new THREE.Float32BufferAttribute(ledCol, 3));
  const ledMat = new THREE.PointsMaterial({ size: 0.2, map: dotTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const leds = new THREE.Points(ledGeo, ledMat); leds.frustumCulled = false; scene.add(leds);

  // ── 안쪽: 오븐(뒤 오른쪽)
  const OV = { x: 1.65, z: -hd + 0.65, w: 1.7, d: 1.1 };
  const oven = new THREE.Group(); oven.position.set(OV.x, 0.14, OV.z); shop.add(oven);
  oven.add(box(OV.w, 0.5, OV.d, brickM(2, 0.6), 0, 0.25, 0), box(OV.w, 0.7, OV.d, brickM(2, 0.9), 0, 0.85, 0));
  { const dome = new THREE.Mesh(new THREE.CylinderGeometry(OV.d / 2, OV.d / 2, OV.w, 20, 1, false, 0, Math.PI), brickM(2.5, 1)); dome.rotation.z = Math.PI / 2; dome.rotation.y = Math.PI / 2; dome.position.y = 1.2; oven.add(dome); }
  oven.add(box(OV.w + 0.12, 0.08, OV.d + 0.12, mat(0xd9cbb8, { roughness: 0.9 }), 0, 0.52, 0));
  // 아치형 입구: 안쪽은 불빛, 앞에는 아래로 열리는 무쇠 문
  const archS = new THREE.Shape(); archS.moveTo(-0.4, 0); archS.lineTo(0.4, 0); archS.lineTo(0.4, 0.3); archS.absarc(0, 0.3, 0.4, 0, Math.PI, false); archS.lineTo(-0.4, 0);
  const fireGlow = new THREE.MeshBasicMaterial({ color: 0xff8a3a });
  oven.add(at(new THREE.Mesh(new THREE.ShapeGeometry(archS), fireGlow), 0, 0.58, OV.d / 2 + 0.005));
  const archRim = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.05, 6, 20, Math.PI), mat(0xd9cbb8, { roughness: 0.9 })); archRim.position.set(0, 0.88, OV.d / 2 + 0.01); oven.add(archRim);
  const flames = [];
  for (let i = 0; i < 5; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.25, 7), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xffd166 : 0xff7a2a })); f.position.set(-0.24 + i * 0.12, 0.72, OV.d / 2 - 0.02); f.userData.ph = i * 1.7; oven.add(f); flames.push(f); }
  const doorM = mat(0x3b3434, { metalness: 0.5, roughness: 0.45 });
  const door = new THREE.Group(); door.position.set(0, 0.58, OV.d / 2 + 0.03); oven.add(door);
  { const dm = new THREE.Mesh(new THREE.ShapeGeometry(archS), doorM); dm.scale.setScalar(0.96); dm.position.z = 0.01; door.add(dm); door.add(box(0.5, 0.05, 0.05, goldM, 0, 0.42, 0.05)); door.add(ball(0.04, goldM, 0, 0.26, 0.05, 8)); }
  const trayIn = new THREE.Group(); trayIn.position.set(0, 0.62, OV.d / 2 - 0.15); trayIn.visible = false; oven.add(trayIn);
  trayIn.add(box(0.56, 0.025, 0.34, mat(0xb8bcc4, { metalness: 0.6, roughness: 0.35 }), 0, 0, 0));
  for (let i = 0; i < 6; i++) { const c = new THREE.Mesh(cookieGeo, cookieMat); c.position.set(-0.18 + (i % 3) * 0.18, COOKIE_LIFT, -0.07 + Math.floor(i / 3) * 0.14); c.rotation.set(0, 0.3 * i - 0.6, 0); trayIn.add(c); }
  const ovenLight = new THREE.PointLight(0xff7a2a, 2.2, 5, 1.6); ovenLight.position.set(0, 0.85, OV.d / 2 + 0.5); oven.add(ovenLight);
  // 연통과 연기
  oven.add(cyl(0.14, 0.14, 3.6, mat(0x45403e, { metalness: 0.5, roughness: 0.5 }), 0.45, 3.0, -0.15, 12), cyl(0.22, 0.18, 0.16, mat(0x45403e, { metalness: 0.5, roughness: 0.5 }), 0.45, 4.85, -0.15, 12));
  const smokeTex = canvasTex(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(240,240,244,.7)'); g.addColorStop(1, 'rgba(240,240,244,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
  const chimTop = toWorld(OV.x + 0.45, 5.0, OV.z - 0.15);
  const smoke = [0, 1, 2, 3, 4].map((i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false })); s.userData.ph = i / 5; scene.add(s); return s; });
  // 오븐 옆: 장작, 나무 주걱
  for (let i = 0; i < 7; i++) { const lg = cyl(0.07, 0.07, 0.5, mat(i % 2 ? 0x8a5a36 : 0x74492c), 2.95 - (i % 3) * 0.15 + (i > 2 ? 0.07 : 0), 0.21 + Math.floor(i / 3) * 0.13, -hd + 0.45, 8); lg.rotation.x = Math.PI / 2; shop.add(lg); }
  { const peel = new THREE.Group(); peel.position.set(0.55, 0.14, -hd + 0.2); peel.rotation.x = -0.12; shop.add(peel); peel.add(cyl(0.025, 0.025, 1.3, woodL, 0, 0.65, 0, 8), box(0.34, 0.4, 0.02, woodL, 0, 1.45, 0)); }

  // 뒷벽 왼쪽: 선반 세 칸(쿠키 병, 선물 상자, 사탕 병, 쿠키 탑)
  const glassM = new THREE.MeshStandardMaterial({ color: 0xf2fbff, roughness: 0.05, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide, emissive: 0xffe0b0, emissiveIntensity: 0.15 });
  const candyTex = canvasTex(64, 64, (x, w, h) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.fillStyle = '#e0343c'; for (let i = -2; i < 6; i++) { x.beginPath(); x.moveTo(i * 16, h); x.lineTo(i * 16 + 8, h); x.lineTo(i * 16 + 8 + 32, 0); x.lineTo(i * 16 + 32, 0); x.fill(); } });
  const candyM = new THREE.MeshStandardMaterial({ map: candyTex, roughness: 0.5 });
  const SX = -1.75;
  for (const [k, y] of [[0, 1.0], [1, 1.6], [2, 2.2]].map(([k, y]) => [k, y + 0.14])) {
    shop.add(box(2.7, 0.06, 0.34, woodM, SX, y, -hd + 0.27));
    for (const s of [-1, 1]) { const br = box(0.05, 0.16, 0.24, woodM, SX + s * 1.15, y - 0.11, -hd + 0.22); shop.add(br); }
    for (let i = 0; i < 5; i++) {
      const x = SX - 1.05 + i * 0.52, kind = (i + k * 2) % 4, yy = y + 0.03;
      if (kind === 0) { shop.add(cyl(0.11, 0.11, 0.26, glassM, x, yy + 0.13, -hd + 0.27, 14), cyl(0.09, 0.09, 0.15, cookieMat, x, yy + 0.08, -hd + 0.27, 12), cyl(0.115, 0.115, 0.04, redM, x, yy + 0.28, -hd + 0.27, 14)); }
      else if (kind === 1) { const c = [0xd8343c, 0x2f8a52, 0x3d8fd6, 0xf07aa8][(i + k) % 4]; shop.add(box(0.26, 0.2, 0.22, mat(c, { roughness: 0.6 }), x, yy + 0.1, -hd + 0.27), box(0.27, 0.205, 0.04, goldM, x, yy + 0.1, -hd + 0.27), box(0.04, 0.205, 0.225, goldM, x, yy + 0.1, -hd + 0.27)); }
      else if (kind === 2) { shop.add(cyl(0.09, 0.09, 0.22, candyM, x, yy + 0.11, -hd + 0.27, 14), ball(0.07, glassM, x, yy + 0.25, -hd + 0.27, 10)); }
      else { for (let j = 0; j < 4; j++) shop.add(cyl(0.1 - j * 0.012, 0.1 - j * 0.012, 0.04, j % 2 ? cookieMat : mat(0x7a4a2a, { roughness: 0.7 }), x, yy + 0.02 + j * 0.045, -hd + 0.27, 14)); }
    }
  }
  // 밀가루 포대
  const sackM = mat(0xe4d3b0, { roughness: 1 });
  for (const [x, z, s] of [[-3.0, -1.55, 1], [-2.6, -1.75, 0.85], [-2.95, -1.05, 0.8]]) { const sk = ball(0.3 * s, sackM, x, 0.14 + 0.24 * s, z, 12); sk.scale.set(1, 1.15, 0.85); shop.add(sk); shop.add(cyl(0.08 * s, 0.12 * s, 0.12 * s, sackM, x, 0.14 + 0.55 * s, z, 8)); }

  // 왼쪽 벽: 눈 오는 창문과 리스
  const winG = new THREE.Group(); winG.position.set(-hw, 1.7, 0.1); shop.add(winG);
  const winTex = canvasTex(128, 128, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#2c3566'); g.addColorStop(1, '#8e6c9c'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; for (let i = 0; i < 40; i++) { x.beginPath(); x.arc((i * 37) % w, (i * 53) % h, 1 + (i % 3), 0, 7); x.fill(); } x.fillStyle = '#f4f6ff'; x.fillRect(0, h - 18, w, 18); });
  const winM = new THREE.MeshBasicMaterial({ map: winTex, side: THREE.DoubleSide });
  { const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.9), winM); pane.rotation.y = Math.PI / 2; winG.add(pane);
    for (const s of [-1, 1]) { winG.add(box(0.3, 0.08, 1.24, cream, 0, s * 0.49, 0), box(0.3, 0.98, 0.08, cream, 0, 0, s * 0.59)); }
    winG.add(box(0.28, 0.05, 1.1, cream, 0, 0, 0), box(0.28, 0.9, 0.05, cream, 0, 0, 0));
    const wr = at(new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.07, 8, 18), greenM), 0.17, 0.75, 0); wr.rotation.y = Math.PI / 2; winG.add(wr);
    winG.add(ball(0.05, redM, 0.22, 0.56, 0, 8)); }
  // 오른쪽 벽: 칠판 메뉴판과 식힘 선반
  const menuTex = canvasTex(384, 288, (x, w, h) => {
    x.fillStyle = '#6b4429'; x.fillRect(0, 0, w, h); x.fillStyle = '#2b3a33'; x.fillRect(14, 14, w - 28, h - 28);
    x.fillStyle = '#fff4dc'; x.textAlign = 'center'; x.font = `800 40px ${FONT}`; x.fillText('오늘의 메뉴', w / 2, 70);
    x.font = `600 28px ${FONT}`; x.textAlign = 'left'; x.fillStyle = '#ffe2a6';
    ['🥠 포춘쿠키', '🍪 진저브레드', '☕ 따끈한 코코아', '🍬 사탕 지팡이'].forEach((s, i) => x.fillText(s, 48, 124 + i * 40));
    x.fillStyle = '#f7a8a8'; x.font = `600 22px ${FONT}`; x.textAlign = 'right'; x.fillText('하루 한 개씩!', w - 40, h - 30);
  });
  { const mb = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.98), new THREE.MeshStandardMaterial({ map: menuTex, roughness: 0.9 })); mb.rotation.y = -Math.PI / 2; mb.position.set(hw - 0.12, 1.85, -0.35); shop.add(mb); }
  { const rk = new THREE.Group(); rk.position.set(hw - 0.42, 0.14, 0.75); shop.add(rk);
    for (const s of [-1, 1]) for (const t of [-1, 1]) rk.add(box(0.04, 1.3, 0.04, beamM, s * 0.22, 0.65, t * 0.3));
    for (let j = 0; j < 4; j++) { rk.add(box(0.5, 0.02, 0.66, mat(0xb8bcc4, { metalness: 0.6, roughness: 0.35 }), 0, 0.3 + j * 0.3, 0)); for (let i = 0; i < 4; i++) { const c = new THREE.Mesh(cookieGeo, cookieMat); c.position.set(-0.12 + (i % 2) * 0.24, 0.31 + COOKIE_LIFT + j * 0.3, -0.15 + Math.floor(i / 2) * 0.3); c.rotation.set(0, Math.PI / 2 + (i + j) * 0.4, 0); rk.add(c); } } }

  // 작업대(산타가 반죽을 미는 곳): 밀가루 묻은 상판, 반죽, 볼, 쿠키 틀
  const WT = { x: -1.3, z: 0.25 };
  const wt = new THREE.Group(); wt.position.y = -0.14; shop.add(wt); // 산타 키에 맞춰 낮게
  wt.add(box(1.7, 0.08, 0.75, woodL, WT.x, 0.98, WT.z), box(1.6, 0.8, 0.65, woodM, WT.x, 0.54, WT.z));
  { const dough = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.035, 20), mat(0xf6e2bd, { roughness: 0.9 })); dough.scale.z = 0.7; dough.position.set(WT.x, 1.04, WT.z - 0.02); wt.add(dough);
    for (let i = 0; i < 3; i++) wt.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.012, 12), mat(0xf0d3a2, { roughness: 0.9 })), WT.x - 0.1 + i * 0.1, 1.062, WT.z - 0.05 + (i % 2) * 0.08));
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat(0x9fc6e8, { roughness: 0.4, side: THREE.DoubleSide })); bowl.position.set(WT.x - 0.6, 1.2, WT.z + 0.05); wt.add(bowl);
    wt.add(cyl(0.15, 0.15, 0.02, mat(0xf6e2bd, { roughness: 0.9 }), WT.x - 0.6, 1.1, WT.z + 0.05, 14));
    const wh = cyl(0.012, 0.012, 0.3, mat(0xb8bcc4, { metalness: 0.6, roughness: 0.3 }), WT.x - 0.55, 1.22, WT.z + 0.08, 6); wh.rotation.z = -0.5; wt.add(wh);
    const tray2 = box(0.5, 0.02, 0.32, mat(0xb8bcc4, { metalness: 0.6, roughness: 0.35 }), WT.x + 0.55, 1.03, WT.z + 0.05); wt.add(tray2);
    for (let i = 0; i < 6; i++) wt.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.015, 12), mat(0xf3dcb0, { roughness: 0.9 })), WT.x + 0.4 + (i % 3) * 0.15, 1.05, WT.z - 0.04 + Math.floor(i / 3) * 0.16)); }
  const flourDust = new THREE.Mesh(new THREE.CircleGeometry(0.4, 16), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false })); flourDust.rotation.x = -Math.PI / 2; flourDust.position.set(WT.x, 1.022, WT.z); wt.add(flourDust);

  // 안쪽 매달린 등 두 개와 따뜻한 불빛
  const bulbM = new THREE.MeshStandardMaterial({ color: 0xfff1c4, emissive: 0xffc06a, emissiveIntensity: 1.6 });
  for (const [x, z] of [[-1.3, 0.3], [0.9, 0.9]]) { shop.add(cyl(0.01, 0.01, 1.4, beamM, x, 3.55, z, 5)); const sh = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.2, 16, 1, true), mat(0x2f6b4c, { side: THREE.DoubleSide, roughness: 0.6 })); sh.position.set(x, 2.8, z); shop.add(sh); shop.add(ball(0.08, bulbM, x, 2.7, z, 10)); }
  const roomLight = new THREE.PointLight(0xffc27a, 3, 9, 1.5); roomLight.position.set(-0.2, 2.5, 0.4); shop.add(roomLight);

  // ── 앞쪽: 가판대(포장된 쿠키), 계산대, 선물 진열대
  const CT = { z: hd - 0.55, top: 0.14 + 0.95 };
  const panelTex = canvasTex(512, 160, (x, w, h) => { x.fillStyle = '#fff6e6'; x.fillRect(0, 0, w, h); x.strokeStyle = '#c8373d'; x.lineWidth = 10; x.strokeRect(14, 14, w - 28, h - 28); x.fillStyle = '#c8373d'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `800 54px ${FONT}`; x.fillText('포춘쿠키', w / 2, h / 2 - 12); x.font = `600 26px ${FONT}`; x.fillStyle = '#7a4a2a'; x.fillText(PLACES.shop.line, w / 2, h / 2 + 40); });
  const counter = new THREE.Group(); counter.position.set(0, 0.14, CT.z); shop.add(counter);
  counter.add(box(2.5, 0.88, 0.7, woodM, 0, 0.44, 0), box(2.62, 0.07, 0.8, woodL, 0, 0.915, 0));
  counter.add(at(new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.62), new THREE.MeshStandardMaterial({ map: panelTex, roughness: 0.8 })), 0, 0.46, 0.355));
  // 계단식 진열대(흰 칠, 빨간 테두리)와 레이스 받침
  const tierM = mat(0xfffaf0, { roughness: 0.6 });
  const TIERS = [{ y: 0, z: 0.2, n: 5, w: 2.3 }, { y: 0.2, z: -0.06, n: 4, w: 1.9 }, { y: 0.4, z: -0.27, n: 3, w: 1.4 }];
  const slots = [];
  TIERS.forEach((t, k) => {
    if (k > 0) { counter.add(box(t.w, t.y, 0.26, tierM, 0, 0.95 + t.y / 2, t.z), box(t.w + 0.02, 0.025, 0.27, redM, 0, 0.95 + t.y, t.z)); }
    for (let i = 0; i < t.n; i++) {
      const x = (i - (t.n - 1) / 2) * 0.42;
      const doily = new THREE.Mesh(new THREE.CircleGeometry(0.13, 14), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 })); doily.rotation.x = -Math.PI / 2; doily.position.set(x, 0.952 + t.y + 0.004, t.z); counter.add(doily);
      slots.push({ pos: new THREE.Vector3(x, 0.955 + t.y, t.z), yaw: (Math.sin(slots.length * 2.3) * 0.35), cookie: null });
    }
  });
  // 손님 쪽에서 먼저 보이는 아래 칸부터 꺼내 가요
  const takeOrder = slots.map((_, i) => i);
  // 작은 이젤 팻말
  const tagTex = canvasTex(256, 128, (x, w, h) => { x.fillStyle = '#2b3a33'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff4dc'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `800 40px ${FONT}`; x.fillText('갓 구움!', w / 2, h / 2); });
  { const tg = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.17), new THREE.MeshStandardMaterial({ map: tagTex, roughness: 0.9 })); tg.position.set(1.08, 1.1, 0.25); tg.rotation.x = -0.25; counter.add(tg); }

  // 계산대(가판대 오른쪽 탁자): 체크 식탁보, 금전 등록기, 호출 종, 사탕 병
  const REG = { x: 2.45, z: CT.z };
  const clothTex = canvasTex(128, 128, (x, w, h) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(200,55,61,.85)'; for (let i = 0; i < 8; i += 2) { x.fillRect(i * 16, 0, 16, h); x.fillRect(0, i * 16, w, 16); } });
  clothTex.wrapS = clothTex.wrapT = THREE.RepeatWrapping; clothTex.repeat.set(2, 1.2);
  const reg = new THREE.Group(); reg.position.set(REG.x, 0.14, REG.z); shop.add(reg);
  reg.add(box(1.2, 0.84, 0.66, woodM, 0, 0.42, 0), box(1.3, 0.04, 0.76, new THREE.MeshStandardMaterial({ map: clothTex, roughness: 0.9 }), 0, 0.86, 0), box(1.3, 0.24, 0.01, new THREE.MeshStandardMaterial({ map: clothTex, roughness: 0.9 }), 0, 0.74, 0.385));
  const regM = mat(0xb5363b, { roughness: 0.45, metalness: 0.2 }), brass = mat(0xd9a441, { roughness: 0.3, metalness: 0.75 });
  { const cr = new THREE.Group(); cr.position.set(-0.12, 0.88, -0.05); cr.rotation.y = -0.25; reg.add(cr);
    cr.add(box(0.56, 0.16, 0.44, regM, 0, 0.08, 0), box(0.6, 0.03, 0.48, brass, 0, 0.015, 0), box(0.5, 0.09, 0.02, brass, 0, 0.07, 0.225));
    const keys = box(0.5, 0.06, 0.3, regM, 0, 0.2, 0.02); keys.rotation.x = 0.45; cr.add(keys);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) { const k = cyl(0.022, 0.022, 0.03, mat(0xfff6e6, { roughness: 0.5 }), -0.18 + c * 0.09, 0.25 - r * 0.03, 0.1 - r * 0.075, 8); k.rotation.x = 0.45; cr.add(k); }
    const scr = box(0.32, 0.14, 0.12, brass, 0, 0.34, -0.14); cr.add(scr);
    const disp = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.08), new THREE.MeshBasicMaterial({ color: 0x9ff0b8 })); disp.position.set(0, 0.35, -0.079); cr.add(disp);
    const roll = cyl(0.04, 0.04, 0.14, cream, 0.22, 0.24, -0.16, 10); roll.rotation.z = Math.PI / 2; cr.add(roll); }
  reg.add(cyl(0.07, 0.08, 0.02, brass, 0.38, 0.89, 0.12, 14)); { const dome = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), brass); dome.position.set(0.38, 0.9, 0.12); reg.add(dome); reg.add(ball(0.012, brass, 0.38, 0.965, 0.12, 6)); }
  reg.add(cyl(0.09, 0.09, 0.22, glassM, 0.4, 0.99, -0.18, 14));
  for (let i = 0; i < 4; i++) { const cc = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 6, 12, Math.PI), candyM); cc.position.set(0.37 + (i % 2) * 0.05, 1.18, -0.18 + (i - 1.5) * 0.02); cc.rotation.set(0, i, 0); reg.add(cc); const st = cyl(0.012, 0.012, 0.22, candyM, 0.37 + (i % 2) * 0.05 + 0.05, 1.07, -0.18 + (i - 1.5) * 0.02, 6); reg.add(st); }

  // 선물 진열대(가판대 왼쪽): 나무 상자 위 선물과 진저브레드 바구니
  const gift = new THREE.Group(); gift.position.set(-2.45, 0.14, CT.z); shop.add(gift);
  gift.add(box(1.2, 0.7, 0.66, woodM, 0, 0.35, 0), box(1.26, 0.05, 0.72, woodL, 0, 0.72, 0));
  for (let i = 0; i < 6; i++) { const w = 0.22 + (i % 3) * 0.05, c = [0xd8343c, 0x2f8a52, 0x3d8fd6, 0xf07aa8, 0xe8b33a, 0x8a5bc8][i]; const gx = -0.38 + (i % 3) * 0.36, gy = 0.75 + w / 2 + (i > 2 ? 0.27 : 0), gz = i > 2 ? -0.1 : 0.1; gift.add(box(w, w, w, mat(c, { roughness: 0.6 }), gx, gy, gz), box(w + 0.01, w + 0.01, 0.035, goldM, gx, gy, gz), box(0.035, w + 0.01, w + 0.01, goldM, gx, gy, gz)); }
  { const bk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.14, 14, 1, true), mat(0xb98a4f, { roughness: 1, side: THREE.DoubleSide })); bk.position.set(0.38, 1.12, 0.12); gift.add(bk); }

  // 바깥: 작은 크리스마스트리, 입간판
  { const tr = new THREE.Group(); tr.position.set(-hw - 0.85, 0, hd + 0.2); shop.add(tr);
    const leaf = mat(0x2f7a4c, { roughness: 0.8 });
    tr.add(cyl(0.08, 0.1, 0.3, beamM, 0, 0.15, 0, 8));
    for (let i = 0; i < 3; i++) tr.add(at(new THREE.Mesh(new THREE.ConeGeometry(0.62 - i * 0.16, 0.8, 10), leaf), 0, 0.6 + i * 0.42, 0));
    tr.add(ball(0.09, goldM, 0, 1.75, 0, 8));
    for (let i = 0; i < 10; i++) { const a = i * 2.4, y = 0.45 + (i % 5) * 0.24, r = 0.55 - (i % 5) * 0.1; tr.add(ball(0.045, [redM, goldM, mat(0x3d8fd6)][i % 3], Math.sin(a) * r, y, Math.cos(a) * r, 8)); }
    const w = toWorld(-hw - 0.85, 0, hd + 0.2); circle(w.x, w.z, 0.6); }
  { const af = new THREE.Group(); af.position.set(hw + 0.75, 0, hd + 0.45); af.rotation.y = -0.4; shop.add(af);
    const boardTex = canvasTex(256, 320, (x, w, h) => { x.fillStyle = '#6b4429'; x.fillRect(0, 0, w, h); x.fillStyle = '#2b3a33'; x.fillRect(12, 12, w - 24, h - 24); x.fillStyle = '#fff4dc'; x.textAlign = 'center'; x.font = `800 38px ${FONT}`; x.fillText('갓 구운', w / 2, 92); x.fillText('포춘쿠키', w / 2, 142); x.font = `600 26px ${FONT}`; x.fillStyle = '#ffe2a6'; x.fillText('산타가 직접', w / 2, 210); x.fillText('구워요', w / 2, 246); });
    const bm = new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.9 });
    for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.85, 0.03), [beamM, beamM, beamM, beamM, s > 0 ? bm : beamM, s > 0 ? beamM : bm]); b.position.set(0, 0.45, s * 0.14); b.rotation.x = s * 0.18; af.add(b); }
    const w = toWorld(hw + 0.75, 0, hd + 0.45); circle(w.x, w.z, 0.4); }

  // 충돌: 건물 전체(앞쪽 진열대 줄까지 막아서 손님은 밖에서 주문)
  { const c = toWorld(0, 0, -0.05); obb(c.x, c.z, hw + 0.15, hd + 0.03, -rot); }

  // ── 산타
  const santa = makeSanta(); shop.add(santa.root);
  const HOME = { x: WT.x, z: WT.z - 0.68 }, OVEN_FRONT = { x: OV.x, z: OV.z + OV.d / 2 + 0.55 }, STAND_BACK = { x: 0, z: CT.z - 0.72 };
  santa.root.position.set(HOME.x, 0.14, HOME.z); santa.root.scale.setScalar(1.18);

  // ── 쿠키 재고
  const MAX = slots.length;
  const shopRot = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rot, 0));
  let seq = 0;
  const putCookie = (slot, pop = false) => {
    const c = makeWrappedCookie(seq++); c.position.copy(slot.pos); c.rotation.y = slot.yaw; counter.add(c); slot.cookie = c;
    if (pop) { c.scale.setScalar(0.01); tween(260, (k) => c.scale.setScalar(Math.max(0.01, easeOut(k) * (1 + Math.sin(k * Math.PI) * 0.25)))); }
    return c;
  };
  // 처음엔 다른 손님들이 몇 개 가져간 것처럼 5~12개
  const start = 5 + Math.floor(Math.random() * (MAX - 4));
  const fillOrder = [...takeOrder].reverse(); // 위 칸부터 채움
  fillOrder.slice(0, start).forEach((i) => putCookie(slots[i]));

  const stock = () => slots.filter((s) => s.cookie).length;
  let refilling = false, waiters = [];
  const whenStocked = () => (stock() > 0 && !refilling ? Promise.resolve() : new Promise((r) => waiters.push(r)));

  const takeFrom = () => {
    const i = takeOrder.find((k) => slots[k].cookie);
    if (i === undefined) return null;
    const c = slots[i].cookie; slots[i].cookie = null; scene.attach(c); return c;
  };
  const afterTake = () => { if (stock() === 0 && !refilling) refill(); };

  async function refill() {
    refilling = true;
    await wait(900);
    santa.say('어머, 다 팔렸네! 금방 구울게요', 2200); santa.mode = 'idle'; sfx.bell();
    await wait(900);
    await santa.walkTo(OVEN_FRONT.x, OVEN_FRONT.z); await santa.turnTo(Math.PI);
    santa.reach = 1; sfx.door();
    await tween(480, (k) => { door.rotation.x = k * 1.4; });
    santa.reach = 0; ovenBoost = 1; trayIn.visible = true;
    await wait(1500); // 노릇노릇 굽는 중
    santa.say('호호, 잘 구워졌다!', 1500); santa.reach = 1;
    await wait(400);
    trayIn.visible = false; santa.reach = 0; santa.tray.visible = true; sfx.clink();
    await tween(420, (k) => { door.rotation.x = (1 - k) * 1.4; }); sfx.doorShut(); ovenBoost = 0;
    await santa.walkTo(STAND_BACK.x, STAND_BACK.z); await santa.turnTo(0);
    for (const i of fillOrder) {
      if (slots[i].cookie) continue;
      const c = putCookie(slots[i], true); sfx.pop();
      W.burst(c.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.2, 0)), { color: 0xfff0b0, n: 8, speed: 0.5, up: 0.8, size: 0.07, gravity: -1, life: 0.6 });
      await wait(150);
    }
    santa.tray.visible = false; santa.say('다 채웠어요! 하나씩 가져가요', 2000); santa.wave();
    await wait(1400);
    await santa.walkTo(HOME.x, HOME.z); await santa.turnTo(0); santa.mode = 'roll';
    refilling = false; const ws = waiters; waiters = []; ws.forEach((r) => r());
  }

  // 다른 사람이 쿠키를 가져가면 가판대에서도 하나가 붕 떠올라 반짝 사라져요
  const peerTake = () => {
    if (refilling) return;
    const c = takeFrom(); if (!c) return;
    const p0 = c.position.clone();
    tween(700, (k) => { c.position.set(p0.x, p0.y + easeOut(k) * 0.6, p0.z); c.rotation.y += 0.15; c.scale.setScalar(1 - k * 0.6); }, linear).then(() => {
      W.burst(c.position.clone(), { color: 0xffe08a, n: 14, speed: 0.8, up: 0.8, size: 0.08, gravity: -1, life: 0.7 });
      c.removeFromParent(); afterTake();
    });
  };

  // ── 매 프레임: 불꽃, 오븐 불빛, 연기, 줄전구, 산타
  let ovenBoost = 0, boostK = 0, greetCool = 0, wasNear = false;
  W.updaters.push((dt, t) => {
    boostK = lerp(boostK, ovenBoost, Math.min(1, dt * 3));
    flames.forEach((f, i) => { const s = 0.8 + Math.sin(t * 9 + f.userData.ph) * 0.25 + boostK * 0.5; f.scale.set(1, s, 1); f.position.y = 0.7 + s * 0.06; });
    ovenLight.intensity = 2.0 + Math.sin(t * 11) * 0.3 + Math.sin(t * 7.3) * 0.2 + boostK * 2.5;
    fireGlow.color.setRGB(1, 0.5 + Math.sin(t * 6) * 0.05 + boostK * 0.15, 0.2);
    smoke.forEach((s2) => { const u = (t * (0.13 + boostK * 0.1) + s2.userData.ph) % 1; s2.position.set(chimTop.x + Math.sin(t * 0.6 + u * 4) * 0.3 * u, chimTop.y + u * 2.6, chimTop.z + u * 0.5); s2.scale.setScalar(0.4 + u * 1.3 + boostK * 0.4); s2.material.opacity = (1 - u) * Math.min(1, u * 6) * (0.55 + boostK * 0.3); });
    ledMat.opacity = 0.75 + Math.sin(t * 3) * 0.25;
    santa.update(dt);
    // 손님이 가게 앞에 오면 고개를 들고 손을 흔들어요
    greetCool -= dt;
    const P = G.player;
    if (P && !refilling) {
      const near = Math.hypot(P.pos.x - PLACES.shop.x, P.pos.z - PLACES.shop.z) < 4.2;
      if (near && !wasNear && greetCool <= 0 && santa.mode === 'roll') { santa.say('호호호, 어서 와요!', 1800); santa.wave(1.5); greetCool = 25; }
      wasNear = near;
    }
  });

  W.bakery = { shop, toWorld, santa, slots, stock, whenStocked, takeFrom, afterTake, peerTake, refill: () => { if (!refilling) refill(); }, get refilling() { return refilling; }, shopRot };
  W.shopCounter = toWorld(0, CT.top, CT.z);
  W.shopFace = rot;
  return W.bakery;
}
