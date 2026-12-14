// ⛲ 소원 분수: 3단 분수대. 동전이 들어간 그릇에 그대로 남아 모두에게 보여요.
import * as THREE from 'three';
import { PLACES, COLORS } from '../shared/rules.js';

// 분수 전체 크기(모양은 그대로 1.8배)
const S = 1.8;
// 던지는 자리(PLACES.lake)에서 광장 반대쪽으로 7.6m. FDIR = 던지는 자리에서 분수를 바라보는 방향
const LK = PLACES.lake, LL = Math.hypot(LK.x, LK.z);
export const FDIR = { x: LK.x / LL, z: LK.z / LL };
export const FOUNTAIN = { x: LK.x + FDIR.x * 7.6, z: LK.z + FDIR.z * 7.6, r: 2.55 * S };
// 분수가 옮겨 오기 전 자리: 그때 던진 동전도 새 분수의 같은 자리에 그대로 보여요
const OLD_FOUNTAIN = { x: -27.6, z: 0 };
// 그릇 세 개: 물 높이, 물 반지름, 테두리 반지름, 동전이 놓일 수 있는 가장 안쪽
export const TIERS = [
  { y: 0.42, r: 2.28, rim: 2.42, rimY: 0.56, min: 0.62 },
  { y: 1.3, r: 1.02, rim: 1.12, rimY: 1.37, min: 0.3 },
  { y: 2.18, r: 0.44, rim: 0.52, rimY: 2.25, min: 0.16 },
].map((t) => ({ y: t.y * S, r: t.r * S, rim: t.rim * S, rimY: t.rimY * S, min: t.min * S }));
const TOP_Y = 2.75 * S;

const at = (m, x, y, z) => { m.position.set(x, y, z); return m; };
const lathe = (pts, m, seg = 40) => new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg), m);

// 동전이 가라앉을 자리: 저장된 x, z가 그 그릇 안이면 그대로, 아니면(예전 호수 동전) 번호로 정함
export function coinSpot(c) {
  const t = TIERS[c.hole]; if (!t) return null;
  let dx = (c.x ?? 0) - FOUNTAIN.x, dz = (c.z ?? 0) - FOUNTAIN.z, d = Math.hypot(dx, dz);
  const ox = (c.x ?? 0) - OLD_FOUNTAIN.x, oz = (c.z ?? 0) - OLD_FOUNTAIN.z;
  if (Math.hypot(ox, oz) < d) { dx = ox; dz = oz; d = Math.hypot(dx, dz); }
  if (!(d >= t.min && d <= t.r - 0.1)) {
    const a = (c.id || 1) * 2.39996, f = ((c.id || 1) * 0.61803) % 1; d = t.min + (t.r - 0.12 - t.min) * f;
    dx = Math.cos(a) * d; dz = Math.sin(a) * d;
  }
  return new THREE.Vector3(FOUNTAIN.x + dx, t.y - 0.05, FOUNTAIN.z + dz);
}
// 던지는 쪽(+x, 동쪽)으로 치우친 새 자리 하나
export function newCoinSpot(hole, fromX, fromZ) {
  const t = TIERS[hole], base = Math.atan2(fromZ - FOUNTAIN.z, fromX - FOUNTAIN.x);
  const a = base + (Math.random() - 0.5) * (hole === 0 ? 1.6 : 2.4), d = hole === 0 ? (1.35 + Math.random() * 0.75) * S : t.min + Math.random() * (t.r - 0.14 - t.min);
  return new THREE.Vector3(FOUNTAIN.x + Math.cos(a) * d, t.y, FOUNTAIN.z + Math.sin(a) * d);
}
// 빗나간 동전이 맞는 곳: 힘이 모자라면 아래 테두리, 넘치면 꼭대기 장식
export function rimSpot(kind, fromX, fromZ) {
  const base = Math.atan2(fromZ - FOUNTAIN.z, fromX - FOUNTAIN.x) + (Math.random() - 0.5) * 0.6;
  if (kind >= 3) return new THREE.Vector3(FOUNTAIN.x + Math.cos(base) * 0.12 * S, TOP_Y - 0.1, FOUNTAIN.z + Math.sin(base) * 0.12);
  const t = TIERS[kind];
  return new THREE.Vector3(FOUNTAIN.x + Math.cos(base) * t.rim, t.rimY + 0.02, FOUNTAIN.z + Math.sin(base) * t.rim);
}

export function buildFountain(scene, W, { snowCap, canvasTex, glowByColor, circle, glowAttrs, ornGlowMat }) {
  const F = FOUNTAIN, g = new THREE.Group(); g.position.set(F.x, 0, F.z); g.scale.setScalar(S); scene.add(g);
  const marble = new THREE.MeshStandardMaterial({ color: 0xe9e4dc, roughness: 0.55 });
  const marbleDark = new THREE.MeshStandardMaterial({ color: 0xc9c1b6, roughness: 0.7 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xf2c14e, metalness: 0.6, roughness: 0.3 });

  // 둘레 돌바닥(바퀴 모양 무늬)
  const pave = canvasTex(512, 512, (x, w, h) => {
    x.fillStyle = '#c9ccd6'; x.fillRect(0, 0, w, h);
    for (let r = 0; r < 8; r++) for (let a = 0; a < 8 + r * 7; a++) {
      const an = (a + (r % 2) * 0.5) / (8 + r * 7) * Math.PI * 2, rr = r * 30 + 20;
      x.fillStyle = ['#bfc3cf', '#d3d6df', '#c4c8d3'][(a + r) % 3]; x.beginPath(); x.arc(w / 2 + Math.cos(an) * rr, h / 2 + Math.sin(an) * rr, 12, 0, 7); x.fill();
    }
    x.strokeStyle = '#9fb7cf'; x.lineWidth = 6; x.beginPath(); x.arc(w / 2, h / 2, 236, 0, 7); x.stroke();
  });
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(4.3, 56), new THREE.MeshStandardMaterial({ map: pave, roughness: 0.9 }));
  plaza.rotation.x = -Math.PI / 2; plaza.position.y = 0.025; g.add(plaza);

  // 아래 큰 수조: 바깥벽, 테두리, 테두리 위 눈
  g.add(lathe([[2.5, 0], [2.56, 0.08], [2.5, 0.16], [2.46, 0.5], [2.52, 0.54], [2.5, 0.6], [2.32, 0.6], [2.3, 0.3], [0.1, 0.3]], marble, 64));
  { const rim = new THREE.Mesh(new THREE.TorusGeometry(2.41, 0.1, 8, 72), marbleDark); rim.rotation.x = Math.PI / 2; rim.position.y = 0.6; g.add(rim); }
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2 + 0.3, s = new THREE.Mesh(new THREE.SphereGeometry(0.16 + (i % 3) * 0.04, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), snowCap); s.scale.set(1.6, 0.5, 1); s.rotation.y = -a; s.position.set(Math.cos(a) * 2.41, 0.66, Math.sin(a) * 2.41); g.add(s); }
  // 가운데 기둥과 두 그릇
  g.add(lathe([[0.42, 0.3], [0.32, 0.45], [0.26, 0.8], [0.3, 1.0], [0.2, 1.05]], marble));
  g.add(lathe([[0.16, 1.02], [0.35, 1.06], [0.8, 1.18], [1.1, 1.3], [1.15, 1.38], [1.08, 1.38], [1.02, 1.32], [0.1, 1.26]], marble, 56));
  g.add(lathe([[0.18, 1.3], [0.13, 1.5], [0.11, 1.85], [0.15, 1.98]], marble));
  g.add(lathe([[0.08, 1.96], [0.2, 2.0], [0.45, 2.12], [0.53, 2.25], [0.47, 2.25], [0.44, 2.2], [0.05, 2.15]], marble, 40));
  g.add(lathe([[0.1, 2.18], [0.07, 2.4], [0.1, 2.5], [0.05, 2.55]], marble));
  g.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 10), gold), 0, 2.6, 0));
  g.add(at(new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 10), gold), 0, 2.72, 0));

  // 물: 잔물결이 퍼지는 수면
  const waterMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform float uTime; varying vec2 vP;
      void main(){ float d = length(vP);
        float ring = 0.5 + 0.5 * sin(d * 18.0 - uTime * 3.2);
        float spark = pow(0.5 + 0.5 * sin(vP.x * 23.0 + uTime * 1.7) * sin(vP.y * 19.0 - uTime * 1.3), 9.0);
        vec3 c = mix(vec3(0.18, 0.5, 0.72), vec3(0.42, 0.78, 0.95), ring * 0.45) + spark * 0.5;
        gl_FragColor = vec4(c, 0.72); }`,
  });
  for (const t of TIERS) { const w = new THREE.Mesh(new THREE.CircleGeometry(t.r / S, 48), waterMat); w.rotation.x = -Math.PI / 2; w.position.y = t.y / S; g.add(w); } // g가 이미 S배라 원래 크기로
  // 그릇 가장자리에서 흘러내리는 물줄기(물결이 아래로 흐름)
  const fallMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform float uTime; varying vec2 vUv;
      void main(){ float s = 0.55 + 0.45 * sin(vUv.x * 120.0 + sin(vUv.x * 9.0) * 3.0);
        float f = 0.6 + 0.4 * sin(vUv.y * 30.0 + uTime * 9.0 + vUv.x * 40.0);
        float a = s * f * (0.25 + 0.35 * vUv.y);
        gl_FragColor = vec4(vec3(0.75, 0.92, 1.0), a); }`,
  });
  for (const [r0, r1, y0, y1] of [[0.52, 0.6, 2.25, 1.32], [1.14, 1.24, 1.37, 0.44]]) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, y0 - y1, 48, 1, true), fallMat); c.position.y = (y0 + y1) / 2; g.add(c);
  }
  // 꼭대기에서 솟는 물방울
  const N = 70, dropP = new Float32Array(N * 3), dropPh = Array.from({ length: N }, () => Math.random());
  const dropGeo = new THREE.BufferGeometry(); dropGeo.setAttribute('position', new THREE.BufferAttribute(dropP, 3));
  const dotT = canvasTex(32, 32, (x) => { const gr = x.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(200,235,255,.6)'); gr.addColorStop(1, 'rgba(200,235,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 32, 32); });
  const drops = new THREE.Points(dropGeo, new THREE.PointsMaterial({ size: 0.09, map: dotT, transparent: true, depthWrite: false, color: 0xdff4ff }));
  drops.frustumCulled = false; g.add(drops);
  const light = new THREE.PointLight(0x9fdcff, 1.2, 6, 1.8); light.position.y = 1.4; g.add(light);
  circle(F.x, F.z, F.r);
  buildChristmas(scene, { snowCap, canvasTex, circle, glowAttrs, ornGlowMat, gold });

  // 동전: 들어간 그릇 바닥에 그대로(테두리는 던진 사람 색)
  const coinGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.025, 20), rimGeo = new THREE.TorusGeometry(0.11, 0.022, 6, 20);
  const coinMat = new THREE.MeshStandardMaterial({ color: 0xffcf5a, metalness: 0.75, roughness: 0.25, emissive: 0x4a3600 });
  const coinRimMat = glowByColor(new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.05 }), '0.4');
  const coins = new THREE.InstancedMesh(coinGeo, coinMat, 80), coinRims = new THREE.InstancedMesh(rimGeo, coinRimMat, 80);
  coins.count = coinRims.count = 0; coins.frustumCulled = coinRims.frustumCulled = false; scene.add(coins, coinRims);
  const dummy = new THREE.Object3D(), col = new THREE.Color();
  W.coinItems = [];
  W.setCoins = (list) => {
    const show = list.filter((c) => c.hole >= 0 && c.hole <= 2).slice(0, 80);
    W.coinItems = show; coins.count = coinRims.count = show.length;
    show.forEach((c, i) => {
      dummy.position.copy(coinSpot(c)); dummy.rotation.set(0.15 * Math.sin(c.id || i), ((c.id || i) * 1.7) % 6.28, 0); dummy.scale.setScalar(1); dummy.updateMatrix(); coins.setMatrixAt(i, dummy.matrix);
      dummy.rotation.set(Math.PI / 2, 0, 0); dummy.updateMatrix(); coinRims.setMatrixAt(i, dummy.matrix); coinRims.setColorAt(i, col.set(COLORS[c.color]?.hex || '#fff'));
    });
    coins.instanceMatrix.needsUpdate = coinRims.instanceMatrix.needsUpdate = true; if (coinRims.instanceColor) coinRims.instanceColor.needsUpdate = true;
  };
  W.coinMesh = coins; W.coinGeo = coinGeo; W.coinMat = coinMat; // 분수 속 동전을 누르면 던진 사람이 보여요

  W.updaters.push((dt, t) => {
    waterMat.uniforms.uTime.value = t; fallMat.uniforms.uTime.value = t;
    for (let i = 0; i < N; i++) {
      const u = (t * 0.9 + dropPh[i]) % 1, a = dropPh[i] * 40, sp = 0.18 + (dropPh[i] * 7 % 1) * 0.22;
      dropP.set([Math.cos(a) * sp * u, 2.62 + u * 0.9 - u * u * 1.25, Math.sin(a) * sp * u], i * 3);
    }
    dropGeo.attributes.position.needsUpdate = true;
  });
}

// 🎄 분수 둘레 크리스마스 장식: 지팡이 사탕 기둥과 전구 가랜드, 작은 트리 네 그루, 선물 상자, 테두리 전구, 꼭대기 별
function buildChristmas(scene, { snowCap, canvasTex, circle, glowAttrs, ornGlowMat, gold }) {
  const F = FOUNTAIN, toward = Math.atan2(PLACES.lake.z - F.z, PLACES.lake.x - F.x); // 던지는 자리 쪽
  const lp = [], lc = [], lph = [], lsz = [];
  const COLS = [[1, 0.3, 0.28], [1, 0.84, 0.4], [0.4, 1, 0.55], [0.5, 0.8, 1], [1, 0.95, 0.8]];
  const led = (x, y, z, i, sz = 0.18) => { lp.push(x, y, z); lc.push(...COLS[i % COLS.length]); lph.push(i * 1.37); lsz.push(sz); };
  const P = (a, r) => [F.x + Math.cos(a) * r, F.z + Math.sin(a) * r];
  const angGap = (a) => Math.abs(Math.atan2(Math.sin(a - toward), Math.cos(a - toward)));

  // 아래 수조 테두리를 따라 전구
  for (let i = 0; i < 64; i++) { const a = i / 64 * Math.PI * 2, [x, z] = P(a, 2.5 * S); led(x, 0.62 * S + 0.06, z, i, 0.14); }
  // 가운데 그릇 테두리 전구
  for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2, [x, z] = P(a, 1.16 * S); led(x, 1.4 * S + 0.04, z, i + 3, 0.12); }

  // 지팡이 사탕 기둥 + 사이를 잇는 초록 가랜드(던지는 쪽은 비워 둠)
  const stripe = canvasTex(64, 256, (x, w, h) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.fillStyle = '#d8343c'; for (let i = -4; i < 12; i++) { x.beginPath(); x.moveTo(0, i * 32); x.lineTo(w, i * 32 - 40); x.lineTo(w, i * 32 - 20); x.lineTo(0, i * 32 + 20); x.fill(); } });
  stripe.wrapS = stripe.wrapT = THREE.RepeatWrapping;
  const caneM = new THREE.MeshStandardMaterial({ map: stripe, roughness: 0.35 }), green = new THREE.MeshStandardMaterial({ color: 0x2f7a52, roughness: 0.8 }), bowM = new THREE.MeshStandardMaterial({ color: 0xc8373d, roughness: 0.5 });
  const R = 6.1, canes = [];
  for (let i = 0; i < 14; i++) { const a = toward + 0.45 + i / 13 * (Math.PI * 2 - 0.9); canes.push(a); }
  canes.forEach((a, i) => {
    const [x, z] = P(a, R), c = new THREE.Group(); c.position.set(x, 0, z); c.rotation.y = -a; scene.add(c);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.3, 12), caneM); post.position.y = 0.65; c.add(post);
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.08, 10, 16, Math.PI), caneM); hook.position.set(0.16, 1.3, 0); c.add(hook);
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.035, 6, 12), bowM); bow.position.set(0, 1.05, 0.09); bow.scale.set(1.6, 1, 1); c.add(bow);
    circle(x, z, 0.15);
    if (i === canes.length - 1) return;
    const b = canes[i + 1];
    for (let k = 0; k <= 10; k++) {
      const u = k / 10, aa = a + (b - a) * u, [gx, gz] = P(aa, R), gy = 1.12 - Math.sin(u * Math.PI) * 0.32;
      if (k < 10) { const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11, 0), green); leaf.position.set(gx, gy, gz); leaf.rotation.set(k, i, k * 2); scene.add(leaf); }
      if (k % 2 === 1) led(gx, gy + 0.08, gz, i * 5 + k, 0.17);
    }
  });

  // 작은 크리스마스 트리 네 그루와 선물 상자
  const giftCols = [0xc8373d, 0x2f6fe0, 0xe9b400, 0x2f9e5c, 0x8e4ec6, 0xe8609f];
  [0.85, 2.3, 3.95, 5.45].forEach((off, ti) => {
    const a = toward + off, [x, z] = P(a, 9.2), t = new THREE.Group(); t.position.set(x, 0, z); scene.add(t);
    t.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.5, 8), new THREE.MeshStandardMaterial({ color: 0x6e4a2f })), 0, 0.25, 0));
    [[1.15, 1.3, 0.9], [0.9, 1.1, 1.65], [0.6, 0.9, 2.3]].forEach(([r, h, y]) => { t.add(at(new THREE.Mesh(new THREE.ConeGeometry(r, h, 10), new THREE.MeshStandardMaterial({ color: 0x2f7a52, roughness: 0.85, flatShading: true })), 0, y, 0)); t.add(at(new THREE.Mesh(new THREE.ConeGeometry(r * 0.55, h * 0.25, 10), snowCap), 0, y + h * 0.4, 0)); });
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), new THREE.MeshStandardMaterial({ color: 0xffd36b, emissive: 0xffb02e, emissiveIntensity: 1.2 })); star.position.y = 2.9; t.add(star);
    for (let k = 0; k < 26; k++) { const u = k / 26, h = 0.55 + u * 2.1, rr = 1.12 * (1 - u * 0.78), aa = u * 14 + ti; led(x + Math.cos(aa) * rr, h, z + Math.sin(aa) * rr, k + ti * 3, 0.15); }
    circle(x, z, 1.0);
    for (let k = 0; k < 3; k++) {
      const ga = a + (k - 1) * 0.16, [bx, bz] = P(ga, 9.2 - 1.3 - (k % 2) * 0.35), s = 0.32 + (k % 2) * 0.12;
      const gift = new THREE.Group(); gift.position.set(bx, s / 2, bz); gift.rotation.y = ga * 3 + k; scene.add(gift);
      gift.add(new THREE.Mesh(new THREE.BoxGeometry(s, s, s), new THREE.MeshStandardMaterial({ color: giftCols[(ti * 3 + k) % giftCols.length], roughness: 0.6 })));
      for (const r of [0, Math.PI / 2]) { const rb = new THREE.Mesh(new THREE.BoxGeometry(s + 0.01, s + 0.01, 0.05), gold); rb.rotation.y = r; gift.add(rb); }
      gift.add(at(new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.02, 6, 12), gold), 0, s / 2 + 0.04, 0));
    }
  });

  // 꼭대기 장식 위의 빛나는 별
  const shape = new THREE.Shape(); for (let j = 0; j < 10; j++) { const r = j % 2 ? 0.13 : 0.3, b = j / 10 * Math.PI * 2 + Math.PI / 2; shape[j ? 'lineTo' : 'moveTo'](Math.cos(b) * r, Math.sin(b) * r); }
  const star = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 }), new THREE.MeshStandardMaterial({ color: 0xffd36b, emissive: 0xffb02e, emissiveIntensity: 1.1, metalness: 0.3, roughness: 0.4 }));
  star.position.set(F.x, TOP_Y + 0.75, F.z); scene.add(star);
  // 가운데 기둥의 리스(초록 고리 + 빨간 리본)
  const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.38 * S, 0.1, 8, 28), green); wreath.rotation.x = Math.PI / 2; wreath.position.set(F.x, 0.92 * S, F.z); scene.add(wreath);
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), bowM); b.position.set(F.x + Math.cos(a) * 0.38 * S, 0.92 * S + 0.08, F.z + Math.sin(a) * 0.38 * S); scene.add(b); }
  { const [x, z] = P(toward, 0.38 * S + 0.08), bow = new THREE.Group(); bow.position.set(x, 0.92 * S + 0.05, z); bow.rotation.y = -toward + Math.PI / 2; scene.add(bow);
    for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.045, 6, 12), bowM); l.position.x = s * 0.13; l.scale.set(1.3, 0.8, 1); bow.add(l); const tail = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.3, 0.02), bowM); tail.position.set(s * 0.07, -0.2, 0); tail.rotation.z = s * 0.3; bow.add(tail); } }

  { const p = new THREE.Points(glowAttrs(new THREE.BufferGeometry(), lp, lc, lph, lsz), ornGlowMat); p.frustumCulled = false; scene.add(p); }
  return star;
}
