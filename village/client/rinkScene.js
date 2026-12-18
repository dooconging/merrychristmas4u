// 🎣 꽁꽁 얼음호수: 광장 서쪽에서 마을 뒤 빈터까지 길게 뻗은 타원 얼음판.
// 가운데 울타리로 나눠서 남쪽은 얼음 낚시터(빨간 낚시 오두막, 낚시 텐트, 얼음 구멍), 북쪽은 얼음 썰매장(빨강·파랑 깃발).
// 반들반들한 얼음(스케이트 자국, 잔금), 둘레의 눈 둔덕과 전구 줄.
import * as THREE from 'three';
import { PLACES, RINK, RINK_GATE } from '../shared/rules.js';

export const ICE_Y = 0.05;
// 얼음 안인지(1 미만이면 안): 타원 기준 거리
export const rinkK = (x, z) => Math.hypot((x - RINK.x) / RINK.rx, (z - RINK.z) / RINK.rz);
// 낚시 자리와 그 앞 얼음 구멍(낚시터 가운데 쪽으로 1.1m)
const spot = PLACES.rink;
const toC = new THREE.Vector2(RINK.x - spot.x, RINK.z + RINK.rz * 0.45 - spot.z).normalize();
// 가운데 울타리: 입구(RINK_GATE)에서 서쪽 끝 가까이까지
export const FENCE = { x0: RINK_GATE, x1: RINK.x - RINK.rx * 0.97, z: RINK.z };
// 광장 쪽에서 얼음판으로 들어오는 자리(둘레 울타리를 여기만 비움)
const toO = new THREE.Vector2(-RINK.x, -RINK.z).normalize(), tEdge = 1 / Math.hypot(toO.x / RINK.rx, toO.y / RINK.rz);
export const ENTRY = { x: RINK.x + toO.x * tEdge * 1.1, z: RINK.z + toO.y * tEdge * 1.1 };
export const HOLE = { x: spot.x + toC.x * 1.1, z: spot.z + toC.y * 1.1, face: Math.atan2(toC.x, toC.y) };

const at = (m, x, y, z) => { m.position.set(x, y, z); return m; };
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o });

export function buildRink(scene, W, { snowCap, canvasTex, circle, obb, glowAttrs, ornGlowMat }) {
  // ── 얼음판
  const iceTex = canvasTex(1600, 840, (x, w, h) => {
    const g = x.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, w / 2);
    g.addColorStop(0, '#d9f0fb'); g.addColorStop(0.7, '#c4e3f4'); g.addColorStop(1, '#e8f6fd');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    // 깊은 얼음 얼룩
    for (let i = 0; i < 70; i++) { x.fillStyle = `rgba(120,175,210,${0.04 + Math.random() * 0.06})`; x.beginPath(); x.ellipse(Math.random() * w, Math.random() * h, 30 + Math.random() * 90, 20 + Math.random() * 50, Math.random() * 3, 0, 7); x.fill(); }
    // 스케이트·썰매 자국: 길게 휘어진 하얀 선
    x.lineCap = 'round';
    for (let i = 0; i < 90; i++) {
      x.strokeStyle = `rgba(255,255,255,${0.25 + Math.random() * 0.35})`; x.lineWidth = 1 + Math.random() * 2.2;
      const cx = w / 2 + (Math.random() - 0.5) * w * 0.6, cy = h / 2 + (Math.random() - 0.5) * h * 0.6, r = 80 + Math.random() * 260, a = Math.random() * 7;
      x.beginPath(); x.arc(cx, cy, r, a, a + 0.6 + Math.random() * 1.4); x.stroke();
    }
    // 가는 잔금
    x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 1;
    for (let i = 0; i < 16; i++) { let px = Math.random() * w, py = Math.random() * h; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 6; k++) { px += (Math.random() - 0.5) * 70; py += (Math.random() - 0.5) * 70; x.lineTo(px, py); } x.stroke(); }
    // 가장자리 서리
    const e = x.createRadialGradient(w / 2, h / 2, w * 0.38, w / 2, h / 2, w / 2); e.addColorStop(0, 'rgba(255,255,255,0)'); e.addColorStop(1, 'rgba(255,255,255,.85)');
    x.fillStyle = e; x.fillRect(0, 0, w, h);
  });
  const iceMat = new THREE.MeshStandardMaterial({ map: iceTex, roughness: 0.08, metalness: 0.15, emissive: 0x9fd2ee, emissiveIntensity: 0.08 });
  const ice = new THREE.Mesh(new THREE.CircleGeometry(1, 72), iceMat);
  ice.rotation.x = -Math.PI / 2; ice.scale.set(RINK.rx, RINK.rz, 1); ice.position.set(RINK.x, ICE_Y - 0.01, RINK.z); ice.renderOrder = 1; scene.add(ice);
  W.rinkIce = ice;

  // ── 둘레의 눈 둔덕(얼음판으로는 걸어 들어갈 수 있게 낮고 듬성듬성)
  const N = 170, banks = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), snowCap, N), q = new THREE.Object3D();
  for (let i = 0; i < N; i++) {
    const a = i / N * Math.PI * 2, j = 1.07 + Math.random() * 0.06;
    q.position.set(RINK.x + Math.cos(a) * RINK.rx * j, -0.05, RINK.z + Math.sin(a) * RINK.rz * j);
    q.rotation.set(0, -a, 0); q.scale.set(0.5 + Math.random() * 0.5, 0.16 + Math.random() * 0.16, 0.9 + Math.random() * 0.8); q.updateMatrix(); banks.setMatrixAt(i, q.matrix);
  }
  scene.add(banks);

  // ── 전구 줄: 둘레 짧은 나무 기둥 사이로 늘어진 알록달록 전구
  const lp = [], lc = [], lph = [], lsz = [];
  const COLS = [[1, 0.35, 0.3], [1, 0.85, 0.45], [0.55, 0.9, 1], [0.6, 1, 0.6], [1, 0.6, 0.9]];
  const wood = mat(0x6e4a2f), POSTS = 50, postP = [];
  for (let i = 0; i < POSTS; i++) {
    const a = i / POSTS * Math.PI * 2, x = RINK.x + Math.cos(a) * (RINK.rx + 1.25), z = RINK.z + Math.sin(a) * (RINK.rz + 1.25);
    postP.push([x, z]);
    if (Math.hypot(x - ENTRY.x, z - ENTRY.z) < 5.6) continue; // 광장에서 들어오는 쪽은 넓게 비움(양쪽으로 갈라져 들어가요)
    scene.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.7, 8), wood), x, 0.85, z));
    scene.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), snowCap), x, 1.72, z));
  }
  for (let i = 0; i < POSTS; i++) {
    const [x0, z0] = postP[i], [x1, z1] = postP[(i + 1) % POSTS];
    if (Math.hypot(x0 - ENTRY.x, z0 - ENTRY.z) < 5.6 || Math.hypot(x1 - ENTRY.x, z1 - ENTRY.z) < 5.6) continue;
    for (let k = 0; k <= 6; k++) { const u = k / 6; lp.push(x0 + (x1 - x0) * u, 1.62 - Math.sin(u * Math.PI) * 0.35, z0 + (z1 - z0) * u); lc.push(...COLS[(i * 7 + k) % 5]); lph.push(i * 3 + k); lsz.push(0.17); }
  }
  // ── 가운데 울타리: 낮은 눈 둔덕 위로 나무 기둥, 늘어진 밧줄 두 줄과 전구. 입구 쪽은 비워 두어 양쪽으로 갈라져 들어가요
  { const { x0, x1, z } = FENCE, n = Math.round((x0 - x1) / 2.3), rope = mat(0xe9dcc4, { roughness: 0.9 }), q2 = new THREE.Object3D();
    const ridge = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), snowCap, n * 3);
    for (let i = 0; i < n * 3; i++) { q2.position.set(x0 - (x0 - x1) * (i + 0.5) / (n * 3), ICE_Y - 0.02, z + (Math.random() - 0.5) * 0.15); q2.rotation.set(0, Math.random() * 3, 0); q2.scale.set(0.55 + Math.random() * 0.3, 0.14 + Math.random() * 0.08, 0.35 + Math.random() * 0.15); q2.updateMatrix(); ridge.setMatrixAt(i, q2.matrix); }
    scene.add(ridge);
    const top = [];
    for (let i = 0; i <= n; i++) {
      const x = x0 - (x0 - x1) * i / n; top.push(x);
      scene.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.05, 8), wood), x, ICE_Y + 0.52, z));
      scene.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), snowCap), x, ICE_Y + 1.07, z));
    }
    for (let i = 0; i < n; i++) for (const [y, sag] of [[0.95, 0.12], [0.55, 0.06]]) {
      const pts = Array.from({ length: 9 }, (_, k) => { const u = k / 8; return new THREE.Vector3(top[i] + (top[i + 1] - top[i]) * u, ICE_Y + y - Math.sin(u * Math.PI) * sag, z); });
      scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 8, 0.016, 5), rope));
      if (y > 0.9) for (let k = 1; k < 8; k += 2) { const p = pts[k]; lp.push(p.x, p.y - 0.05, p.z); lc.push(...COLS[(i * 3 + k) % 5]); lph.push(i * 5 + k); lsz.push(0.15); }
    }
    obb((x0 + x1) / 2, z, (x0 - x1) / 2, 0.16); // 걸어서는 넘어가지 못해요
  }
  { const p = new THREE.Points(glowAttrs(new THREE.BufferGeometry(), lp, lc, lph, lsz), ornGlowMat); p.frustumCulled = false; scene.add(p); }

  // ── 얼음 썰매장(북쪽): 빨강·파랑 깃발이 번갈아 늘어선 길
  { const pole = mat(0xf4f4f8, { roughness: 0.5 }), flagR = mat(0xe5484d, { side: THREE.DoubleSide }), flagB = mat(0x435cf5, { side: THREE.DoubleSide });
    for (let i = 0; i < 7; i++) {
      const x = RINK_GATE - 4 - i * 5, zz = RINK.z - 4.6 + (i % 2 ? 1.6 : -1.6);
      if (rinkK(x, zz) > 0.85) continue;
      const g = new THREE.Group(); g.position.set(x, ICE_Y, zz); scene.add(g);
      g.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 1.3, 6), pole), 0, 0.65, 0));
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.3), i % 2 ? flagB : flagR); fl.position.set(0.22, 1.12, 0); g.add(fl);
      g.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.06, 12), snowCap), 0, 0.03, 0));
      W.updaters.push((dt, t) => { fl.rotation.y = Math.sin(t * 2.2 + i) * 0.35; });
    }
  }
  // ── 얼음 낚시터(남쪽): 작은 낚시 텐트 두 채
  { const cloth = [mat(0x3f8d6a, { roughness: 0.85 }), mat(0xf2b134, { roughness: 0.85 })];
    [[RINK.x - 7, RINK.z + 5.2, 0.4], [RINK.x + 7.5, RINK.z + 6.4, -0.6]].forEach(([x, zz, r], i) => {
      const g = new THREE.Group(); g.position.set(x, ICE_Y, zz); g.rotation.y = r; scene.add(g);
      const tent = new THREE.Mesh(new THREE.ConeGeometry(0.9, 1.5, 4, 1, true), cloth[i]); tent.material.side = THREE.DoubleSide; tent.position.y = 0.75; tent.rotation.y = Math.PI / 4; g.add(tent);
      const door = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.7), mat(0x2a2f3a)); door.position.set(0, 0.36, 0.5); door.rotation.x = -0.52; g.add(door);
      g.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), snowCap), 0, 1.5, 0));
      circle(x, zz, 0.85);
    });
  }

  // ── 빨간 낚시 오두막(낚시터 남쪽 둔덕 위) + 나무 의자, 양동이
  { const hut = new THREE.Group(); hut.position.set(RINK.x + 1, 0, RINK.z + RINK.rz + 2.4); hut.rotation.y = Math.PI; scene.add(hut); // 낚시터를 바라봄
    const red = mat(0xb8363a, { roughness: 0.7 }), cream = mat(0xfff1d6), roofM = mat(0x5a3c27);
    hut.add(at(new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.6, 1.5), red), 0, 0.8, 0));
    for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.08, 1.7), roofM); r.position.set(s * 0.45, 1.83, 0); r.rotation.z = s * -0.55; hut.add(r); const sn = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.08, 1.72), snowCap); sn.position.set(s * 0.47, 1.9, 0); sn.rotation.z = s * -0.55; hut.add(sn); }
    hut.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.1, 0.04), cream), 0, 0.55, 0.77));
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.32), new THREE.MeshStandardMaterial({ color: 0xffd98a, emissive: 0xffb84a, emissiveIntensity: 1.1 })); win.position.set(0.6, 1.05, 0.76); hut.add(win);
    const sign = canvasTex(256, 96, (x, w, h) => { x.fillStyle = '#fff1d6'; x.beginPath(); x.roundRect(0, 0, w, h, 18); x.fill(); x.fillStyle = '#8a2f2f'; x.font = '800 44px Pretendard, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('🎣 낚시', w / 2, h / 2 + 2); });
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.34), new THREE.MeshStandardMaterial({ map: sign, emissive: 0xffffff, emissiveMap: sign, emissiveIntensity: 0.25 })); sg.position.set(0, 1.42, 0.77); hut.add(sg);
    obb(hut.position.x, hut.position.z, 0.95, 0.8, -hut.rotation.y);
  }
  // ── 얼음 구멍: 낚시하는 사람이 고른 자리마다 하나씩. 금 → 구멍 → 다시 얼어붙음(다 얼면 사라짐)
  const crackTex = canvasTex(256, 256, (x, w, h) => {
    x.strokeStyle = 'rgba(255,255,255,.95)'; x.lineWidth = 3; x.lineCap = 'round';
    for (let i = 0; i < 9; i++) { let px = w / 2, py = h / 2, a = i / 9 * Math.PI * 2 + Math.random() * 0.4; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 5; k++) { a += (Math.random() - 0.5) * 0.8; px += Math.cos(a) * 22; py += Math.sin(a) * 22; x.lineTo(px, py); } x.stroke(); }
    x.strokeStyle = 'rgba(150,200,230,.8)'; x.lineWidth = 2; x.beginPath(); x.arc(w / 2, h / 2, 50, 0, 7); x.stroke();
  });
  const crackGeo = new THREE.PlaneGeometry(1.3, 1.3), waterGeo = new THREE.CircleGeometry(0.36, 28), rimGeo = new THREE.TorusGeometry(0.38, 0.05, 8, 28);
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x0f3a5c, roughness: 0.1, metalness: 0.2, emissive: 0x062033, emissiveIntensity: 0.5 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xeaf7ff, roughness: 0.2 });
  const holes = new Set();
  W.holes = holes;
  W.makeHole = (x, z) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
    const crack = new THREE.Mesh(crackGeo, new THREE.MeshBasicMaterial({ map: crackTex, transparent: true, opacity: 0, depthWrite: false }));
    crack.rotation.set(-Math.PI / 2, 0, Math.random() * 6); crack.position.y = ICE_Y + 0.012; crack.renderOrder = 3; g.add(crack);
    const water = new THREE.Mesh(waterGeo, waterMat); water.rotation.x = -Math.PI / 2; water.position.y = ICE_Y + 0.015; water.renderOrder = 4; water.scale.setScalar(0.001); g.add(water);
    const rim = new THREE.Mesh(rimGeo, rimMat); rim.rotation.x = Math.PI / 2; rim.position.y = ICE_Y + 0.02; rim.scale.setScalar(0.001); g.add(rim);
    const h = { x, z, k: 0, freeze: 0,
      // k: 0(멀쩡) ~ 1(금이 다 감) ~ 2(구멍 뚫림)
      set(k) { h.k = k; crack.material.opacity = Math.min(1, k); crack.scale.setScalar(0.4 + Math.min(1, k) * 0.6); const o = Math.max(0, k - 1); water.scale.setScalar(Math.max(0.001, o)); rim.scale.setScalar(Math.max(0.001, o)); },
      refreeze(sec) { h.freeze = sec; },
      dispose() { holes.delete(h); scene.remove(g); crack.material.dispose(); },
    };
    holes.add(h); return h;
  };
  W.updaters.push((dt) => { for (const h of [...holes]) if (h.freeze > 0) { h.freeze -= dt; if (h.freeze <= 0) h.dispose(); else if (h.freeze < 3) h.set(1 + h.freeze / 3); } });
}

// 🪣 물고기 양동이: 하늘색 법랑 양동이(테두리 · 손잡이 · 물). 잡은 물고기가 하나씩 쏙 들어가 머리를 내밀어요.
export function makeBucket() {
  const g = new THREE.Group();
  const body = mat(0x6f9be0, { roughness: 0.35, metalness: 0.25, side: THREE.DoubleSide });
  g.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.16, 0.34, 24, 1, true), body), 0, 0.17, 0));
  const bottom = at(new THREE.Mesh(new THREE.CircleGeometry(0.16, 20), body), 0, 0.005, 0); bottom.rotation.x = -Math.PI / 2; g.add(bottom);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.018, 8, 28), mat(0xeef3ff, { roughness: 0.3, metalness: 0.4 })); rim.rotation.x = Math.PI / 2; rim.position.y = 0.34; g.add(rim);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.012, 6, 24), mat(0xeef3ff, { roughness: 0.3, metalness: 0.4 })); band.rotation.x = Math.PI / 2; band.position.y = 0.06; g.add(band);
  const wtr = at(new THREE.Mesh(new THREE.CircleGeometry(0.195, 22), mat(0x2c6a9a, { roughness: 0.15, emissive: 0x0b2a44, emissiveIntensity: 0.4 })), 0, 0.27, 0); wtr.rotation.x = -Math.PI / 2; g.add(wtr);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.011, 6, 20, Math.PI), mat(0x9aa3b5, { metalness: 0.7, roughness: 0.3 })); handle.position.y = 0.34; g.add(handle);
  for (const s of [-1, 1]) g.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), mat(0x9aa3b5, { metalness: 0.7 })), s * 0.21, 0.34, 0));
  g.userData.handle = handle; g.userData.fish = [];
  // 물고기 한 마리 담기: 머리를 위로 비스듬히 내밀고 꼬리를 살랑
  g.addFish = (F) => {
    const n = g.userData.fish.length, m = makeCatch(F); m.scale.setScalar(0.75);
    const a = n * 2.4, r = n ? 0.08 : 0.03;
    m.position.set(Math.cos(a) * r, 0.3 + Math.min(n, 4) * 0.012, Math.sin(a) * r); m.rotation.set(-1.1, a, 0);
    g.add(m); g.userData.fish.push(m); return m;
  };
  g.wiggle = (t) => g.userData.fish.forEach((m, i) => { m.rotation.z = Math.sin(t * 7 + i * 2) * 0.25; });
  return g;
}

// 낚은 것 3D 모형(물고기: 몸통 + 꼬리 + 눈, 장화: 신발 모양)
export function makeCatch(f) {
  const g = new THREE.Group();
  if (f.name === '낡은 장화') {
    const m = mat(f.color, { roughness: 0.9 });
    g.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 0.16), m), 0, 0.12, 0));
    g.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.3), m), 0, -0.05, 0.08));
    g.add(at(new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.02, 6, 12), mat(0x3a2f26)), 0, 0.3, 0));
    return g;
  }
  const glow = f.name === '별빛 물고기' || f.name === '황금 잉어';
  const m = new THREE.MeshStandardMaterial({ color: f.color, roughness: 0.3, metalness: f.name === '황금 잉어' ? 0.6 : 0.2, emissive: glow ? f.color : 0x000000, emissiveIntensity: glow ? 0.5 : 0 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.12, 18, 12), m); body.scale.set(0.55, 0.85, 1.8); g.add(body);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.16, 4), m); tail.rotation.x = -Math.PI / 2; tail.scale.set(0.3, 1, 1); tail.position.z = -0.27; g.add(tail);
  const fin = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.1, 4), m); fin.position.set(0, 0.12, 0.02); fin.scale.set(0.3, 1, 1.4); g.add(fin);
  const ink = new THREE.MeshBasicMaterial({ color: 0x1b1d2a });
  for (const s of [-1, 1]) g.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), ink), s * 0.06, 0.03, 0.15));
  if (f.name === '송어') { const band = new THREE.Mesh(new THREE.SphereGeometry(0.121, 18, 12), new THREE.MeshStandardMaterial({ color: 0xe58aa0, transparent: true, opacity: 0.55 })); band.scale.set(0.56, 0.3, 1.7); g.add(band); }
  return g;
}
