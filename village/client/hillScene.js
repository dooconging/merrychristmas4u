// 🏮 별빛 언덕: 오르는 돌계단, 꼭대기의 등대 모양 풍등 단상, 입구가 트인 전구 울타리,
// 그리고 밤하늘의 별똥별과 가끔 피어오르는 오로라.
import * as THREE from 'three';
import { PLACES, groundHeight, HILL } from '../shared/rules.js';
import { G, lerp } from './game.js';

const hill = PLACES.hill;
const HY = groundHeight(hill.x, hill.z);
// 계단: 트리 광장에서 오는 길(남쪽, +z)을 따라 언덕 비탈에 놓여요.
export const STAIRS = { x: hill.x, w: 2.2, rise: 0.3, dTop: HILL.top, dBottom: HILL.foot };

// 비탈 높이 h가 되는 언덕 중심까지의 거리(계단 칸 경계 구하기)
function distAt(h) {
  let lo = STAIRS.dTop, hi = STAIRS.dBottom;
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (groundHeight(hill.x, hill.z + m) > h) lo = m; else hi = m; }
  return (lo + hi) / 2;
}
// 계단 위에 서면 칸 높이에 맞춰 한 칸씩 올라가요.
export function stairY(x, z, gh) {
  const d = z - hill.z;
  if (Math.abs(x - STAIRS.x) > STAIRS.w / 2 + 0.05 || d < STAIRS.dTop || d > STAIRS.dBottom) return null;
  return Math.max(gh, Math.ceil(gh / STAIRS.rise - 1e-4) * STAIRS.rise);
}

const at = (m, x, y, z) => { m.position.set(x, y, z); return m; };
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o });
const box = (w, h, d, m, x, y, z) => at(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m), x, y, z);
const cyl = (rt, rb, h, m, x, y, z, seg = 16) => at(new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m), x, y, z);
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export function buildHill(scene, W, { obb, circle, stone, snowCap, glowAttrs, ornGlowMat }) {
  const gold = mat(0xf2c14e, { metalness: 0.6, roughness: 0.3 }), postM = mat(0x6b4429, { roughness: 0.85 }), railM = mat(0x8a5a36, { roughness: 0.8 });
  const stepM = mat(0xa9afba, { roughness: 0.95 }), stepTop = mat(0xeef2f8, { roughness: 0.9 });
  const ledPos = [], ledCol = [], ledPh = [], ledSz = [];
  const WARM = [[1, 0.78, 0.4], [1, 0.5, 0.42], [0.6, 0.9, 1], [1, 0.92, 0.7], [0.7, 1, 0.6]];
  const led = (x, y, z, i, sz = 0.17) => { ledPos.push(x, y, z); ledCol.push(...WARM[i % WARM.length]); ledPh.push(i * 2.17 + x); ledSz.push(sz); };

  // ── 돌계단: 칸마다 높이 0.2m, 칸 위엔 눈, 양옆엔 계단 모양 돌담
  const n = Math.round(HY / STAIRS.rise);
  const hw = STAIRS.w / 2;
  for (let k = 1; k <= n; k++) {
    const dHi = distAt((k - 1) * STAIRS.rise), dLo = k === n ? STAIRS.dTop : distAt(k * STAIRS.rise);
    const depth = dHi - dLo, zc = hill.z + (dHi + dLo) / 2, top = k * STAIRS.rise, bot = (k - 1) * STAIRS.rise - 0.5;
    scene.add(box(STAIRS.w, top - bot, depth + 0.02, stepM, STAIRS.x, (top + bot) / 2, zc));
    scene.add(box(STAIRS.w - 0.06, 0.035, depth - 0.06, stepTop, STAIRS.x, top + 0.012, zc + 0.02));
    scene.add(box(STAIRS.w, 0.05, 0.06, mat(0x8d94a1, { roughness: 0.95 }), STAIRS.x, top - 0.02, zc + depth / 2)); // 칸 모서리
    for (const s of [-1, 1]) {
      scene.add(box(0.26, top - bot + 0.28, depth + 0.02, stone, STAIRS.x + s * (hw + 0.13), (top + 0.28 + bot) / 2, zc));
      scene.add(box(0.3, 0.06, depth + 0.04, snowCap, STAIRS.x + s * (hw + 0.13), top + 0.31, zc));
    }
    // 네 칸마다 양옆에 작은 등
    if (k % 6 === 3) for (const s of [-1, 1]) {
      const x = STAIRS.x + s * (hw + 0.13);
      scene.add(cyl(0.04, 0.05, 0.5, postM, x, top + 0.55, zc, 8), cyl(0.11, 0.08, 0.05, gold, x, top + 0.82, zc, 10));
      scene.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), new THREE.MeshStandardMaterial({ color: 0xfff1c4, emissive: 0xffb45a, emissiveIntensity: 1.8 })), x, top + 0.9, zc));
      scene.add(cyl(0.02, 0.12, 0.1, gold, x, top + 1.0, zc, 10));
      led(x, top + 0.9, zc, k, 0.6);
    }
  }

  // ── 꼭대기 광장: 별 무늬 돌바닥
  const plazaTex = canvasTex(512, 512, (x, w, h) => {
    x.fillStyle = '#b9bfca'; x.fillRect(0, 0, w, h);
    for (let r = 0; r < 9; r++) for (let a = 0; a < 6 + r * 6; a++) { const an = (a + (r % 2) * 0.5) / (6 + r * 6) * Math.PI * 2, rr = r * 28 + 14; x.fillStyle = ['#aab1bd', '#c3c8d1', '#b2b8c3'][(a + r) % 3]; x.beginPath(); x.arc(w / 2 + Math.cos(an) * rr, h / 2 + Math.sin(an) * rr, 11, 0, 7); x.fill(); }
    x.strokeStyle = '#e8c160'; x.lineWidth = 7; x.beginPath(); x.arc(w / 2, h / 2, 200, 0, 7); x.stroke(); x.lineWidth = 3; x.beginPath(); x.arc(w / 2, h / 2, 186, 0, 7); x.stroke();
    x.fillStyle = 'rgba(232,193,96,.9)';
    for (let i = 0; i < 8; i++) { const an = i / 8 * Math.PI * 2; x.save(); x.translate(w / 2 + Math.cos(an) * 193, h / 2 + Math.sin(an) * 193); x.rotate(an); x.beginPath(); for (let j = 0; j < 10; j++) { const rr = j % 2 ? 6 : 15, b = j / 10 * Math.PI * 2; x.lineTo(Math.cos(b) * rr, Math.sin(b) * rr); } x.fill(); x.restore(); }
  });
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(3.0, 48), new THREE.MeshStandardMaterial({ map: plazaTex, roughness: 0.9 }));
  plaza.rotation.x = -Math.PI / 2; plaza.position.set(hill.x, HY + 0.02, hill.z); scene.add(plaza);

  // ── 등대 모양 풍등 단상: 둥근 돌 단 → 빨강·흰 줄무늬 탑 → 난간 → 유리 등실(불빛) → 빨간 지붕
  const tower = new THREE.Group(); tower.position.set(hill.x, HY, hill.z); scene.add(tower);
  tower.add(cyl(0.95, 1.0, 0.22, stone, 0, 0.11, 0, 24), cyl(0.97, 0.97, 0.04, snowCap, 0, 0.24, 0, 24), cyl(0.72, 0.76, 0.22, stone, 0, 0.35, 0, 20), cyl(0.74, 0.74, 0.03, snowCap, 0, 0.47, 0, 20));
  const stripe = canvasTex(64, 256, (x, w, h) => { for (let i = 0; i < 4; i++) { x.fillStyle = i % 2 ? '#fff8ee' : '#d8343c'; x.fillRect(0, i * h / 4, w, h / 4); } });
  tower.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.44, 1.15, 20), new THREE.MeshStandardMaterial({ map: stripe, roughness: 0.6 })), 0, 1.05, 0));
  // 작은 문과 창
  tower.add(box(0.22, 0.34, 0.04, postM, 0, 0.66, 0.43), at(new THREE.Mesh(new THREE.CircleGeometry(0.06, 12), new THREE.MeshBasicMaterial({ color: 0xffd28a })), 0, 1.25, 0.385));
  tower.add(cyl(0.54, 0.54, 0.06, mat(0x2c3046, { metalness: 0.4, roughness: 0.5 }), 0, 1.66, 0, 24));
  { const rail = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.018, 6, 32), mat(0x2c3046, { metalness: 0.4, roughness: 0.5 })); rail.rotation.x = Math.PI / 2; rail.position.y = 1.86; tower.add(rail);
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; tower.add(cyl(0.012, 0.012, 0.2, rail.material, Math.sin(a) * 0.52, 1.77, Math.cos(a) * 0.52, 5)); } }
  const coreM = new THREE.MeshBasicMaterial({ color: 0xffd28a, toneMapped: false });
  const core = at(new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), coreM), 0, 1.92, 0); tower.add(core);
  tower.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.44, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0xf2fbff, roughness: 0.05, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide, emissive: 0xffc070, emissiveIntensity: 0.4 })), 0, 1.91, 0));
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; tower.add(cyl(0.015, 0.015, 0.44, gold, Math.sin(a) * 0.3, 1.91, Math.cos(a) * 0.3, 5)); }
  tower.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.36, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xc8373d, { roughness: 0.5 })), 0, 2.13, 0));
  tower.add(cyl(0.38, 0.38, 0.04, gold, 0, 2.14, 0, 24), at(new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), gold), 0, 2.53, 0), cyl(0.012, 0.012, 0.3, gold, 0, 2.66, 0, 5));
  const towerLight = new THREE.PointLight(0xffb45a, 3, 9, 1.6); towerLight.position.y = 1.92; tower.add(towerLight);
  // 천천히 도는 등대 불빛 두 줄기
  const beamMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    uniforms: { uA: { value: 0.5 } },
    vertexShader: 'varying float vY; void main(){ vY = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform float uA; varying float vY; void main(){ float a = pow(vY, 2.2) * uA; gl_FragColor = vec4(vec3(1.0,0.82,0.5) * a, a); }',
  });
  const beams = new THREE.Group(); beams.position.y = 1.92; tower.add(beams);
  for (const s of [0, Math.PI]) { const b = new THREE.Mesh(new THREE.ConeGeometry(0.9, 7, 20, 1, true), beamMat); b.geometry.translate(0, -3.5, 0); b.rotation.z = Math.PI / 2; const holder = new THREE.Group(); holder.rotation.y = s; holder.add(b); beams.add(holder); }
  // 단상에서 반짝이가 천천히 하늘로 올라가요(풍등이 떠나는 자리)
  const sparkN = 40, sparkGeo = new THREE.BufferGeometry(), sparkP = new Float32Array(sparkN * 3), sparkPh = [];
  for (let i = 0; i < sparkN; i++) sparkPh.push(Math.random());
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkP, 3));
  const dot = canvasTex(32, 32, (x) => { const g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,230,170,.7)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); });
  const sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ size: 0.16, map: dot, color: 0xffe2a0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  sparks.frustumCulled = false; scene.add(sparks);
  circle(hill.x, hill.z, 0.85);
  W.pedTop = new THREE.Vector3(hill.x, HY + 2.2, hill.z);

  // ── 전구 울타리: 언덕 꼭대기를 빙 두르고, 계단 쪽(남쪽)은 입구로 트여 있어요.
  const FR = 3.55, gate = 0.42, posts = [];
  const N = 30;
  for (let i = 0; i <= N; i++) { const a = gate + (Math.PI * 2 - gate * 2) * i / N; posts.push({ a, x: hill.x + Math.sin(a) * FR, z: hill.z + Math.cos(a) * FR }); }
  posts.forEach((p, i) => {
    const y = groundHeight(p.x, p.z), big = i === 0 || i === N;
    scene.add(cyl(big ? 0.1 : 0.06, big ? 0.11 : 0.07, big ? 1.5 : 0.95, postM, p.x, y + (big ? 0.75 : 0.47), p.z, 8));
    scene.add(at(new THREE.Mesh(new THREE.SphereGeometry(big ? 0.13 : 0.08, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), snowCap), p.x, y + (big ? 1.5 : 0.95), p.z));
    circle(p.x, p.z, 0.12);
    if (i === N) return;
    const q = posts[i + 1], qy = groundHeight(q.x, q.z), dx = q.x - p.x, dz = q.z - p.z, len = Math.hypot(dx, dz), ry = Math.atan2(-dz, dx);
    for (const h of [0.35, 0.72]) { const r = box(len, 0.05, 0.05, railM, (p.x + q.x) / 2, (y + qy) / 2 + h, (p.z + q.z) / 2); r.rotation.y = ry; scene.add(r); }
    obb((p.x + q.x) / 2, (p.z + q.z) / 2, len / 2, 0.08, -ry);
    for (let j = 0; j < 4; j++) { const u = (j + 0.5) / 4; led(lerp(p.x, q.x, u), lerp(y, qy, u) + 0.9 - Math.sin(u * Math.PI) * 0.13, lerp(p.z, q.z, u), i * 4 + j); }
  });
  // 입구 아치: 별 장식과 전구
  { const a0 = posts[0], a1 = posts[N], y0 = groundHeight(a0.x, a0.z);
    const span = Math.hypot(a1.x - a0.x, a1.z - a0.z), cx = (a0.x + a1.x) / 2, cz = (a0.z + a1.z) / 2;
    for (const p of [a0, a1]) scene.add(cyl(0.09, 0.1, 2.5, postM, p.x, y0 + 1.25, p.z, 10));
    const arc = new THREE.Mesh(new THREE.TorusGeometry(span / 2, 0.06, 8, 28, Math.PI), postM); arc.position.set(cx, y0 + 2.45, cz); arc.rotation.y = Math.atan2(-(a1.z - a0.z), a1.x - a0.x); scene.add(arc);
    for (let i = 0; i <= 16; i++) { const t = i / 16 * Math.PI; const v = new THREE.Vector3(Math.cos(t) * span / 2, Math.sin(t) * span / 2, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), arc.rotation.y); led(cx + v.x, y0 + 2.45 + v.y + 0.07, cz + v.z, i); }
    const star = new THREE.Shape(); for (let j = 0; j < 10; j++) { const r = j % 2 ? 0.12 : 0.28, b = j / 10 * Math.PI * 2 + Math.PI / 2; star[j ? 'lineTo' : 'moveTo'](Math.cos(b) * r, Math.sin(b) * r); }
    const st = new THREE.Mesh(new THREE.ExtrudeGeometry(star, { depth: 0.06, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 }), new THREE.MeshStandardMaterial({ color: 0xffd36b, emissive: 0xffb02e, emissiveIntensity: 0.9, metalness: 0.3, roughness: 0.4 }));
    st.position.set(cx, y0 + 2.45 + span / 2 + 0.25, cz); st.rotation.y = arc.rotation.y; scene.add(st); W.hillStar = st;
    const signTex = canvasTex(512, 128, (x, w, h) => { x.fillStyle = '#2b3566'; x.beginPath(); x.roundRect(0, 0, w, h, 30); x.fill(); x.strokeStyle = '#f2c14e'; x.lineWidth = 7; x.beginPath(); x.roundRect(8, 8, w - 16, h - 16, 24); x.stroke(); x.fillStyle = '#ffe9b0'; x.font = '800 62px Pretendard, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(PLACES.hill.name, w / 2, h / 2 + 3); });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.38), new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.7, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 0.25 }));
    sign.position.set(cx, y0 + 2.15, cz); sign.rotation.y = arc.rotation.y + Math.PI; scene.add(sign); }
  { const p = new THREE.Points(glowAttrs(new THREE.BufferGeometry(), ledPos, ledCol, ledPh, ledSz), ornGlowMat); p.frustumCulled = false; scene.add(p); }

  // ── 별똥별: 카메라가 보는 쪽 하늘에서 가끔 사선으로 휙
  const shootMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide,
    uniforms: { uA: { value: 1 } },
    vertexShader: 'attribute float aT; varying float vT; void main(){ vT = aT; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform float uA; varying float vT; void main(){ float a = pow(vT, 2.5) * uA; gl_FragColor = vec4(vec3(0.85,0.92,1.0) * a + vec3(1.0,0.95,0.8) * pow(vT, 12.0) * uA, a); }',
  });
  const shooters = [0, 1, 2].map(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
    g.setAttribute('aT', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 1]), 1));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const m = new THREE.Mesh(g, shootMat.clone()); m.frustumCulled = false; m.visible = false; m.renderOrder = -5; scene.add(m);
    return { m, p: new THREE.Vector3(), v: new THREE.Vector3(), life: 0, max: 1, len: 10 };
  });
  let nextShoot = 2;
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), side = new THREE.Vector3(), toCam = new THREE.Vector3();
  const spawn = (camera) => {
    const s = shooters.find((x) => x.life <= 0); if (!s) return;
    const fwd = camera.getWorldDirection(tmpA); const yaw = Math.atan2(fwd.x, fwd.z) + (Math.random() - 0.5) * 1.6;
    const el = 0.45 + Math.random() * 0.6, R = 90;
    s.p.set(camera.position.x + Math.sin(yaw) * Math.cos(el) * R, camera.position.y + Math.sin(el) * R, camera.position.z + Math.cos(yaw) * Math.cos(el) * R);
    const dirSide = Math.random() < 0.5 ? -1 : 1;
    s.v.set(Math.cos(yaw) * dirSide, -0.45 - Math.random() * 0.3, -Math.sin(yaw) * dirSide).normalize().multiplyScalar(55 + Math.random() * 25);
    s.max = s.life = 0.8 + Math.random() * 0.5; s.len = 9 + Math.random() * 7; s.m.visible = true;
  };
  W.shootStar = () => spawn(G.camera);

  // ── 오로라: 북쪽 하늘에 일렁이는 초록·보라 커튼. 가끔 피었다가 사라져요.
  const auroraMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    uniforms: { uTime: { value: 0 }, uA: { value: 0 } },
    vertexShader: `uniform float uTime; varying vec2 vUv;
      void main(){ vUv = uv; vec3 p = position;
        p.z += sin(p.x * 0.035 + uTime * 0.18) * 14.0 + sin(p.x * 0.011 - uTime * 0.07) * 18.0;
        p.y += sin(p.x * 0.05 + uTime * 0.3) * 2.5 * uv.y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `uniform float uTime; uniform float uA; varying vec2 vUv;
      void main(){
        float band = smoothstep(0.0, 0.22, vUv.y) * (1.0 - smoothstep(0.45, 1.0, vUv.y));
        float rays = 0.55 + 0.45 * sin(vUv.x * 140.0 + sin(vUv.x * 17.0 + uTime * 0.6) * 4.0 + uTime * 0.5);
        rays *= 0.55 + 0.45 * sin(vUv.x * 31.0 - uTime * 0.35);
        float flow = 0.6 + 0.4 * sin(vUv.x * 6.0 + uTime * 0.25);
        float edge = smoothstep(0.0, 0.15, vUv.x) * (1.0 - smoothstep(0.85, 1.0, vUv.x));
        vec3 col = mix(vec3(0.25, 1.0, 0.6), vec3(0.55, 0.4, 1.0), smoothstep(0.3, 0.95, vUv.y));
        col = mix(col, vec3(1.0, 0.45, 0.75), smoothstep(0.75, 1.0, vUv.y) * 0.5);
        float a = band * rays * flow * edge * uA * 1.25;
        gl_FragColor = vec4(col * a, a);
      }`,
  });
  const auroras = [];
  for (const [dz, y, w, h, ph] of [[-95, 28, 240, 46, 0], [-120, 36, 260, 40, 1.7]]) {
    const g = new THREE.PlaneGeometry(w, h, 96, 1); g.translate(0, h / 2, 0);
    const m = new THREE.Mesh(g, auroraMat); m.position.set(hill.x + (ph ? 30 : -10), y, hill.z + dz); m.renderOrder = -6; m.frustumCulled = false; scene.add(m); auroras.push(m);
  }
  // 켜졌다 꺼지는 시간표: 처음엔 금방 보이고, 그다음엔 40~90초 쉬었다 25~40초 동안
  let auroraOn = true, auroraNext = 34, auroraK = 0;
  W.aurora = (on = true) => { auroraOn = on; auroraNext = performance.now() / 1000 + 40; };

  W.updaters.push((dt, t, camera) => {
    const night = W.nightK ?? 0;
    // 등대
    beams.rotation.y = t * 0.6;
    beamMat.uniforms.uA.value = 0.06 + night * 0.16;
    const fl = 0.9 + Math.sin(t * 7) * 0.06 + Math.sin(t * 13) * 0.04;
    core.scale.setScalar(fl); towerLight.intensity = 2.4 * fl + night * 1.5;
    for (let i = 0; i < sparkN; i++) { const u = (t * 0.12 + sparkPh[i]) % 1, a = sparkPh[i] * 40 + t * 0.4; sparkP.set([hill.x + Math.sin(a) * (0.25 + u * 0.8), HY + 2.2 + u * 6, hill.z + Math.cos(a) * (0.25 + u * 0.8)], i * 3); }
    sparkGeo.attributes.position.needsUpdate = true;
    if (W.hillStar) W.hillStar.rotation.z = Math.sin(t * 1.5) * 0.08;
    // 별똥별
    const looking = G.acting === 'hill-sky';
    nextShoot -= dt;
    if (nextShoot <= 0) { if (night > 0.2 || looking) spawn(camera); nextShoot = looking ? 1.2 + Math.random() * 2.5 : 3 + Math.random() * 5; }
    for (const s of shooters) {
      if (s.life <= 0) continue;
      s.life -= dt; if (s.life <= 0) { s.m.visible = false; continue; }
      s.p.addScaledVector(s.v, dt);
      const k = s.life / s.max, fade = Math.min(1, (1 - k) * 6) * Math.min(1, k * 3);
      tmpA.copy(s.p); tmpB.copy(s.v).normalize().multiplyScalar(-s.len).add(s.p);
      toCam.copy(camera.position).sub(s.p); side.copy(s.v).cross(toCam).normalize().multiplyScalar(0.3);
      const pa = s.m.geometry.attributes.position;
      pa.setXYZ(0, tmpB.x - side.x * 0.2, tmpB.y - side.y * 0.2, tmpB.z - side.z * 0.2); pa.setXYZ(1, tmpB.x + side.x * 0.2, tmpB.y + side.y * 0.2, tmpB.z + side.z * 0.2);
      pa.setXYZ(2, tmpA.x + side.x, tmpA.y + side.y, tmpA.z + side.z); pa.setXYZ(3, tmpA.x - side.x, tmpA.y - side.y, tmpA.z - side.z);
      pa.needsUpdate = true;
      s.m.material.uniforms.uA.value = fade * (0.35 + Math.max(night, looking ? 1 : 0) * 0.65);
    }
    // 오로라
    if (t > auroraNext) { auroraOn = !auroraOn; auroraNext = t + (auroraOn ? 25 + Math.random() * 15 : 40 + Math.random() * 50); }
    auroraK = lerp(auroraK, auroraOn ? 1 : 0, Math.min(1, dt * 0.4));
    auroraMat.uniforms.uTime.value = t;
    auroraMat.uniforms.uA.value = auroraK * (0.25 + night * 0.75);
    for (const m of auroras) m.visible = auroraMat.uniforms.uA.value > 0.003;
  });
}
