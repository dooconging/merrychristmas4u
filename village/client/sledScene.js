// 🛷 썰매장: 별빛 언덕 서쪽 비탈. 줄 서는 길 → 리프트 컨테이너로 꼭대기까지 → 얼음 레일을 타고 언덕을 빙 돌며 구불구불 길게 내려와요.
import * as THREE from 'three';
import { PLACES, groundHeight, HILL } from '../shared/rules.js';

const hill = PLACES.hill, SX = -1; // 언덕 서쪽
const polar = (r, th) => new THREE.Vector3(hill.x + SX * r * Math.sin(th), 0, hill.z + r * Math.cos(th));
const LIFT_UP = 2.0; // 컨테이너 바닥에서 줄까지

// 레일: 꼭대기 서쪽에서 출발해 북쪽 → 동쪽으로 언덕을 크게 돌며(계단이 있는 남쪽과 리프트 줄은 피해서)
// 안팎으로 출렁이며 점점 바깥(=아래)으로 내려와 동남쪽 기슭에서 멈춰요.
const RAIL_N = 64, TH0 = 1.62, TH1 = 5.86;
const RAIL_PTS = Array.from({ length: RAIL_N + 1 }, (_, i) => {
  const s = i / RAIL_N, e = s * s * (3 - 2 * s) * 0.35 + s * 0.65;
  const r = 5.2 + e * 19.6 + Math.sin(s * Math.PI * 9) * 1.5 * Math.min(1, s * 6) * Math.min(1, (1 - s) * 6);
  const p = polar(r, TH0 + (TH1 - TH0) * s); p.y = groundHeight(p.x, p.z) + 0.45; return p;
});
export const SLED = {
  place: PLACES.sled,
  queue: [[-19.5, -23.15], [-16.1, -23.6], [-19.6, -24.25], [-16.1, -24.9], [-17.5, -25.75]].map(([x, z]) => new THREE.Vector3(x, 0, z)),
  bottom: new THREE.Vector3(-17.5, 0.12, -27.2), // 아래 정류장 컨테이너 바닥
  top: polar(5.0, 1.15).setY(HILL.h + 0.05), // 위 정류장 컨테이너 바닥
  curve: new THREE.CatmullRomCurve3(RAIL_PTS, false, 'centripetal'),
};
SLED.start = RAIL_PTS[0].clone();
SLED.end = RAIL_PTS[RAIL_PTS.length - 1].clone();
SLED.length = SLED.curve.getLength();
// 나무를 심지 않을 자리(레일 둘레 3m)
const RAIL_CHECK = SLED.curve.getSpacedPoints(240);
export const nearRail = (x, z, d = 3) => RAIL_CHECK.some((q) => Math.abs(q.x - x) < d && Math.abs(q.z - z) < d && Math.hypot(q.x - x, q.z - z) < d);
// 리프트 줄: 올라가는 줄(+)과 내려가는 줄(-)
const dir = new THREE.Vector3().subVectors(SLED.top, SLED.bottom); dir.y = 0; dir.normalize();
const perp = new THREE.Vector3(-dir.z, 0, dir.x);
SLED.liftAt = (u, side = 1) => new THREE.Vector3().lerpVectors(SLED.bottom, SLED.top, u).addScaledVector(perp, 0.65 * side);
SLED.liftYaw = Math.atan2(dir.x, dir.z);
SLED.perp = perp;

const at = (m, x, y, z) => { m.position.set(x, y, z); return m; };
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o });
const box = (w, h, d, m, x, y, z) => at(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m), x, y, z);
const cyl = (r, h, m, x, y, z, seg = 10) => at(new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), m), x, y, z);
function rod(a, b, r, m) { // a에서 b까지 이어진 막대
  const d = new THREE.Vector3().subVectors(b, a), c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 6), m);
  c.position.copy(a).addScaledVector(d, 0.5); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return c;
}
function textTex(text, bg, fg) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d');
  x.fillStyle = bg; x.beginPath(); x.roundRect(0, 0, 512, 128, 28); x.fill();
  x.strokeStyle = '#f2c14e'; x.lineWidth = 7; x.beginPath(); x.roundRect(8, 8, 496, 112, 22); x.stroke();
  x.fillStyle = fg; x.font = '800 60px Pretendard, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 256, 68);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const signMesh = (text, w = 1.6) => { const t = textTex(text, '#b8322f', '#fff6e0'); return new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.25, side: THREE.DoubleSide })); };

// 컨테이너 하나: 빨간 상자, 큰 창, 지붕, 줄에 거는 팔
export function makeCabin() {
  const g = new THREE.Group(), red = mat(0xc8373d, { roughness: 0.5 }), cream = mat(0xfff3dc, { roughness: 0.6 }), dark = mat(0x2c3046, { metalness: 0.4, roughness: 0.5 });
  const glass = new THREE.MeshStandardMaterial({ color: 0xcfeaff, transparent: true, opacity: 0.28, roughness: 0.05, depthWrite: false });
  g.add(box(1.25, 0.08, 1.15, dark, 0, 0.04, 0)); // 바닥
  g.add(box(1.25, 0.45, 1.15, red, 0, 0.3, 0)); // 아랫벽
  for (const [x, z, w, d] of [[-0.6, 0, 0.06, 1.15], [0.6, 0, 0.06, 1.15], [0, -0.55, 1.25, 0.06]]) g.add(box(w, 0.75, d, glass, x, 0.9, z));
  for (const [x, z] of [[-0.6, -0.55], [0.6, -0.55], [-0.6, 0.55], [0.6, 0.55]]) g.add(box(0.07, 0.8, 0.07, cream, x, 0.9, z));
  g.add(box(1.35, 0.12, 1.25, red, 0, 1.33, 0), box(1.1, 0.1, 1.0, cream, 0, 1.43, 0));
  g.add(box(0.06, LIFT_UP - 1.45, 0.06, dark, 0, 1.45 + (LIFT_UP - 1.45) / 2, 0));
  g.add(at(new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.03, 6, 16), dark), 0, LIFT_UP, 0));
  const s = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), new THREE.MeshStandardMaterial({ color: 0xfff1c4, emissive: 0xffb45a, emissiveIntensity: 1.6 })); s.position.set(0, 1.25, 0.58); g.add(s);
  return g;
}
// 빨간 나무 썰매
export function makeSled() {
  const g = new THREE.Group(), wood = mat(0xc8373d, { roughness: 0.55 }), run = mat(0x3a3f55, { metalness: 0.5, roughness: 0.4 });
  for (let i = 0; i < 4; i++) g.add(box(0.42, 0.03, 0.1, wood, 0, 0.14, -0.2 + i * 0.13));
  for (const s of [-1, 1]) {
    g.add(box(0.03, 0.03, 0.62, run, s * 0.18, 0.02, 0));
    const tip = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.015, 6, 12, Math.PI), run); tip.rotation.y = Math.PI / 2; tip.position.set(s * 0.18, 0.1, 0.31); tip.rotation.z = Math.PI / 2; g.add(tip);
    for (const z of [-0.18, 0.15]) g.add(box(0.03, 0.12, 0.03, wood, s * 0.18, 0.08, z));
  }
  g.add(at(new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.012, 6, 16, Math.PI), mat(0xf2c14e)), 0, 0.2, 0.36));
  return g;
}

export function buildSled(scene, W, { snowCap, obb, circle, glowAttrs, ornGlowMat }) {
  const iron = mat(0x2c3046, { metalness: 0.4, roughness: 0.5 }), wood = mat(0x8a5a36), woodDark = mat(0x6b4429), cream = mat(0xfff3dc);
  const ledPos = [], ledCol = [], ledPh = [], ledSz = [];
  const COLS = [[1, 0.35, 0.3], [1, 0.85, 0.45], [0.55, 0.9, 1], [0.6, 1, 0.6]];
  const led = (p, i, sz = 0.16) => { ledPos.push(p.x, p.y, p.z); ledCol.push(...COLS[i % 4]); ledPh.push(i * 1.7); ledSz.push(sz); };

  // ── 얼음 레일: U자 홈 + 양옆 빨간 난간 + 받침 기둥 + 가장자리 전구
  const N = Math.ceil(SLED.length / 0.25), PROF = 11, R = 0.55;
  const pos = [], nor = [], col = [], idx = [];
  const up = new THREE.Vector3(0, 1, 0), side = new THREE.Vector3(), tmp = new THREE.Vector3();
  const frames = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N, p = SLED.curve.getPointAt(u), t = SLED.curve.getTangentAt(u);
    side.crossVectors(up, t).normalize(); const nUp = new THREE.Vector3().crossVectors(t, side).normalize();
    frames.push({ p, t: t.clone(), side: side.clone(), up: nUp });
    for (let j = 0; j < PROF; j++) {
      const a = Math.PI * (j / (PROF - 1)), cx = -Math.cos(a) * R, cy = -Math.sin(a) * R * 0.75 + R * 0.75;
      tmp.copy(p).addScaledVector(side, cx).addScaledVector(nUp, cy);
      pos.push(tmp.x, tmp.y, tmp.z);
      const nx = Math.cos(a), ny = Math.sin(a); tmp.set(0, 0, 0).addScaledVector(side, nx).addScaledVector(nUp, ny).normalize(); nor.push(tmp.x, tmp.y, tmp.z);
      const ice = 0.86 + 0.1 * Math.sin(j * 1.3 + i * 0.4); col.push(ice * 0.86, ice * 0.95, ice);
    }
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < PROF - 1; j++) { const a = i * PROF + j, b = a + PROF; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const trough = new THREE.BufferGeometry();
  trough.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); trough.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); trough.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); trough.setIndex(idx);
  scene.add(new THREE.Mesh(trough, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.15, metalness: 0.05, side: THREE.DoubleSide })));
  const railM = mat(0xd8343c, { roughness: 0.45 });
  for (const s of [-1, 1]) {
    const pts = frames.map((f) => f.p.clone().addScaledVector(f.side, s * (R + 0.02)).addScaledVector(f.up, R * 0.78));
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), N, 0.06, 6, false), railM));
    pts.forEach((p, i) => { if (i % 5 === 2) led(p.clone().addScaledVector(frames[i].up, 0.08), i + (s > 0 ? 2 : 0)); });
  }
  frames.forEach((f, i) => {
    if (i % 7 !== 3) return;
    const gy = groundHeight(f.p.x, f.p.z);
    for (const s of [-1, 1]) { const b = f.p.clone().addScaledVector(f.side, s * 0.42); if (b.y - gy > 0.15) scene.add(rod(b.clone().setY(gy - 0.2), b, 0.045, woodDark)); }
    circle(f.p.x, f.p.z, 0.55); // 레일은 건너갈 수 없는 울타리 역할
  });
  // 출발 아치
  { const f = frames[2], y0 = f.p.y;
    for (const s of [-1, 1]) scene.add(rod(f.p.clone().addScaledVector(f.side, s * 0.85).setY(y0 - 0.3), f.p.clone().addScaledVector(f.side, s * 0.85).setY(y0 + 1.9), 0.06, iron));
    const sg = signMesh('출발!', 1.4); sg.position.copy(f.p).setY(y0 + 1.75); sg.lookAt(sg.position.clone().sub(f.t)); scene.add(sg);
    for (let i = 0; i <= 10; i++) led(f.p.clone().addScaledVector(f.side, -0.85 + i * 0.17).setY(y0 + 1.97), i, 0.5); }
  // 도착: 출발 아치와 짝을 이루는 '도착!' 아치, 레일 끝 빨간 범퍼, 범퍼를 포근히 받쳐 주는 둥근 눈 더미
  { const n = frames.length, f = frames[n - 5], y0 = f.p.y;
    for (const s of [-1, 1]) scene.add(rod(f.p.clone().addScaledVector(f.side, s * 0.85).setY(groundHeight(f.p.x, f.p.z) - 0.2), f.p.clone().addScaledVector(f.side, s * 0.85).setY(y0 + 1.9), 0.06, iron));
    const sg = signMesh('도착!', 1.4); sg.position.copy(f.p).setY(y0 + 1.75); sg.lookAt(sg.position.clone().sub(f.t)); scene.add(sg);
    for (let i = 0; i <= 10; i++) led(f.p.clone().addScaledVector(f.side, -0.85 + i * 0.17).setY(y0 + 1.97), i + 1, 0.5);
    const e = frames[n - 1], gy = groundHeight(e.p.x, e.p.z);
    for (const s of [-1, 1]) { const q = e.p.clone().addScaledVector(e.side, s * 0.42); scene.add(rod(q.clone().setY(gy - 0.2), q, 0.045, woodDark)); }
    // 범퍼: 레일 끝을 가로지르는 폭신한 빨간 쿠션
    const bump = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 1.0, 6, 12), mat(0xd8343c, { roughness: 0.6 }));
    bump.position.copy(e.p).addScaledVector(e.up, 0.32).addScaledVector(e.t, 0.05); bump.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), e.side); scene.add(bump);
    const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.08, 12), cream);
    strap.position.copy(bump.position); strap.quaternion.copy(bump.quaternion); scene.add(strap);
    // 눈 더미: 레일 끝에 바람이 쌓아 둔 듯 낮고 넓은 둔덕 하나 + 뒤쪽 완만한 꼬리
    const snowSoft = mat(0xffffff, { roughness: 0.95 }), drift = new THREE.SphereGeometry(1, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2);
    const yaw = Math.atan2(e.t.x, e.t.z), base = e.p.clone().addScaledVector(e.t, 0.35);
    for (const [a, b, rs, h, rt] of [[0.5, 0, 1.75, 0.6, 1.1], [1.3, 0.15, 1.3, 0.34, 1.0]]) {
      const q = base.clone().addScaledVector(e.t, a).addScaledVector(e.side, b), m = new THREE.Mesh(drift, snowSoft);
      m.position.set(q.x, groundHeight(q.x, q.z) - 0.04, q.z); m.scale.set(rs, h, rt); m.rotation.y = yaw; scene.add(m);
    }
  }

  // ── 아래 정류장: 지붕 덮인 승강장, 큰 바퀴, 간판
  const B = SLED.bottom, yaw = SLED.liftYaw;
  const st = new THREE.Group(); st.position.set(B.x, 0, B.z); st.rotation.y = yaw; scene.add(st);
  st.add(box(3.2, 0.12, 3.0, mat(0xb9bfca, { roughness: 0.95 }), 0, 0.06, 0));
  for (const [x, z] of [[-1.5, -1.4], [1.5, -1.4], [-1.5, 1.4], [1.5, 1.4]]) st.add(box(0.16, 3.4, 0.16, wood, x, 1.7, z));
  st.add(box(3.6, 0.16, 3.4, mat(0x9a3b33), 0, 3.48, 0), box(3.7, 0.12, 3.5, snowCap, 0, 3.62, 0));
  st.add(box(3.2, 1.0, 0.1, wood, 0, 0.62, -1.45)); // 뒤쪽 낮은 벽(줄은 앞에서 들어옴)
  const wheelB = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.07, 8, 28), iron); wheelB.rotation.x = Math.PI / 2; wheelB.position.set(0, B.y + LIFT_UP, 0); st.add(wheelB);
  for (let i = 0; i < 4; i++) { const sp = box(1.3, 0.04, 0.04, iron, 0, 0, 0); sp.rotation.y = i * Math.PI / 4; wheelB.add(sp); sp.rotation.set(0, 0, i * Math.PI / 4); }
  { const sg = signMesh('썰매 리프트', 1.8); sg.position.set(0, 2.9, 1.52); st.add(sg); }
  obb(B.x - Math.sin(yaw) * 1.45, B.z - Math.cos(yaw) * 1.45, 1.6, 0.12, -yaw);
  for (const [x, z] of [[-1.5, 1.4], [1.5, 1.4], [-1.5, -1.4], [1.5, -1.4]]) { const c = Math.cos(yaw), s = Math.sin(yaw); circle(B.x + x * c + z * s, B.z - x * s + z * c, 0.18); }

  // ── 위 정류장: 언덕 꼭대기 옆 나무 데크(레일 출발점까지 이어짐)
  const T = SLED.top, S = SLED.start;
  { const mid = new THREE.Vector3().lerpVectors(T, S, 0.5), len = T.distanceTo(new THREE.Vector3(S.x, T.y, S.z)) + 2.4, a = Math.atan2(S.x - T.x, S.z - T.z);
    const deck = new THREE.Group(); deck.position.set(mid.x, T.y, mid.z); deck.rotation.y = a; scene.add(deck);
    deck.add(box(2.4, 0.14, len, mat(0xa77a52, { roughness: 0.9 }), 0, -0.07, 0));
    for (const s of [-1, 1]) { deck.add(box(0.06, 0.06, len, woodDark, s * 1.17, 0.8, 0)); for (let z = -len / 2; z <= len / 2 + 0.01; z += 0.9) deck.add(box(0.07, 0.85, 0.07, woodDark, s * 1.17, 0.42, z)); }
    for (const [x, z] of [[-1.1, -len / 2 + 0.2], [1.1, -len / 2 + 0.2], [-1.1, len / 2 - 0.2], [1.1, len / 2 - 0.2], [-1.1, 0], [1.1, 0]]) {
      const c = Math.cos(a), s = Math.sin(a), wx = mid.x + x * c + z * s, wz = mid.z - x * s + z * c, gy = groundHeight(wx, wz);
      scene.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.18, T.y - gy + 0.3, 0.18), woodDark), wx, (T.y + gy - 0.3) / 2, wz));
    }
    // 썰매 거치대
    for (let i = 0; i < 3; i++) { const sl = makeSled(); sl.rotation.x = -1.2; sl.position.set(-0.85, 0.35, -len / 2 + 0.8 + i * 0.35); sl.rotation.y = Math.PI / 2; deck.add(sl); }
    const roof = new THREE.Group(); roof.position.set(0, 0, -len / 2 + 1.1); deck.add(roof);
    for (const [x, z] of [[-1.1, -0.9], [1.1, -0.9], [-1.1, 0.9], [1.1, 0.9]]) roof.add(box(0.12, 2.9, 0.12, wood, x, 1.45, z));
    roof.add(box(2.7, 0.14, 2.3, mat(0x9a3b33), 0, 2.95, 0), box(2.8, 0.1, 2.4, snowCap, 0, 3.07, 0));
    W.sledDeck = { mid, a, len }; }
  const wheelT = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.07, 8, 28), iron); wheelT.rotation.x = Math.PI / 2; wheelT.position.set(T.x, T.y + LIFT_UP, T.z); scene.add(wheelT);

  // ── 리프트 줄과 기둥
  for (const s of [1, -1]) scene.add(rod(SLED.liftAt(0, s).setY(B.y + LIFT_UP), SLED.liftAt(1, s).setY(T.y + LIFT_UP), 0.025, iron));
  // 기둥 두 개
  for (const u of [0.3, 0.65]) {
    const p = new THREE.Vector3().lerpVectors(B, T, u), cy = B.y + LIFT_UP + (T.y - B.y) * u, gy = groundHeight(p.x, p.z);
    scene.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, cy - gy + 0.2, 10), iron), p.x, (cy + gy) / 2 + 0.1, p.z));
    scene.add(rod(p.clone().addScaledVector(perp, -0.9).setY(cy + 0.15), p.clone().addScaledVector(perp, 0.9).setY(cy + 0.15), 0.07, iron));
    circle(p.x, p.z, 0.35);
  }
  // 쉬지 않고 오르내리는 빈 컨테이너 두 대
  const decor = [makeCabin(), makeCabin()]; decor.forEach((c) => scene.add(c));
  W.sledCabinAt = (u, side) => { const p = SLED.liftAt(u, side); p.y = B.y + (T.y - B.y) * u; return p; };

  // ── 줄 서는 길: 기둥과 빨간 줄로 지그재그
  const q = SLED.queue, ropeM = mat(0xc8373d, { roughness: 0.6 }), postM = mat(0xd9b25a, { metalness: 0.5, roughness: 0.35 });
  const lanes = [[-23.38, -19.9, -16.9], [-23.93, -18.8, -15.7], [-24.58, -19.9, -16.9], [-25.25, -18.8, -15.7]];
  for (const [z, x0, x1] of lanes) {
    const n = Math.round((x1 - x0) / 0.9);
    for (let i = 0; i <= n; i++) {
      const x = x0 + (x1 - x0) * i / n; scene.add(cyl(0.035, 0.85, postM, x, 0.43, z, 8), at(new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), postM), x, 0.88, z));
      if (i < n) { const xm = x + (x1 - x0) / n / 2; const rope = new THREE.Mesh(new THREE.TorusGeometry((x1 - x0) / n / 2, 0.018, 4, 10, Math.PI), ropeM); rope.position.set(xm, 0.8, z); rope.rotation.z = Math.PI; rope.scale.y = 0.35; scene.add(rope); }
    }
    obb((x0 + x1) / 2, z, (x1 - x0) / 2, 0.05, 0);
  }
  { const sg = signMesh('여기서 줄 서요', 1.5); sg.position.set(q[0].x - 0.5, 1.6, q[0].z + 0.55); scene.add(sg); scene.add(cyl(0.04, 1.45, woodDark, q[0].x - 0.5, 0.72, q[0].z + 0.5, 8)); }

  { const p = new THREE.Points(glowAttrs(new THREE.BufferGeometry(), ledPos, ledCol, ledPh, ledSz), ornGlowMat); p.frustumCulled = false; scene.add(p); }

  W.updaters.push((dt, t) => {
    wheelB.rotation.z = t * 1.2; wheelT.rotation.z = -t * 1.2;
    decor.forEach((c, i) => {
      const k = ((t / 40) + i * 0.5) % 1, upward = k < 0.5, u = upward ? k * 2 : 2 - k * 2;
      c.position.copy(W.sledCabinAt(u, upward ? 1 : -1)); c.rotation.y = SLED.liftYaw + Math.PI / 2; c.rotation.z = Math.sin(t * 1.3 + i) * 0.03;
    });
  });
}
