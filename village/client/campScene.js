// 🏕️ 캠프파이어: 돌을 두른 모닥불, 둘러앉는 통나무 의자 넷(한 개에 둘씩), 뒤편의 전구 줄, 장작과 마시멜로우 그릇.
// 쿠키집과 오두막 사이, 광장에서 동쪽으로 난 길 끝에 있어요. 길이 들어오는 쪽은 트여 있어요.
import * as THREE from 'three';
import { PLACES } from '../shared/rules.js';
import { flameGeo, flameMat } from './flame.js';

const C = PLACES.camp;
const IN = Math.atan2(-C.x, -C.z); // 길이 들어오는 방향
const RING = 2.55; // 불 가운데에서 통나무까지
export const CAMP = { x: C.x, z: C.z, pit: 0.95 };

const at = (m, x, y, z) => { m.position.set(x, y, z); return m; };
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...o });
const cyl = (rt, rb, h, m, x, y, z, seg = 12) => at(new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m), x, y, z);
const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };

export function buildCamp(scene, W, { obb, circle, snowCap, glowAttrs, ornGlowMat, glowTex, groundY }) {
  const g = new THREE.Group(); g.position.set(C.x, groundY(C.x, C.z), C.z); scene.add(g);
  const bark = mat(0x7a5236), barkD = mat(0x5e3f28), stoneA = mat(0x8f97a6, { flatShading: true }), stoneB = mat(0x767f90, { flatShading: true });
  const ends = new THREE.MeshStandardMaterial({ roughness: 0.85, map: tex(128, 128, (x) => { // 나이테
    x.fillStyle = '#d9a873'; x.fillRect(0, 0, 128, 128); x.strokeStyle = 'rgba(140,90,50,.6)'; x.lineWidth = 3;
    for (let r = 8; r < 62; r += 9) { x.beginPath(); x.arc(64, 64, r, 0, 7); x.stroke(); } }) });

  // 눈을 치우고 다진 흙바닥: 가장자리는 눈으로 흐려져요
  const dirt = new THREE.Mesh(new THREE.CircleGeometry(3.6, 48), new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
    map: tex(256, 256, (x) => { const r = x.createRadialGradient(128, 128, 10, 128, 128, 126); r.addColorStop(0, 'rgba(70,52,44,.95)'); r.addColorStop(0.3, 'rgba(128,104,90,.8)'); r.addColorStop(0.62, 'rgba(176,164,164,.5)'); r.addColorStop(1, 'rgba(220,226,238,0)'); x.fillStyle = r; x.fillRect(0, 0, 256, 256); }) }));
  dirt.rotation.x = -Math.PI / 2; dirt.position.y = 0.035; dirt.renderOrder = 1; g.add(dirt);

  // 돌 두른 불자리와 원뿔로 세운 장작
  for (let i = 0; i < 13; i++) { const a = i / 13 * Math.PI * 2, s = 0.17 + (i * 7 % 5) * 0.014, m = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 1), i % 2 ? stoneA : stoneB);
    m.position.set(Math.sin(a) * 0.78, s * 0.55, Math.cos(a) * 0.78); m.scale.set(1.1, 0.8, 1); m.rotation.set(i, i * 2, 0); g.add(m);
    if (i % 3 === 0) { const c = new THREE.Mesh(new THREE.SphereGeometry(s * 0.7, 10, 6), snowCap); c.position.set(Math.sin(a) * 0.83, s * 1.15, Math.cos(a) * 0.83); c.scale.y = 0.4; g.add(c); } }
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.3, l = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 0.95, 9), i % 2 ? bark : barkD), p = new THREE.Group();
    p.rotation.y = a; l.position.set(0, 0.36, 0.24); l.rotation.x = -0.62; p.add(l); g.add(p); }
  const ember = new THREE.Mesh(new THREE.CircleGeometry(0.62, 24), new THREE.MeshBasicMaterial({ map: glowTex, color: 0xff6a20, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  ember.rotation.x = -Math.PI / 2; ember.position.y = 0.07; g.add(ember);

  const u = { uTime: { value: 0 }, uBoost: { value: 0 } }, flames = [];
  const flame = (dx, dz, w, h, seed) => { const m = new THREE.Mesh(flameGeo, flameMat(u, seed)); m.position.set(dx, 0.1, dz); m.renderOrder = 3; m.userData = { w, h, ph: seed }; g.add(m); flames.push(m); };
  flame(0, 0, 1.1, 1.55, 2.3); flame(0.16, 0.1, 0.8, 1.15, 9.1); flame(-0.17, 0.06, 0.8, 1.2, 15.7); flame(0.03, -0.18, 0.75, 1.0, 22.4); flame(-0.05, 0.2, 0.6, 0.75, 31.2);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff8c3a, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending })); halo.scale.set(4.6, 3.8, 1); halo.position.y = 0.9; halo.renderOrder = 4; g.add(halo);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(4.6, 40), new THREE.MeshBasicMaterial({ map: glowTex, color: 0xff9a4a, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending }));
  pool.rotation.x = -Math.PI / 2; pool.position.y = 0.06; pool.renderOrder = 2; g.add(pool); // 눈 위에 번지는 불빛
  const light = new THREE.PointLight(0xff9448, 9, 12, 1.5); light.position.y = 1.15; g.add(light);
  circle(C.x, C.z, CAMP.pit);

  // 불티와 연기
  const N = 34, sp = new Float32Array(N * 3), spk = [], sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const spawn = (o) => { const a = Math.random() * 6.28, r = Math.random() * 0.3; Object.assign(o, { x: Math.sin(a) * r, y: 0.3 + Math.random() * 0.5, z: Math.cos(a) * r, v: 0.7 + Math.random() * 0.9, life: 1 + Math.random() * 1.6, t: 0, ph: Math.random() * 6 }); };
  for (let i = 0; i < N; i++) { const o = {}; spawn(o); o.t = Math.random() * o.life; spk.push(o); }
  const sparks = new THREE.Points(sg, new THREE.PointsMaterial({ map: glowTex, color: 0xffb055, size: 0.11, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); sparks.frustumCulled = false; g.add(sparks);
  const smokeTex = tex(64, 64, (x) => { const r = x.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(235,235,240,.6)'); r.addColorStop(1, 'rgba(235,235,240,0)'); x.fillStyle = r; x.fillRect(0, 0, 64, 64); });
  const smoke = [0, 1, 2, 3].map((i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false, opacity: 0 })); s.userData.ph = i / 4; g.add(s); return s; });

  // 통나무 의자 넷: 윗면을 살짝 깎아 앉기 좋게, 가장자리엔 눈이 남아 있어요
  [-1.1, -2.42, 2.42, 1.1].forEach((da, li) => {
    const a = IN + da, o = new THREE.Group(); o.position.set(Math.sin(a) * RING, 0, Math.cos(a) * RING); o.rotation.y = a + Math.PI; g.add(o);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.29, 1.85, 18), [li % 2 ? bark : barkD, ends, ends]); body.rotation.z = Math.PI / 2; body.position.y = 0.27; o.add(body);
    const seatTop = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.05, 0.36), mat(0xc79263, { roughness: 0.8 })); seatTop.position.set(0, 0.5, 0); o.add(seatTop);
    for (const s of [-0.62, 0.62]) { const f = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.62, 10), barkD); f.rotation.x = Math.PI / 2; f.position.set(s, 0.06, 0); o.add(f); }
    const sn = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 1.5, 4, 10), snowCap); sn.rotation.z = Math.PI / 2; sn.position.set(0, 0.44, -0.23); sn.scale.set(0.7, 1, 1); o.add(sn);
    const wx = C.x + o.position.x, wz = C.z + o.position.z; obb(wx, wz, 0.95, 0.28, -a);
    [-0.45, 0.45].forEach((sx, i) => {
      o.updateWorldMatrix(true, false); const spot = new THREE.Vector3(sx, 0.52, 0.02), p0 = o.localToWorld(spot.clone());
      W.seats.push({ id: 7 + li * 2 + i, kind: 'sit', camp: true, obj: o, spot, face: a + Math.PI, near: 1.45, at: p0, reach: (x, z) => Math.hypot(x - p0.x, z - p0.z) });
    });
  });

  // 뒤편(길 반대쪽)을 두른 기둥과 전구 줄
  const pos = [], col = [], ph = [], sz = [], warm = [[1, 0.78, 0.4], [1, 0.92, 0.7], [1, 0.6, 0.42]];
  const posts = [-1.35, -0.45, 0.45, 1.35].map((d) => { const a = IN + Math.PI + d; return [Math.sin(a) * 4.5, Math.cos(a) * 4.5]; });
  posts.forEach(([x, z], i) => {
    g.add(cyl(0.06, 0.08, 2.3, barkD, x, 1.15, z, 9), at(new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 7, 0, 6.3, 0, 1.6), snowCap), x, 2.28, z)); circle(C.x + x, C.z + z, 0.14);
    const q = posts[i + 1]; if (!q) return;
    for (let k = 0; k <= 13; k++) { const t = k / 13; pos.push(x + (q[0] - x) * t, 2.2 - Math.sin(t * Math.PI) * 0.45, z + (q[1] - z) * t); col.push(...warm[k % 3]); ph.push(i * 5 + k * 1.9); sz.push(0.3); }
  });
  { const p = new THREE.Points(glowAttrs(new THREE.BufferGeometry(), pos, col, ph, sz), ornGlowMat); p.frustumCulled = false; g.add(p); }

  // 장작 더미와, 그루터기 위 마시멜로우 그릇
  { const a = IN + Math.PI + 0.02, x = Math.sin(a) * 4.0, z = Math.cos(a) * 4.0, p = new THREE.Group(); p.position.set(x, 0, z); p.rotation.y = a; g.add(p);
    for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.7, 10), [(r + i) % 2 ? bark : barkD, ends, ends]); l.rotation.x = Math.PI / 2; l.position.set(-0.36 + i * 0.24 + r * 0.12, 0.11 + r * 0.2, 0); p.add(l); }
    p.add(at(new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.25, 4, 10), snowCap), 0, 0.64, 0)); p.children.at(-1).rotation.z = Math.PI / 2; circle(C.x + x, C.z + z, 0.5); }
  { const a = IN - 1.76, x = Math.sin(a) * 3.0, z = Math.cos(a) * 3.0, p = new THREE.Group(); p.position.set(x, 0, z); g.add(p);
    p.add(new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.46, 16), [bark, ends, ends])); p.children[0].position.y = 0.23;
    p.add(cyl(0.2, 0.13, 0.12, mat(0x5c8fc9, { roughness: 0.4 }), 0, 0.52, 0, 18));
    const mm = mat(0xfffaf2, { roughness: 0.8 }); for (let i = 0; i < 8; i++) { const b = i * 2.4, m = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.035, 5, 10), mm); m.position.set(Math.sin(b) * 0.1 * (i ? 1 : 0), 0.59 + (i > 4 ? 0.06 : 0), Math.cos(b) * 0.1 * (i ? 1 : 0)); m.rotation.set(i, b, 1); p.add(m); }
    circle(C.x + x, C.z + z, 0.3); }

  W.camp = { group: g, y: g.position.y };
  W.updaters.push((dt, t, camera) => {
    const far = Math.hypot(camera.position.x - C.x, camera.position.z - C.z) > 70; if (far) return;
    u.uTime.value = t;
    for (const m of flames) { const q = m.userData; m.scale.set(q.w, q.h * (1 + Math.sin(t * 2.1 + q.ph) * 0.09 + Math.sin(t * 5.3 + q.ph * 2) * 0.05), 1); m.rotation.y = Math.atan2(camera.position.x - C.x - m.position.x, camera.position.z - C.z - m.position.z); }
    const fl = Math.sin(t * 13) * 0.6 + Math.sin(t * 7.3) * 0.5 + Math.sin(t * 23.7) * 0.25;
    light.intensity = 9 + fl * 1.2; halo.material.opacity = 0.36 + fl * 0.03; pool.material.opacity = 0.26 + fl * 0.025; ember.material.opacity = 0.85 + fl * 0.08;
    spk.forEach((o, i) => { o.t += dt; if (o.t > o.life) spawn(o); o.y += o.v * dt; o.x += Math.sin(t * 3 + o.ph) * dt * 0.16; o.z += Math.cos(t * 2.3 + o.ph) * dt * 0.16; sp[i * 3] = o.x; sp[i * 3 + 1] = o.y; sp[i * 3 + 2] = o.z; });
    sg.attributes.position.needsUpdate = true;
    for (const s of smoke) { const k = (t * 0.14 + s.userData.ph) % 1; s.position.set(Math.sin(t * 0.5 + k * 4) * 0.35 * k, 1.5 + k * 3, -k * 0.5); s.scale.setScalar(0.4 + k * 1.3); s.material.opacity = Math.sin(k * Math.PI) * 0.26; }
  });
}
