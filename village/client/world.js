// 마을 풍경: 땅, 하늘, 바다, 장소 6곳의 모습, 그리고 쌓이는 것들(오너먼트, 동전, 유리병, 풍등, 별)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PLACES, HOLES, COLORS, LIGHTS, groundHeight, TREE_SLOTS, HILL } from '../shared/rules.js';
import { rand, clamp, lerp } from './game.js';
import { buildBakery, BAKERY, cookieGeo, cookieMat } from './bakery.js';
import { buildHill, stairY } from './hillScene.js';
import { buildFountain, FOUNTAIN, FDIR } from './fountain.js';
import { buildSled, nearRail } from './sledScene.js';
import { buildRink, rinkK, ICE_Y } from './rinkScene.js';

export const LAKE = { x: FOUNTAIN.x, z: FOUNTAIN.z, r: FOUNTAIN.r }; // 소원 분수 자리
export const CABIN = { x0: 25, x1: 36.5, z0: 13, z1: 22, floor: 0.14 }; // 온기 오두막: 11.5m × 9m (예전 9 × 7보다 넓게)
export const DOCK = { x: 0, w: 1.15, z0: 29.5, z1: 43.6, y: 0.18 };
export const SHORE_Z = 28; // 여기서부터 바닷가 쪽으로 땅이 내려가요
const SEA_Z = 32.3;

// 땅 높이(바닷가는 바다 쪽으로 내려감)
// 바닷속 땅은 바다에서 멀어질수록 깊어져요. 바다 물결은 평평하고, 멀리서 하늘빛 안개로 스르르 녹아 수평선이 돼요.
export function seaDrop(x, z) {
  const dz = z - SEA_Z; if (dz <= 0) return 0;
  return Math.min(30, Math.max(0, dz - 22) * 0.3);
}
export function groundY(x, z) {
  let y = groundHeight(x, z);
  if (z > SHORE_Z) { const t = clamp((z - SHORE_Z) / 7, 0, 1); y -= 1.3 * t * t * (3 - 2 * t); }
  if (z > SEA_Z + 4) y -= seaDrop(x, z) + 1.5 * clamp((z - SEA_Z - 4) / 4, 0, 1); // 물속 땅도 바다를 따라 내려감
  return y;
}
// 눈사람이 서는 높이(부두와 오두막 바닥 포함)
export function standY(x, z) {
  { const sy = stairY(x, z, groundY(x, z)); if (sy !== null) return sy; } // 별빛 언덕 계단은 한 칸씩
  if (Math.abs(x - DOCK.x) < DOCK.w + 0.1 && z > DOCK.z0 && z < DOCK.z1) return Math.max(groundY(x, z), DOCK.y);
  if (x > CABIN.x0 && x < CABIN.x1 && z > CABIN.z0 && z < CABIN.z1) return CABIN.floor;
  if (rinkK(x, z) < 1) return Math.max(groundY(x, z), ICE_Y); // 얼음판 위
  return groundY(x, z);
}

const at = (m, x, y, z) => { m.position.set(x, y, z); return m; };
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o });
const box = (w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); return b; };
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.userData.canvas = c; return t;
}
function redraw(tex, draw) { const c = tex.userData.canvas; const x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height); draw(x, c.width, c.height); tex.needsUpdate = true; }

export function buildWorld(scene) {
  const W = { colliders: { circles: [], boxes: [] }, blockers: [], pick: [], updaters: [] };
  const circle = (x, z, r) => W.colliders.circles.push({ x, z, r });
  const obb = (x, z, hw, hd, rot = 0) => W.colliders.boxes.push({ x, z, hw, hd, rot, c: Math.cos(rot), s: Math.sin(rot) });
  const dotTex = canvasTex(32, 32, (x) => { const g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,245,210,.8)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); });

  // ── 하늘: 해 질 녘. 북쪽(별빛 언덕) 하늘과 언덕 가까이는 밤
  const skyU = { uNight: { value: 0 }, uTime: { value: 0 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `uniform float uNight; uniform float uTime; varying vec3 vD;
      float h3(vec3 p){ p = fract(p*0.3183099+.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      void main(){
        vec3 d = normalize(vD); float h = clamp(d.y, -0.1, 1.0);
        vec3 dusk = mix(vec3(0.98,0.70,0.55), vec3(0.62,0.50,0.72), smoothstep(0.0,0.25,h));
        dusk = mix(dusk, vec3(0.20,0.27,0.52), smoothstep(0.2,0.75,h));
        vec3 night = mix(vec3(0.17,0.19,0.40), vec3(0.03,0.05,0.16), smoothstep(0.0,0.6,h));
        float n = clamp(uNight*0.9 + max(0.0,-d.z)*0.45*smoothstep(-0.05,0.3,h) + max(0.0,-d.z)*uNight*0.3, 0.0, 1.0);
        vec3 c = mix(dusk, night, n);
        vec3 g = floor(d*260.0); float s = h3(g);
        float tw = 0.6 + 0.4*sin(uTime*2.0 + s*40.0);
        c += vec3(1.0,0.96,0.85) * step(0.9975, s) * smoothstep(0.35,0.9,n) * smoothstep(0.02,0.2,h) * tw;
        gl_FragColor = vec4(c,1.0);
      }`,
  }));
  sky.renderOrder = -10; scene.add(sky);
  scene.fog = new THREE.Fog(0xd9c2c8, 60, 190);
  const fogDusk = new THREE.Color(0xd9c2c8), fogNight = new THREE.Color(0x283058);

  // ── 빛
  const hemi = new THREE.HemisphereLight(0xcfd8ff, 0xf3e6dc, 1.15); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffcfa6, 1.4); sun.position.set(-30, 25, 40); scene.add(sun);

  // ── 땅: 길과 광장은 꼭꼭 밟힌 눈 색
  const roads = [[0, 0, PLACES.lake.x, PLACES.lake.z], [0, 0, 0, PLACES.dock.z], [0, 0, 0, PLACES.hill.z], [0, 0, PLACES.shop.x, PLACES.shop.z], [0, 0, CABIN.x0 - 1.1, (CABIN.z0 + CABIN.z1) / 2], [0, 0, PLACES.sled.x, PLACES.sled.z], [0, 0, PLACES.rink.x - PLACES.rink.x / Math.hypot(PLACES.rink.x, PLACES.rink.z) * 2.1, PLACES.rink.z - PLACES.rink.z / Math.hypot(PLACES.rink.x, PLACES.rink.z) * 2.1]];
  const segDist = (px, pz, [ax, az, bx, bz]) => { const vx = bx - ax, vz = bz - az; const t = clamp(((px - ax) * vx + (pz - az) * vz) / (vx * vx + vz * vz), 0, 1); return Math.hypot(px - ax - vx * t, pz - az - vz * t); };
  const ground = new THREE.PlaneGeometry(420, 420, 330, 330); ground.rotateX(-Math.PI / 2);
  const gp = ground.attributes.position; const gc = new Float32Array(gp.count * 3);
  const cSnow = new THREE.Color(0xf4f7fb), cPath = new THREE.Color(0xd9e0ea), cSand = new THREE.Color(0xe9dfd0), cPlaza = new THREE.Color(0xe6ebf2), tmp = new THREE.Color();
  for (let i = 0; i < gp.count; i++) {
    const x = gp.getX(i), z = gp.getZ(i);
    gp.setY(i, groundY(x, z));
    let road = Infinity; for (const r of roads) road = Math.min(road, segDist(x, z, r));
    tmp.copy(cSnow);
    const plaza = Math.hypot(x, z);
    if (plaza < 8.5) tmp.lerp(cPlaza, clamp((8.5 - plaza) / 1.2, 0, 1));
    if (road < 2.4 && plaza > 7) tmp.lerp(cPath, clamp((2.4 - road) / 1.6, 0, 1) * 0.35); // 큰길 둘레가 살짝 그늘져 보이게
    if (z > SHORE_Z + 1) tmp.lerp(cSand, clamp((z - SHORE_Z - 1) / 3, 0, 1) * 0.8);
    gc.set([tmp.r, tmp.g, tmp.b], i * 3);
  }
  ground.setAttribute('color', new THREE.BufferAttribute(gc, 3)); ground.computeVertexNormals();
  scene.add(new THREE.Mesh(ground, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 })));

  const snowCap = mat(0xffffff, { roughness: 0.9, flatShading: true });
  // ── 큰길: 사람들이 오가며 꼭꼭 다져진 눈길. 가장자리가 흐릿하게 번지고, 발자국과 썰매 자국이 남아 있어요.
  //    길은 살짝 구불구불하고, 가장자리엔 치워 둔 눈이 낮게 쌓여 있어요.
  { const TH = 512;
    const trailTex = canvasTex(256, TH, (x, w, h) => {
      // 1) 다져진 눈: 그늘진 푸른 흰색에 고운 얼룩
      x.fillStyle = '#cfd9ea'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 520; i++) { const px = Math.random() * w, py = Math.random() * h, r = 2 + Math.random() * 9; x.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.3)' : 'rgba(160,178,210,.2)'; x.beginPath(); x.ellipse(px, py, r, r * 0.7, Math.random() * 3, 0, 7); x.fill(); }
      // 2) 썰매 자국 두 줄(위아래가 이어지게 살짝 굽이침)
      for (const cx of [w * 0.43, w * 0.58]) { x.strokeStyle = 'rgba(160,178,208,.45)'; x.lineWidth = 3; x.beginPath(); for (let y = 0; y <= h; y += 8) { const xx = cx + Math.sin(y / h * Math.PI * 2) * 6; y ? x.lineTo(xx, y) : x.moveTo(xx, y); } x.stroke(); x.strokeStyle = 'rgba(255,255,255,.7)'; x.lineWidth = 1.5; x.beginPath(); for (let y = 0; y <= h; y += 8) { const xx = cx + 2.5 + Math.sin(y / h * Math.PI * 2) * 6; y ? x.lineTo(xx, y) : x.moveTo(xx, y); } x.stroke(); }
      // 3) 오가는 발자국: 두 줄로 번갈아
      const foot = (fx, fy, a) => { x.save(); x.translate(fx, fy); x.rotate(a); x.fillStyle = 'rgba(128,148,186,.55)'; x.beginPath(); x.ellipse(0, 0, 6, 10, 0, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,.55)'; x.beginPath(); x.ellipse(-1.5, -2, 3, 5, 0, 0, 7); x.fill(); x.restore(); };
      for (const [lane, dir, ph] of [[w * 0.3, 0, 0], [w * 0.7, Math.PI, 22]]) for (let y = ph, k = 0; y < h; y += 44, k++) foot(lane + (k % 2 ? 9 : -9) + Math.sin(y / h * Math.PI * 4) * 6, y, dir + (Math.random() - 0.5) * 0.3);
      // 4) 가장자리: 위아래가 이어지는 물결 모양으로 부드럽게 번짐
      const m = document.createElement('canvas'); m.width = w; m.height = h; const mx = m.getContext('2d');
      const edge = (y, s) => 30 + Math.sin(y / h * Math.PI * 2 * 3 + s) * 10 + Math.sin(y / h * Math.PI * 2 * 7 + s * 2) * 6;
      for (let k = 0; k < 12; k++) { mx.fillStyle = 'rgba(255,255,255,.16)'; mx.beginPath(); for (let y = 0; y <= h; y += 8) mx.lineTo(edge(y, 0) - 26 + k * 4.5, y); for (let y = h; y >= 0; y -= 8) mx.lineTo(w - edge(y, 1.7) + 26 - k * 4.5, y); mx.closePath(); mx.fill(); }
      x.globalCompositeOperation = 'destination-in'; x.drawImage(m, 0, 0); x.globalCompositeOperation = 'source-over';
    });
    trailTex.wrapT = THREE.RepeatWrapping; trailTex.anisotropy = 8;
    const trailMat = new THREE.MeshStandardMaterial({ map: trailTex, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const RW = 2.5, TILE = 5.2;
    const ends = { lake: 0.5, dock: PLACES.dock.z - DOCK.z0 - 0.3, hill: HILL.foot - 0.2, shop: 1.2, cabin: 0.3, sled: 0.8, rink: 0.2 };
    const keys = ['lake', 'dock', 'hill', 'shop', 'cabin', 'sled', 'rink'];
    const bankGeo = new THREE.SphereGeometry(1, 10, 6), banks = [];
    roads.forEach(([ax, az, bx, bz], ri) => {
      const L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L, nx = -uz, nz = ux;
      const a0 = 7.2, a1 = L - (ends[keys[ri]] ?? 0.5), pos = [], uv = [], idx = [];
      // 살짝 구불구불: 양 끝에서는 곧게(광장과 장소에 반듯이 닿도록)
      const wig = (d) => Math.sin(Math.PI * clamp((d - a0) / (a1 - a0), 0, 1)) * (Math.sin(d * 0.21 + ri * 1.7) * 0.38 + Math.sin(d * 0.53 + ri) * 0.12);
      const wid = (d) => RW * (1 + Math.sin(d * 0.37 + ri * 2.3) * 0.08) * Math.min(1, 0.55 + (d - a0) * 0.3); // 광장에서 퍼져 나오듯
      const steps = Math.ceil((a1 - a0) / 0.5);
      for (let i = 0; i <= steps; i++) {
        const d = a0 + (a1 - a0) * i / steps, o = wig(d), cx = ax + ux * d + nx * o, cz = az + uz * d + nz * o, hw = wid(d) / 2;
        for (const sd of [-1, 1]) { const x = cx + nx * sd * hw, z = cz + nz * sd * hw; pos.push(x, groundY(x, z) + 0.03, z); uv.push(sd < 0 ? 0 : 1, d / TILE); }
        if (i < steps) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
        // 길가에 치워 둔 낮은 눈 둔덕(드문드문)
        if (i % 3 === 0 && d > a0 + 1.5 && d < a1 - 1.5) for (const sd of [-1, 1]) {
          if (Math.random() < 0.45) continue;
          const off = hw + 0.15 + Math.random() * 0.25, x = cx + nx * sd * off, z = cz + nz * sd * off;
          banks.push([x, groundY(x, z) - 0.03, z, 0.35 + Math.random() * 0.4, 0.09 + Math.random() * 0.08, Math.atan2(ux, uz)]);
        }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      const m = new THREE.Mesh(g, trailMat); m.renderOrder = 1; scene.add(m);
    });
    const bm = new THREE.InstancedMesh(bankGeo, snowCap, banks.length), q = new THREE.Object3D();
    banks.forEach(([x, y, z, r, h, a], i) => { q.position.set(x, y, z); q.rotation.set(0, a, 0); q.scale.set(r * 0.7, h, r * 1.3); q.updateMatrix(); bm.setMatrixAt(i, q.matrix); });
    scene.add(bm);
  }
  // 장소 표지판: 빨강·하양 사탕지팡이 기둥 꼭대기에 빨간 공, 둥근 빨간 간판 둘레엔 꼬마 전구가 줄지어 반짝(꼬리 물기),
  //    아래엔 대표 문구 화살표 하나: 속에서 불이 켜진 듯 은은히 빛나는 크림색 팻말(바람에 살짝 흔들려요).
  //    글씨는 Pretendard, 자간 -2%(글자 크기의 2%만큼 좁게). 글꼴이 늦게 오면 받은 뒤 다시 그려요.
  const SIGN_FONT = 'Pretendard, sans-serif', signRedraws = [], haloMats = [];
  const canLS = typeof CanvasRenderingContext2D !== 'undefined' && 'letterSpacing' in CanvasRenderingContext2D.prototype;
  const signFont = (cx, fs, weight = 700) => { cx.font = `${weight} ${fs}px ${SIGN_FONT}`; cx.__ls = -0.02 * fs; if (canLS) cx.letterSpacing = `${cx.__ls}px`; };
  const lsWidth = (cx, t) => cx.measureText(t).width + (canLS ? 0 : cx.__ls * Math.max(0, [...t].length - 1));
  // 자간을 지원하지 않는 브라우저에선 한 글자씩 놓아 같은 간격을 만들어요
  const lsText = (cx, t, x, y) => { if (canLS || !cx.__ls) { cx.fillText(t, x, y); return; }
    const w = lsWidth(cx, t), al = cx.textAlign; let px = al === 'center' ? x - w / 2 : al === 'right' ? x - w : x; cx.textAlign = 'left';
    for (const ch of t) { cx.fillText(ch, px, y); px += cx.measureText(ch).width + cx.__ls; } cx.textAlign = al; };
  const candyTex = canvasTex(64, 256, (x, w, h) => { x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, h); x.fillStyle = '#d63a3f'; for (let k = -2; k < 10; k++) { x.beginPath(); x.moveTo(0, k * 32); x.lineTo(w, k * 32 - 28); x.lineTo(w, k * 32 - 12); x.lineTo(0, k * 32 + 16); x.fill(); } });
  candyTex.wrapS = candyTex.wrapT = THREE.RepeatWrapping;
  const signRed = new THREE.MeshStandardMaterial({ color: 0xd63a3f, roughness: 0.45 }), signRedD = new THREE.MeshStandardMaterial({ color: 0xa8262c, roughness: 0.6 });
  const signLit = new THREE.MeshStandardMaterial({ color: 0xfff1d6, emissive: 0xffd9a0, emissiveIntensity: 0.35, roughness: 0.5 });
  const ballMat = new THREE.MeshStandardMaterial({ color: 0xd63a3f, roughness: 0.25, metalness: 0.1 });
  const bulbOn = [0, 1].map(() => new THREE.MeshStandardMaterial({ color: 0xfff1c4, emissive: 0xffd27a, emissiveIntensity: 1.6, roughness: 0.3 }));
  const G_BULB = new THREE.SphereGeometry(0.024, 10, 8);
  const swings = [];
  W.updaters.push((dt, t) => {
    const k = Math.floor(t * 3) % 2; bulbOn[k].emissiveIntensity = 2.2; bulbOn[1 - k].emissiveIntensity = 0.55; // 번갈아 켜지는 전구(꼬리 물기)
    for (const s of swings) s.g.rotation.y = Math.sin(t * 1.1 + s.ph) * 0.05;
    for (const [i, m] of haloMats.entries()) m.opacity = 0.5 + 0.12 * Math.sin(t * 1.6 + i * 1.3); // 불빛이 숨 쉬듯 은은하게
  });
  // 둥근 모서리 사각형 / 화살표 윤곽(미터 단위, 가운데 0,0). dir: 화살표 머리 방향(+1 오른쪽, -1 왼쪽), notch: 꼬리를 V자로 파요
  const roundRectPath = (c, w, h, r) => { const x = -w / 2, y = -h / 2; c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r); c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h); c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r); c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); };
  // 화살표 팻말 윤곽: 꼬리 쪽 모서리는 둥글게, 머리는 넓은 각도로 끝을 둥글린 뭉툭한 화살표(dir: 머리 방향 ±1)
  const arrowPath = (c, w, h, dir) => { const hw = w / 2, hh = h / 2, head = h * 0.5, r = h * 0.24, tip = h * 0.2, P = (px, py) => [px * dir, py];
    const tx = hw, sx = hw - head, k = tip / Math.hypot(head, hh); // 머리 끝 둥글림: 끝점에서 tip만큼 떨어진 두 점을 곡선으로
    c.moveTo(...P(-hw + r, -hh)); c.lineTo(...P(sx - r * 0.5, -hh)); c.quadraticCurveTo(...P(sx, -hh), ...P(sx + r * 0.5 * head / Math.hypot(head, hh), -hh + r * 0.5 * hh / Math.hypot(head, hh)));
    c.lineTo(...P(tx - head * k, -hh * k)); c.quadraticCurveTo(...P(tx, 0), ...P(tx - head * k, hh * k));
    c.lineTo(...P(sx + r * 0.5 * head / Math.hypot(head, hh), hh - r * 0.5 * hh / Math.hypot(head, hh))); c.quadraticCurveTo(...P(sx, hh), ...P(sx - r * 0.5, hh));
    c.lineTo(...P(-hw + r, hh)); c.quadraticCurveTo(...P(-hw, hh), ...P(-hw, hh - r)); c.lineTo(...P(-hw, -hh + r)); c.quadraticCurveTo(...P(-hw, -hh), ...P(-hw + r, -hh)); };
  // 판 하나: 두께 있는 몸체 + 앞뒤 그림(뒤에서 보면 화살표가 반대로 보이니 뒷면 그림은 따로 그려요)
  function signPanel(parent, w, h, bodyMat, outline, paint, { px = 400, emit = 0.25 } = {}) {
    const shape = new THREE.Shape(); outline(shape, 1);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2, curveSegments: 14 }); geo.translate(0, 0, -0.025);
    parent.add(new THREE.Mesh(geo, bodyMat));
    const W2 = Math.round(w * px), H2 = Math.round(h * px), texs = [];
    for (const sd of [1, -1]) {
      const tex = canvasTex(W2, H2, () => {}); texs.push(tex);
      const m = new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.02, roughness: 0.6, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: emit });
      const f = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); f.position.z = 0.037 * sd; f.rotation.y = sd > 0 ? 0 : Math.PI; parent.add(f);
    }
    let last;
    const draw = (extra) => { last = extra; texs.forEach((tex, i) => redraw(tex, (cx, cw, ch) => {
      const side = i === 0 ? 1 : -1; // 뒷면은 좌우가 뒤집힌 윤곽
      const clip = () => { cx.beginPath(); cx.save(); cx.translate(cw / 2, ch / 2); cx.scale(px, -px); outline(cx, side); cx.restore(); cx.closePath(); };
      paint(cx, cw, ch, side, clip, extra);
    })); };
    signRedraws.push(() => draw(last));
    draw(); return draw;
  }
  const fitFont = (cx, text, start, min, maxW, weight = 800) => { let fs = start; do { signFont(cx, fs, weight); } while (lsWidth(cx, text) > maxW && (fs -= 2) > min); return fs; };
  const signSpots = []; // 표지판 자리: 둘레 전나무가 표지판을 가리지 않게 비워 둬요
  function placeSign(x, z, rotY, P, { tall = false } = {}) {
    signSpots.push({ x, z, nx: Math.sin(rotY), nz: Math.cos(rotY) });
    const y = groundY(x, z), g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rotY; scene.add(g);
    const BW = 2.2, BH = tall ? 1.4 : 0.82, BR = 0.3, BY = tall ? 2.95 : 2.6, TOP = BY + BH / 2 + 0.32;
    // 기둥: 사탕지팡이 줄무늬, 꼭대기 빨간 공(위에 눈), 바닥 빨간 받침(위에 눈)
    const ct = candyTex.clone(); ct.needsUpdate = true; ct.repeat.set(1, TOP / 0.55);
    { // 기둥은 간판 아래·위 두 토막(간판을 뚫고 나오지 않게), 줄무늬는 이어져 보이게 같은 비율로
      const cm = new THREE.MeshStandardMaterial({ map: ct, roughness: 0.35 }), y1 = BY - BH / 2 + 0.05, y2 = BY + BH / 2 - 0.05;
      g.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, y1, 16), cm), 0, y1 / 2, 0));
      const t2 = ct.clone(); t2.needsUpdate = true; t2.repeat.set(1, (TOP - y2) / 0.55); g.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, TOP - y2, 16), new THREE.MeshStandardMaterial({ map: t2, roughness: 0.35 })), 0, (TOP + y2) / 2, 0));
      ct.repeat.set(1, y1 / 0.55);
    }
    g.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.19, 24, 18), ballMat), 0, TOP + 0.15, 0));
    { const c = at(new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2.4), snowCap), 0, TOP + 0.25, 0); c.scale.set(1, 0.55, 1); g.add(c); }
    g.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.4, 0.14, 24), signRed), 0, 0.07, 0));
    { const c = at(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.33, 0.05, 20), snowCap), 0, 0.16, 0); g.add(c); }
    circle(x, z, 0.38);
    // 빨간 간판 + 둘레 꼬마 전구
    const board = new THREE.Group(); board.position.y = BY; g.add(board);
    const boardOutline = (c) => roundRectPath(c, BW, BH, BR);
    const draw = signPanel(board, BW, BH, signRedD, boardOutline, (cx, w, h, side, clip, extra) => {
      clip(); const gr = cx.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#e2474c'); gr.addColorStop(1, '#c4313a'); cx.fillStyle = gr; cx.fill();
      cx.strokeStyle = 'rgba(255,255,255,.55)'; cx.lineWidth = 4; cx.beginPath(); cx.roundRect(62, 62, w - 124, h - 124, 70); cx.stroke();
      const top = tall ? 260 : h, my = top / 2 + (tall ? 18 : 0);
      cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillStyle = '#ffffff'; cx.shadowColor = 'rgba(110,10,20,.45)'; cx.shadowOffsetY = 4; cx.shadowBlur = 6;
      fitFont(cx, P.name, 104, 60, w - 220, 800); lsText(cx, P.name, w / 2, my + 4);
      cx.shadowColor = 'transparent';
      if (tall) { cx.fillStyle = 'rgba(255,255,255,.45)'; for (let px = 120; px < w - 110; px += 26) { cx.beginPath(); cx.arc(px, top + 18, 4, 0, 7); cx.fill(); } extra?.(cx, w, h, top + 18); }
    });
    { // 전구: 간판 테두리 안쪽을 따라 앞뒤로, 두 무리가 번갈아 켜져요
      const inset = 0.075, w = BW - 2 * inset, h = BH - 2 * inset, r = BR - inset * 0.7, per = 2 * (w + h) - (8 - 2 * Math.PI) * r, n = Math.round(per / 0.15);
      const pts = []; const seg = [[w - 2 * r, 0], [Math.PI * r / 2, 1], [h - 2 * r, 0], [Math.PI * r / 2, 1], [w - 2 * r, 0], [Math.PI * r / 2, 1], [h - 2 * r, 0], [Math.PI * r / 2, 1]];
      const at2 = (d) => { // 둘레 길이 d 위치 (아래 변 왼쪽 끝에서 시계 반대 방향)
        const cs = [[-w / 2 + r, -h / 2, 1, 0], [w / 2 - r, -h / 2 + r, -Math.PI / 2], [w / 2, -h / 2 + r, 0, 1], [w / 2 - r, h / 2 - r, 0], [w / 2 - r, h / 2, -1, 0], [-w / 2 + r, h / 2 - r, Math.PI / 2], [-w / 2, h / 2 - r, 0, -1], [-w / 2 + r, -h / 2 + r, Math.PI]];
        for (let i = 0; i < 8; i++) { const [L, arc] = seg[i]; if (d <= L || i === 7) { const c = cs[i]; if (!arc) return [c[0] + c[2] * d, c[1] + c[3] * d]; const a = c[2] + d / r; return [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]; } d -= L; }
      };
      for (let i = 0; i < n; i++) pts.push(at2(i * per / n));
      for (const k of [0, 1]) { const im = new THREE.InstancedMesh(G_BULB, bulbOn[k], pts.length + 2); let c = 0; const m4 = new THREE.Matrix4();
        pts.forEach(([px, py], i) => { if (i % 2 !== k) return; for (const sd of [1, -1]) { m4.makeTranslation(px, py, 0.05 * sd); im.setMatrixAt(c++, m4); } }); im.count = c; board.add(im); }
    }
    { const sc = at(new THREE.Mesh(new THREE.CapsuleGeometry(0.055, BW - 2 * BR, 4, 10), snowCap), 0, BH / 2 + 0.03, 0); sc.rotation.z = Math.PI / 2; sc.scale.set(1, 1, 1.3); board.add(sc); }
    // 화살표 팻말 하나: 대표 문구만, 장소 쪽을 가리켜요(바람에 살짝 흔들림, 위에 눈 한 줌)
    const lx = (P.x - x) * Math.cos(rotY) - (P.z - z) * Math.sin(rotY), dir = lx < -0.3 ? -1 : 1;
    const AW = 1.9, AH = 0.44, ay = BY - BH / 2 - 0.4;
    const piv = new THREE.Group(); piv.position.y = ay; g.add(piv); swings.push({ g: piv, ph: ay * 3 + x });
    for (const dy of [AH * 0.27, -AH * 0.27]) { const ring = at(new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.02, 8, 18), signRedD), 0, dy, 0); ring.rotation.x = Math.PI / 2; piv.add(ring); piv.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.035, 0.035), signRedD), dir * 0.12, dy, 0)); }
    const pn = new THREE.Group(); pn.position.x = dir * (AW / 2 + 0.15); piv.add(pn);
    { // 팻말 둘레로 번지는 따뜻한 빛(몸체 뒤 한가운데 판, 가장자리 밖으로만 보여요)
      const HP = 300, GW = AW + 0.6, GH = AH + 0.6;
      const glowTex = canvasTex(Math.round(GW * HP), Math.round(GH * HP), (cx, w, h) => {
        cx.save(); cx.translate(w / 2, h / 2); cx.scale(HP, -HP); cx.beginPath(); arrowPath(cx, AW, AH, dir); cx.closePath(); cx.restore();
        cx.shadowColor = 'rgba(255,196,110,1)'; cx.shadowBlur = 60; cx.fillStyle = 'rgba(255,214,150,1)'; for (let i = 0; i < 3; i++) cx.fill();
      });
      const hm = new THREE.MeshBasicMaterial({ map: glowTex, color: 0xffc87a, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      haloMats.push(hm); pn.add(new THREE.Mesh(new THREE.PlaneGeometry(GW, GH), hm));
    }
    signPanel(pn, AW, AH, signLit, (c, side) => arrowPath(c, AW, AH, dir * side), (cx, w, h, side, clip) => {
      // 속에서 켜진 등처럼: 가운데가 가장 밝은 크림빛, 가장자리는 따뜻한 금빛 테
      clip(); const gr = cx.createRadialGradient(w * 0.45, h / 2, 10, w * 0.45, h / 2, w * 0.6); gr.addColorStop(0, '#fffdf6'); gr.addColorStop(0.65, '#fff4dc'); gr.addColorStop(1, '#ffe2b0'); cx.fillStyle = gr; cx.fill();
      cx.save(); clip(); cx.clip(); cx.strokeStyle = 'rgba(214,152,70,.75)'; cx.lineWidth = 12; clip(); cx.stroke(); cx.strokeStyle = 'rgba(255,255,255,.8)'; cx.lineWidth = 3; cx.translate(w / 2, h / 2); cx.scale(0.955, 0.86); cx.translate(-w / 2, -h / 2); clip(); cx.stroke(); cx.restore();
      const dd = dir * side, head = h * 0.5, x0 = dd > 0 ? 44 : head + 30, x1 = dd > 0 ? w - head - 30 : w - 44; // 글 칸: 머리 쪽은 비워요
      const line = P.line || ''; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillStyle = '#3a2f5c';
      let fs = 48; const one = () => { signFont(cx, fs, 600); return lsWidth(cx, line); };
      while (one() > x1 - x0 && fs > 40) fs -= 2; // 한 줄로 들어가면 한 줄(작고 단정하게)
      if (one() <= x1 - x0) { lsText(cx, line, (x0 + x1) / 2, h / 2 + 2); return; }
      // 한 줄에 안 들어가면 쉼표나 가운데 띄어쓰기에서 두 줄로
      let cut = line.indexOf(', '); if (cut >= 0) cut += 1; else { const mid = line.length / 2; let best = -1; for (let i = 0; i < line.length; i++) if (line[i] === ' ' && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i; cut = best; }
      const rows = [line.slice(0, cut).trim(), line.slice(cut).trim()]; fs = 44;
      do { signFont(cx, fs, 600); } while (Math.max(...rows.map((r) => lsWidth(cx, r))) > x1 - x0 && (fs -= 2) > 30);
      const LH = fs * 1.36; // 줄간격: 글자 크기의 136%(두 줄이 붙지도, 벌어지지도 않게)
      rows.forEach((r, i) => lsText(cx, r, (x0 + x1) / 2, h / 2 + (i - 0.5) * LH + 2));
    }, { emit: 0.75 });
    { const sn = at(new THREE.Mesh(new THREE.CapsuleGeometry(0.035, AW - 0.75, 4, 10), snowCap), -dir * 0.18, AH / 2 + 0.022, 0); sn.rotation.z = Math.PI / 2; sn.scale.set(1, 1, 1.4); pn.add(sn); }
    return draw;
  }
  // 장소마다: 광장에서 다가갈 때 오른편(트리는 남쪽 광장 입구 오른편, 언덕은 계단 꼭대기 아치가 이름표)
  const signAt = (key, x, z, faceX, faceZ, opt) => placeSign(x, z, Math.atan2(faceX - x, faceZ - z), PLACES[key], opt);
  signAt('tree', 3.4, 9.6, 3.4, 20);
  signAt('dock', -2.7, 26.6, -2.7, 0);
  const signRight = (key, side = 3.2, back = 1.2) => { const s = PLACES[key], L = Math.hypot(s.x, s.z), fx = s.x / L, fz = s.z / L, rx = -fz, rz = fx; signAt(key, s.x + rx * side - fx * back, s.z + rz * side - fz * back, 0, 0); };
  signRight('shop', 3.6, 6.2); // 가게 바로 앞이 아니라, 광장에서 오는 길가 오른편
  signAt('cabin', CABIN.x0 - 1.9, CABIN.z1 - 0.6, 0, CABIN.z1 - 0.6);
  signAt('sled', -15.0, -21.9, 0, 0);
  signRight('rink');

  // ── 바다
  const seaU = { value: 0 };
  // 수평선: 바다가 멀어질수록 바로 그 방향 하늘의 지평선 빛깔로 물들어, 하늘과 바다의 경계가 부드러운 한 줄이 돼요.
  const seaMat = new THREE.MeshStandardMaterial({ color: 0x2c5f8a, roughness: 0.25, metalness: 0.15, transparent: true, opacity: 0.95, fog: false });
  seaMat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = seaU; sh.uniforms.uNight = skyU.uNight;
    sh.vertexShader = 'uniform float uTime;\nvarying vec3 vSeaW;\n' + sh.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n float fade = 1.0 - smoothstep(40.0, 160.0, length(position.xy - vec2(0.0, 380.0)));\n transformed.z += (sin(position.x*0.35+uTime*1.3)*0.07 + sin(position.y*0.45+uTime*0.9)*0.06) * (0.3 + 0.7 * fade);')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vSeaW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = 'uniform float uNight;\nvarying vec3 vSeaW;\n' + sh.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>
      vec3 dv = vSeaW - cameraPosition; float dist = length(dv.xz); vec3 dn = normalize(vec3(dv.x, 0.0, dv.z));
      vec3 duskH = vec3(0.98,0.70,0.55), nightH = vec3(0.17,0.19,0.40);
      float nn = clamp(uNight*0.9 + max(0.0,-dn.z)*uNight*0.3, 0.0, 1.0);
      vec3 horizon = mix(duskH, nightH, nn);
      float haze = smoothstep(35.0, 520.0, dist); haze = haze * haze * (3.0 - 2.0 * haze);
      gl_FragColor.rgb = mix(gl_FragColor.rgb, horizon * 0.96, haze);
      gl_FragColor.a = mix(gl_FragColor.a, 1.0, haze);`);
  };
  const seaGeo = new THREE.PlaneGeometry(1700, 800, 170, 80);
  const sea = new THREE.Mesh(seaGeo, seaMat); sea.rotation.x = -Math.PI / 2; sea.position.set(0, -0.45, SEA_Z + 400); sea.renderOrder = -1; scene.add(sea);
  const foam = new THREE.Mesh(new THREE.PlaneGeometry(420, 1.2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false }));
  foam.rotation.x = -Math.PI / 2; foam.position.set(0, -0.4, SEA_Z + 1.3); scene.add(foam);

  // ── 장소 테두리: 바닥에 은은하게 빛나는 원, 안에 들어가면 밝아짐
  W.rings = {};
  for (const [k, p] of Object.entries(PLACES)) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(p.r - 0.14, p.r, 72), new THREE.MeshBasicMaterial({ color: 0xffe3a3, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(p.x, standY(p.x, p.z) + 0.04, p.z); ring.renderOrder = 2;
    scene.add(ring); W.rings[k] = ring;
  }
  W.lightRing = (key) => { for (const [k, r] of Object.entries(W.rings)) r.material.opacity = lerp(r.material.opacity, k === key ? 0.9 : 0.35, 0.15); };

  // ── 1. 트리 광장
  const tree = new THREE.Group(); scene.add(tree);
  const leafA = mat(0x2f7d55, { roughness: 0.85, flatShading: true }), leafB = mat(0x27704b, { roughness: 0.85, flatShading: true });
  const starMat = new THREE.MeshStandardMaterial({ color: 0xffd257, emissive: 0xffb81c, emissiveIntensity: 1.1, metalness: 0.4, roughness: 0.3 });
  const starShape = (R, r) => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + Math.PI / 2, rr = i % 2 ? r : R; i ? s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } return s; };
  const bigStar = new THREE.Mesh(new THREE.ExtrudeGeometry(starShape(0.8, 0.36), { depth: 0.22, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 }), starMat);
  bigStar.geometry.center(); scene.add(bigStar);
  const starLight = new THREE.PointLight(0xffc56b, 6, 16, 1.6); scene.add(starLight);
  W.tiers = 1;
  const treeH = (t) => 9 + 3 * t, treeR = (t) => 3.3 + 0.22 * (t - 1);
  function buildTree(t) {
    tree.clear();
    const H = treeH(t), R = treeR(t), L = 5 + t;
    tree.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, 1.6, 10), mat(0x7a5236)), 0, 0.8, 0));
    for (let i = 0; i < L; i++) {
      const y0 = 1.0 + i * (H - 1.8) / L, k = 1 - i / L, h = (H - 1.8) / L * 1.9;
      const c = new THREE.Mesh(new THREE.ConeGeometry(R * k + 0.35, h, 11, 1), i % 2 ? leafB : leafA);
      c.position.y = y0 + h / 2; c.rotation.y = i * 0.7; tree.add(c);
      const cap = new THREE.Mesh(new THREE.ConeGeometry((R * k + 0.35) * 0.45, h * 0.34, 11, 1), snowCap); cap.position.y = y0 + h * 0.86; cap.rotation.y = i * 0.7; tree.add(cap);
    }
    bigStar.position.set(0, H + 0.55, 0); starLight.position.set(0, H + 0.6, 0);
    if (W.garlandReady) buildGarland(t);
  }
  buildTree(1);
  W.blockers.push(tree);
  const treeCol = { x: 0, z: 0, r: 2.6 }; W.colliders.circles.push(treeCol);

  // 오너먼트 자리: 첫 층(맨 위 10m)부터, 새 층은 아래에 붙으며 트리가 3m씩 자랍니다.
  const smallTreeSpots = [];
  {
    const roadAng = roads.map((r) => Math.atan2(r[2], r[3]));
    for (const ring of [12.6, 15.4]) for (let a = -Math.PI; a < Math.PI; a += 0.42) {
      if (roadAng.some((r) => Math.abs(Math.atan2(Math.sin(a - r), Math.cos(a - r))) < 0.3)) continue;
      smallTreeSpots.push({ x: Math.sin(a) * ring, z: Math.cos(a) * ring });
    }
  }
  // 겹겹이 쌓은 원뿔(과 눈 덮인 끝)의 실제 바깥면 반지름
  const coneR = (y, y0, h, base) => (y >= y0 && y <= y0 + h ? base * (1 - (y - y0) / h) : 0);
  const treeSurface = (y, tiers) => {
    const H = treeH(tiers), R = treeR(tiers), L = 5 + tiers, step = (H - 1.8) / L, h = step * 1.9;
    let r = 0;
    for (let i = 0; i < L; i++) {
      const y0 = 1.0 + i * step, base = R * (1 - i / L) + 0.35;
      r = Math.max(r, coneR(y, y0, h, base), coneR(y, y0 + h * 0.69, h * 0.34, base * 0.45));
    }
    return r;
  };
  const smallSurface = (y) => { let r = 0; for (let i = 0; i < 3; i++) r = Math.max(r, coneR(y, 0.35 + i * 1.15, 1.9, 1.7 - i * 0.45)); return r; };
  const ORN_K = 1.7, ORN_K_SMALL = 1.05, ORN_RAD = 0.18; // 크기 배율, 반지름(배율 1일 때)
  // 오너먼트가 잎에 파묻히지 않는 가장 가까운 거리: 위아래로 오너먼트 크기만큼 살펴 가장 튀어나온 잎에 닿게
  const clearR = (S, y, rad) => { let r = 0; for (let i = -4; i <= 4; i++) { const dy = rad * i / 4; r = Math.max(r, S(y + dy) + Math.sqrt(Math.max(0, rad * rad - dy * dy))); } return r + 0.02; };
  // 한 구역(100자리)을 넓이에 맞춰 고르게 펼친 뒤, 너무 가까운 것끼리 밀어내 서로 겹치지 않게 합니다.
  const bandCache = new Map(), dv = new THREE.Vector3();
  function band(key, S, lo, hi, apex, rad, D) {
    if (bandCache.has(key)) return bandCache.get(key);
    const a0 = (apex - hi) ** 2, a1 = (apex - lo) ** 2;
    const pts = [...Array(TREE_SLOTS)].map((_, i) => ({ y: apex - Math.sqrt(a0 + (a1 - a0) * ((i * 0.7548777 + 0.13) % 1)), a: ((i * 0.5698403 + 0.31) % 1) * Math.PI * 2 }));
    const P = pts.map(() => new THREE.Vector3()), mv = pts.map(() => new THREE.Vector3());
    const place = () => pts.forEach((p, i) => { const r = clearR(S, p.y, rad); P[i].set(Math.sin(p.a) * r, p.y, Math.cos(p.a) * r); });
    for (let it = 0; it < 80; it++) {
      place(); let moved = false; mv.forEach((m) => m.set(0, 0, 0));
      for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
        dv.subVectors(P[j], P[i]); const d = dv.length();
        if (d < D) { moved = true; if (d < 1e-5) dv.set(0.01, 0.01, 0); else dv.multiplyScalar((D - d) / d * 0.5); mv[j].add(dv); mv[i].sub(dv); }
      }
      if (!moved) break;
      pts.forEach((p, i) => { const q = P[i].add(mv[i]); p.a = Math.atan2(q.x, q.z); p.y = clamp(q.y, lo, hi); });
    }
    place();
    bandCache.set(key, P); return P;
  }
  const smallCenter = (treeIdx) => smallTreeSpots[(treeIdx - 1) % smallTreeSpots.length];
  W.treeCenter = (treeIdx) => (treeIdx === 0 ? { x: 0, z: 0 } : smallCenter(treeIdx));
  W.slotPos = (treeIdx, slot, tiers = W.tiers) => {
    if (treeIdx === 0) {
      const H = treeH(tiers), k = Math.floor(slot / TREE_SLOTS);
      const lo = k === 0 ? 3 * (tiers - 1) + 1.8 : 3 * (tiers - 1 - k) + 1.65, hi = k === 0 ? H - 1.3 : lo + 2.55;
      return band(`m${tiers}:${k}`, (y) => treeSurface(y, tiers), lo, hi, H + 0.5, ORN_RAD * ORN_K, 0.4 * ORN_K + 0.06)[slot % TREE_SLOTS].clone();
    }
    const s = smallCenter(treeIdx), p = band('s', smallSurface, 0.75, 3.9, 4.6, ORN_RAD * ORN_K_SMALL, 0.4 * ORN_K_SMALL + 0.04)[slot % TREE_SLOTS];
    return new THREE.Vector3(s.x + p.x, p.y, s.z + p.z);
  };
  const smallTrees = new THREE.Group(); scene.add(smallTrees);
  function buildSmallTrees(n) {
    smallTrees.clear();
    for (let t = 1; t <= n; t++) {
      const s = smallTreeSpots[(t - 1) % smallTreeSpots.length], g = new THREE.Group(); g.position.set(s.x, 0, s.z);
      g.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 0.6, 8), mat(0x7a5236)), 0, 0.3, 0));
      for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(1.7 - i * 0.45, 1.9, 10), i % 2 ? leafB : leafA); c.position.y = 1.3 + i * 1.15; g.add(c); }
      smallTrees.add(g);
    }
    W.colliders.circles = W.colliders.circles.filter((c) => !c.small);
    for (let t = 1; t <= n; t++) { const s = smallTreeSpots[(t - 1) % smallTreeSpots.length]; W.colliders.circles.push({ x: s.x, z: s.z, r: 1.2, small: true }); }
  }
  // 오너먼트 모양 5가지: 별, 방울, 종, 하트, 눈꽃
  const heartShape = () => { const s = new THREE.Shape(); s.moveTo(0, -0.17); s.bezierCurveTo(0.08, -0.1, 0.2, -0.02, 0.19, 0.07); s.bezierCurveTo(0.18, 0.17, 0.05, 0.19, 0, 0.09); s.bezierCurveTo(-0.05, 0.19, -0.18, 0.17, -0.19, 0.07); s.bezierCurveTo(-0.2, -0.02, -0.08, -0.1, 0, -0.17); return s; };
  const flake = () => {
    const parts = [];
    for (let i = 0; i < 3; i++) { const b = new THREE.BoxGeometry(0.4, 0.045, 0.045); b.rotateZ(Math.PI / 2 + i * Math.PI / 3); parts.push(b); }
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const b = new THREE.BoxGeometry(0.1, 0.03, 0.035); b.translate(0.05, 0, 0); b.rotateZ(s * 0.8); b.translate(0.12, 0, 0); b.rotateZ(Math.PI / 2 + i * Math.PI / 3); parts.push(b); }
    const c = new THREE.CylinderGeometry(0.055, 0.055, 0.06, 6); c.rotateX(Math.PI / 2); parts.push(c);
    return mergeGeometries(parts.map((g) => g.toNonIndexed()));
  };
  const ornGeo = [
    new THREE.ExtrudeGeometry(starShape(0.2, 0.09), { depth: 0.05, bevelEnabled: true, bevelSize: 0.018, bevelThickness: 0.02, bevelSegments: 2 }).center(),
    new THREE.SphereGeometry(0.16, 22, 16),
    new THREE.LatheGeometry([[0, -0.15], [0.16, -0.15], [0.15, -0.11], [0.11, -0.02], [0.09, 0.09], [0.05, 0.14], [0, 0.15]].map(([x, y]) => new THREE.Vector2(x, y)), 18),
    new THREE.ExtrudeGeometry(heartShape(), { depth: 0.05, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.025, bevelSegments: 3, curveSegments: 10 }).center(),
    flake(),
  ];
  const ORN_TOP = [0.2, 0.162, 0.15, 0.11, 0.2]; // 고리를 다는 꼭대기 높이
  // 꼭대기의 금빛 마개와 고리, 가지에 거는 짧은 철사
  const capGeo = (() => {
    const c = new THREE.CylinderGeometry(0.036, 0.04, 0.045, 12); c.translate(0, 0.02, 0);
    const loop = new THREE.TorusGeometry(0.024, 0.007, 6, 14); loop.translate(0, 0.068, 0);
    const wire = new THREE.CylinderGeometry(0.006, 0.006, 0.16, 5); wire.translate(0, 0.08, 0); wire.rotateX(-0.75); wire.translate(0, 0.085, 0);
    return mergeGeometries([c, loop, wire].map((g) => g.toNonIndexed()));
  })();
  // 인스턴스 색을 살짝 빛나게(동전 테두리)
  const glowByColor = (m, k) => { m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('vec3 totalEmissiveRadiance = emissive;', `vec3 totalEmissiveRadiance = emissive;\n#ifdef USE_INSTANCING_COLOR\n totalEmissiveRadiance += vColor * ${k};\n#endif`); }; return m; };
  const capMat = new THREE.MeshStandardMaterial({ color: 0xe0b85c, metalness: 0.75, roughness: 0.3, emissive: 0x4a3410 });
  // 오너먼트 몸통: 고른 색 + 고른 불빛이 가장자리에서 은은하게 비춤
  const ornMat = new THREE.MeshStandardMaterial({ roughness: 0.22, metalness: 0.12 });
  ornMat.onBeforeCompile = (sh) => {
    sh.vertexShader = 'attribute vec3 aLight;\nvarying vec3 vLight;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vLight = aLight;');
    sh.fragmentShader = 'varying vec3 vLight;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float rimL = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.0);
      #ifdef USE_INSTANCING_COLOR
      totalEmissiveRadiance += vColor * 0.3;
      #endif
      totalEmissiveRadiance += vLight * (0.06 + rimL * 0.7);`);
  };
  // 오너먼트마다 둘러싼 불빛, 트리를 감은 줄전구(반짝반짝)
  const ornGlowMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uPx: { value: 800 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute vec3 aCol; attribute float ph; attribute float sz; uniform float uTime; uniform float uPx; varying vec3 vC; varying float vA; varying float vCore; void main(){ vCore = sz < 0.5 ? 0.5 : 0.0; vec4 mv = modelViewMatrix * vec4(position,1.0); if (vCore == 0.0) mv.xyz += normalize(-mv.xyz) * sz * 0.22; vA = 0.72 + 0.28 * sin(uTime * (1.4 + fract(ph * 3.1) * 2.0) + ph); vC = aCol; gl_PointSize = clamp(sz * uPx * projectionMatrix[1][1] * 0.5 / -mv.z, 1.5, 260.0); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying vec3 vC; varying float vA; varying float vCore; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard; float core = smoothstep(0.22, 0.0, d); float g = vCore > 0.0 ? exp(-d * d * 5.0) * (1.0 - d) : smoothstep(0.26, 0.42, d) * pow(1.0 - d, 1.5) * 0.9; gl_FragColor = vec4((vC * g * 0.95 + vec3(1.0, 0.97, 0.9) * core * vCore) * vA, 1.0); }',
  });
  W.ornGlowMat = ornGlowMat; // 오너먼트 불빛(sz가 큰 것)은 앞으로 당겨 그려서 잎에 가리지 않게, 가운데는 비워 고리 모양으로
  const glowAttrs = (geo, pos, colr, ph, sz) => { geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('aCol', new THREE.Float32BufferAttribute(colr, 3)); geo.setAttribute('ph', new THREE.Float32BufferAttribute(ph, 1)); geo.setAttribute('sz', new THREE.Float32BufferAttribute(sz, 1)); return geo; };
  const garland = new THREE.Points(new THREE.BufferGeometry(), ornGlowMat); garland.frustumCulled = false; scene.add(garland);
  function buildGarland(t) {
    const H = treeH(t), top = H - 0.4, bot = 1.3, N = 170 + t * 50, turns = 5 + t * 1.2, pos = [], c = [], ph = [], sz = [];
    const warm = [[1, 0.74, 0.36], [1, 0.9, 0.66], [1, 0.82, 0.5]];
    for (let i = 0; i < N; i++) {
      const u = (i + 0.5) / N, f = Math.sqrt(u), y = top - (top - bot) * f, a = f * turns * Math.PI * 2 + 0.4, r = treeSurface(y, t) + 0.03;
      pos.push(Math.sin(a) * r, y, Math.cos(a) * r); c.push(...warm[i % 3]); ph.push(i * 2.39); sz.push(0.34);
    }
    garland.geometry.dispose(); garland.geometry = glowAttrs(new THREE.BufferGeometry(), pos, c, ph, sz); garland.visible = true;
  }
  buildGarland(1); W.garlandReady = true;
  const mkInst = (si, n) => {
    const g = ornGeo[si].clone(); g.setAttribute('aLight', new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3));
    const m = new THREE.InstancedMesh(g, ornMat, n); m.count = 0; scene.add(m); return m;
  };
  const orn = ornGeo.map((_, si) => mkInst(si, 16));
  let caps = new THREE.InstancedMesh(capGeo, capMat, 64); caps.count = 0; scene.add(caps);
  const glow = new THREE.Points(new THREE.BufferGeometry(), ornGlowMat); glow.frustumCulled = false; scene.add(glow);
  W.ornItems = ornGeo.map(() => []);
  const dummy = new THREE.Object3D(), col = new THREE.Color(), m4 = new THREE.Matrix4(), capOff = new THREE.Matrix4();
  W.setWishes = (world, extra) => {
    const tiers = world.tiers || 1;
    if (tiers !== W.tiers && !extra?.animating) { W.tiers = tiers; buildTree(tiers); treeCol.r = treeR(tiers) * 0.78; }
    buildSmallTrees(world.smallTrees || 0);
    const list = world.wishes || [];
    const byShape = ornGeo.map(() => []);
    for (const w of list) (byShape[w.shape] || byShape[0]).push(w);
    if (caps.instanceMatrix.count < list.length) { scene.remove(caps); caps.dispose(); caps = new THREE.InstancedMesh(capGeo, capMat, Math.ceil(list.length * 1.5) + 20); scene.add(caps); }
    caps.count = list.length;
    const gp = [], gc = [], gph = [], gsz = [];
    let n = 0;
    byShape.forEach((arr, si) => {
      let m = orn[si];
      if (m.instanceMatrix.count < arr.length) { scene.remove(m); m.geometry.dispose(); m.dispose(); m = orn[si] = mkInst(si, Math.ceil(arr.length * 1.5) + 20); }
      m.count = arr.length;
      const la = m.geometry.attributes.aLight;
      arr.forEach((w, i) => {
        const p = W.slotPos(w.tree, w.slot, W.tiers), c = w.tree === 0 ? { x: 0, z: 0 } : smallCenter(w.tree);
        const sc = w.tree === 0 ? ORN_K : ORN_K_SMALL, out = Math.atan2(p.x - c.x, p.z - c.z);
        dummy.position.copy(p); dummy.rotation.set(0, out + ((w.id * 0.618) % 1 - 0.5) * 0.5, 0); dummy.scale.setScalar(sc); dummy.updateMatrix();
        m.setMatrixAt(i, dummy.matrix); m.setColorAt(i, col.set(COLORS[w.color]?.hex || '#ffffff'));
        col.set(LIGHTS[w.light]?.hex || LIGHTS[0].hex); la.setXYZ(i, col.r, col.g, col.b);
        capOff.makeTranslation(0, ORN_TOP[si], 0); m4.multiplyMatrices(dummy.matrix, capOff); caps.setMatrixAt(n++, m4);
        gp.push(p.x - Math.sin(out) * 0.02, p.y + 0.05, p.z - Math.cos(out) * 0.02); gc.push(col.r * 1.4, col.g * 1.4, col.b * 1.4); gph.push(w.id * 1.7); gsz.push(sc * 0.9); // 오너먼트 한가운데서 퍼지는 불빛(몸통에 가려 테두리로 빛남)
      });
      m.instanceMatrix.needsUpdate = true; la.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.computeBoundingSphere();
      W.ornItems[si] = arr;
    });
    caps.instanceMatrix.needsUpdate = true; caps.computeBoundingSphere();
    glow.geometry.dispose(); glow.geometry = glowAttrs(new THREE.BufferGeometry(), gp, gc, gph, gsz);
  };
  W.ornMeshes = () => orn;
  // 날아가는 장면에 쓰는 오너먼트 하나(고른 모양, 색, 불빛)
  const ornHaloTex = canvasTex(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(0.35, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
  W.makeOrnament = (shape, hex, lightHex) => {
    const g = new THREE.Group(), lc = new THREE.Color(lightHex);
    g.add(new THREE.Mesh(ornGeo[shape] || ornGeo[0], new THREE.MeshStandardMaterial({ color: hex, roughness: 0.22, metalness: 0.12, emissive: new THREE.Color(hex).multiplyScalar(0.3).add(lc.clone().multiplyScalar(0.3)) })));
    g.add(at(new THREE.Mesh(capGeo, capMat), 0, ORN_TOP[shape] || 0.16, 0));
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: ornHaloTex, color: lc, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); halo.scale.set(0.75, 0.75, 1); g.add(halo);
    g.scale.setScalar(ORN_K); return g;
  };
  // 트리가 2초 동안 쑥 자라는 장면
  W.growTree = async (from, to, tweenFn) => {
    garland.visible = glow.visible = false;
    await tweenFn(2000, (k) => { const t = from + (to - from) * k; tree.scale.set(treeR(t) / treeR(from), treeH(t) / treeH(from), treeR(t) / treeR(from)); bigStar.position.y = treeH(t) + 0.55; });
    tree.scale.set(1, 1, 1); W.tiers = to; buildTree(to); treeCol.r = treeR(to) * 0.78; glow.visible = true;
  };

  // 광장: 큰길이 나가는 방향 사이사이(빈 잔디 쪽)에만 가로등과 벤치를 둬서 길목을 막지 않아요.
  // 길과 길 사이 틈마다 가운데에 벤치(광장 쪽을 바라봄), 그 뒤에 가로등 하나 → "가로등 아래 벤치"
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xffe7b0, emissive: 0xffc46b, emissiveIntensity: 1.6 });
  const iron = mat(0x2c3046, { roughness: 0.5, metalness: 0.4 });
  const wood = mat(0x9a6b45), woodDark = mat(0x6e4a2f);
  const plazaGaps = (() => {
    const angs = roads.map((r) => Math.atan2(r[2], r[3])).sort((p, q) => p - q), out = [];
    angs.forEach((a0, i) => { const a1 = i + 1 < angs.length ? angs[i + 1] : angs[0] + Math.PI * 2, w = a1 - a0; if (w > 0.62) out.push({ a: a0 + w / 2, w }); });
    return out;
  })();
  W.plazaGaps = plazaGaps;
  plazaGaps.forEach(({ a, w }, i) => {
    // 가로등(벤치 뒤 1.6m)
    { const x = Math.sin(a) * 9.4, z = Math.cos(a) * 9.4, g = new THREE.Group(); g.position.set(x, 0, z);
      g.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 3, 8), iron), 0, 1.5, 0));
      g.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), lampMat), 0, 3.1, 0));
      g.add(at(new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.2, 10), iron), 0, 3.38, 0));
      scene.add(g); circle(x, z, 0.3); }
    // 벤치: 틈이 넉넉한 곳에만(길 가장자리와 겹치지 않게)
    if (w < 0.75) return;
    const x = Math.sin(a) * 7.8, z = Math.cos(a) * 7.8;
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = a + Math.PI;
    g.add(box(1.6, 0.08, 0.45, wood, 0, 0.45, 0), box(1.6, 0.4, 0.07, wood, 0, 0.75, -0.2));
    for (const s2 of [-0.7, 0.7]) g.add(box(0.07, 0.45, 0.4, iron, s2, 0.22, 0));
    g.add(box(1.5, 0.08, 0.4, snowCap, 0, 0.53, 0));
    scene.add(g); obb(x, z, 0.85, 0.3, -a);
  });
  // 길가 가로등: 길 가장자리와 치워 둔 눈 둔덕 바깥(중심선에서 2.7m)에 9m마다 좌우 번갈아
  { const geoP = new THREE.CylinderGeometry(0.05, 0.07, 2.2, 8), geoL = new THREE.SphereGeometry(0.16, 12, 8), geoC = new THREE.ConeGeometry(0.2, 0.15, 10);
    const lampSpots = [];
    roads.forEach(([ax, az, bx, bz], ri) => {
      const L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L;
      for (let d = 13, k = 0; d < L - 5; d += 9, k++) {
        const sd = (k + ri) % 2 ? 1 : -1, x = ax + ux * d - uz * 2.7 * sd, z = az + uz * d + ux * 2.7 * sd;
        if (Math.hypot(x - PLACES.hill.x, z - PLACES.hill.z) < 13) continue; // 언덕 계단엔 따로 등이 있어요
        if (z > SHORE_Z) continue;
        if (roads.some((rd, j) => j !== ri && segDist(x, z, rd) < 3)) continue; // 다른 길 위에는 두지 않음
        if (Object.values(PLACES).some((P) => Math.hypot(x - P.x, z - P.z) < 3.2)) continue; // 장소 앞마당도 비움
        if (lampSpots.some(([px, pz]) => Math.hypot(x - px, z - pz) < 4)) continue;
        lampSpots.push([x, z]);
        const y = groundY(x, z), g = new THREE.Group(); g.position.set(x, y, z);
        g.add(at(new THREE.Mesh(geoP, iron), 0, 1.1, 0), at(new THREE.Mesh(geoL, lampMat), 0, 2.32, 0), at(new THREE.Mesh(geoC, iron), 0, 2.52, 0));
        scene.add(g); circle(x, z, 0.22);
      }
    }); }
  const giftCols = [0xe5484d, 0x2f6fe0, 0xe9b400, 0x2f9e5c, 0x8e4ec6];
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9 + 0.3, r = 2.6 + (i % 2) * 0.4, s = 0.35 + (i % 3) * 0.12;
    const g = box(s, s, s, mat(giftCols[i % 5], { roughness: 0.6 }), Math.sin(a) * r, s / 2, Math.cos(a) * r); g.rotation.y = a;
    g.add(box(s * 1.02, s * 1.02, s * 0.18, mat(0xfff2c4), 0, 0, 0)); scene.add(g);
  }

  // ── 2. 소원 분수
  const lakeSpot = PLACES.lake;
  buildFountain(scene, W, { snowCap, canvasTex, glowByColor, circle, glowAttrs, ornGlowMat }); // 3단 소원 분수
  buildRink(scene, W, { snowCap, canvasTex, circle, obb, glowAttrs, ornGlowMat }); // 광장 서쪽, 썰매장 가까이 꽁꽁 얼음호수
  const footMat = new THREE.MeshBasicMaterial({ color: 0xb9c4d6, transparent: true, opacity: 0.7, depthWrite: false });
  // 분수 쪽(fw)·왼쪽(lw) 기준으로 배치(분수가 서쪽이던 때의 배치를 그대로 돌린 것)
  const fw = FDIR, lw = { x: fw.z, z: -fw.x }, dYaw = Math.atan2(fw.x, fw.z) + Math.PI / 2;
  const lakeAt = (back, left) => [lakeSpot.x - fw.x * back + lw.x * left, lakeSpot.z - fw.z * back + lw.z * left];
  for (const s of [-0.18, 0.18]) { const f = new THREE.Mesh(new THREE.CircleGeometry(0.12, 16), footMat); f.scale.set(0.8, 1.4, 1); f.rotation.x = -Math.PI / 2; const [fx, fz] = lakeAt(0.1, s); f.position.set(fx, 0.03, fz); f.rotation.z = Math.PI / 2 + dYaw; scene.add(f); }
  // 표지판: 소원 분수 이름 + 모두가 던진 동전 수(다가가는 쪽에서 오른편)
  const [csx, csz] = lakeAt(1.4, -2.9);
  const coinSign = placeSign(csx, csz, Math.atan2(1, 0.25) + dYaw, PLACES.lake, { tall: true });
  W.setCoinSign = ({ total, holes }) => coinSign((x, w, h, y0) => {
    x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = '#ffe3b0'; signFont(x, 44, 700); lsText(x, '모두가 담은 작은 소망 동전', w / 2, y0 + 56);
    x.fillStyle = '#ffffff'; signFont(x, 104, 800); lsText(x, total.toLocaleString('ko-KR') + '개', w / 2, y0 + 146);
    x.fillStyle = '#ffe9ea'; signFont(x, 40, 600); lsText(x, `아래 ${holes[0]} · 가운데 ${holes[1]} · 꼭대기 ${holes[2]}`, w / 2, y0 + 200);
  });
  W.setCoinSign({ total: 0, holes: [0, 0, 0] });
  document.fonts?.load(`800 64px ${SIGN_FONT}`).then(() => signRedraws.forEach((f) => f())).catch(() => {}); // Pretendard가 늦게 도착하면 표지판 글씨를 다시 그려요

  // ── 3. 바닷가 부두
  const dock = new THREE.Group(); scene.add(dock);
  const planks = mat(0xa77a52, { roughness: 0.9 });
  for (let z = DOCK.z0; z < DOCK.z1; z += 0.5) { const p = box(DOCK.w * 2, 0.1, 0.46, z % 1 ? planks : mat(0x9c704a), 0, DOCK.y - 0.05, z + 0.25); dock.add(p); }
  for (let z = DOCK.z0 + 1; z <= DOCK.z1; z += 2.2) for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2, 8), woodDark); post.position.set(s * (DOCK.w + 0.05), -0.6, z); dock.add(post);
  }
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.9, 10), woodDark); p.position.set(s * 0.95, 0.6, DOCK.z1 - 0.3); dock.add(p); const c = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), snowCap); c.position.set(s * 0.95, 1.05, DOCK.z1 - 0.3); dock.add(c); circle(s * 0.95, DOCK.z1 - 0.3, 0.2); }
  // 작은 등대: 불빛이 8초에 한 바퀴
  const lh = new THREE.Group(); lh.position.set(2.6, -0.4, 31.4); scene.add(lh);
  lh.add(at(new THREE.Mesh(new THREE.CylinderGeometry(1, 1.2, 0.8, 12), mat(0x7d8597)), 0, 0.3, 0));
  for (let i = 0; i < 4; i++) lh.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.5 - i * 0.04 - 0.04, 0.5 - i * 0.04, 0.8, 16), mat(i % 2 ? 0xd94b4f : 0xffffff)), 0, 1.1 + i * 0.8, 0));
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.5, 12), new THREE.MeshStandardMaterial({ color: 0xfff1b8, emissive: 0xffd36b, emissiveIntensity: 2 })); lamp.position.y = 4.25; lh.add(lamp);
  lh.add(at(new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.5, 12), mat(0xd94b4f)), 0, 4.75, 0));
  const beam = new THREE.Mesh(new THREE.ConeGeometry(1.4, 16, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff1c2, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  beam.geometry.translate(0, -8, 0); beam.rotation.z = Math.PI / 2; const beamPivot = new THREE.Group(); beamPivot.position.y = 4.25; beamPivot.add(beam); lh.add(beamPivot);
  W.blockers.push(lh);
  W.beamPivot = beamPivot;
  // 바다에 떠 있는 병: 투명한 유리병 안에 둘둘 만 편지와 반짝이는 줄전구가 들어 있어요.
  const bottleGeo = new THREE.LatheGeometry([[0, 0.004], [0.08, 0], [0.098, 0.014], [0.104, 0.05], [0.104, 0.2], [0.096, 0.236], [0.072, 0.266], [0.047, 0.29], [0.039, 0.31], [0.039, 0.378], [0.046, 0.384], [0.046, 0.4], [0.037, 0.4]].map(([x, y]) => new THREE.Vector2(x, y)), 20);
  // 유리: 거의 투명하지만 가장자리는 하늘빛으로 반짝이게(테두리 빛)
  const glass = new THREE.MeshStandardMaterial({ color: 0xf2fbff, roughness: 0.04, metalness: 0.0, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide, emissive: 0xffe0b0, emissiveIntensity: 0.12 });
  glass.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n float rimF = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.2);\n totalEmissiveRadiance += vec3(0.8, 0.93, 1.0) * rimF * 0.9;\n diffuseColor.a = mix(diffuseColor.a, 0.75, rimF);'); };
  W.bottleGeo = bottleGeo; W.glass = glass;
  const bottles = new THREE.Group(); scene.add(bottles);
  const corkGeo = new THREE.CylinderGeometry(0.041, 0.035, 0.075, 10); corkGeo.translate(0, 0.41, 0);
  const corkMat = new THREE.MeshStandardMaterial({ color: 0xb3855a, roughness: 0.95 });
  // 목에 감은 리본: 주인 색(운영자 병은 모래색)
  const tagGeo = new THREE.TorusGeometry(0.042, 0.009, 6, 18); tagGeo.rotateX(Math.PI / 2); tagGeo.translate(0, 0.33, 0);
  const tagMats = new Map();
  const tagMat = (hex) => { if (!tagMats.has(hex)) tagMats.set(hex, new THREE.MeshStandardMaterial({ color: hex, roughness: 0.5, emissive: hex, emissiveIntensity: 0.35 })); return tagMats.get(hex); };
  // 둘둘 만 편지(전구 빛을 받아 따뜻하게)와 가운데 묶은 끈
  const letterGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.2, 12); letterGeo.rotateZ(0.42); letterGeo.translate(0, 0.14, 0);
  const letterMat = new THREE.MeshStandardMaterial({ color: 0xfff3d6, roughness: 0.8, emissive: 0xffd9a0, emissiveIntensity: 0.45 });
  const bandGeo = new THREE.CylinderGeometry(0.033, 0.033, 0.022, 12); bandGeo.rotateZ(0.42); bandGeo.translate(0, 0.14, 0);
  // 줄전구: 구리선이 병 안을 구불구불 채우고, 바닥에 수북이 쌓여 있어요. 모양은 4가지.
  const wireMat = new THREE.MeshStandardMaterial({ color: 0xd9a65c, metalness: 0.5, roughness: 0.35, emissive: 0xb07a30, emissiveIntensity: 0.7 });
  const ledMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute float ph; uniform float uTime; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vA = 0.55 + 0.45 * sin(uTime * (2.0 + fract(ph * 7.0) * 2.5) + ph); gl_PointSize = clamp((34.0 + 22.0 * vA) / -mv.z, 2.5, 26.0); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); float core = smoothstep(0.18, 0.0, d); float glow = smoothstep(0.5, 0.0, d) * 0.55; vec3 c = mix(vec3(1.0, 0.72, 0.3), vec3(1.0, 0.97, 0.82), core); gl_FragColor = vec4(c * (core + glow) * (0.5 + vA), 1.0); }',
  });
  W.ledMat = ledMat;
  const lightSets = [0, 1, 2, 3].map((v) => {
    const r = rand(9001 + v * 77), pts = [];
    for (let i = 0; i < 16; i++) { const y = i < 5 ? 0.012 + r() * 0.03 : 0.02 + Math.pow(r(), 1.3) * 0.27, rr = (y > 0.25 ? 0.03 : 0.085) * Math.sqrt(r()), a = r() * 6.28; pts.push(new THREE.Vector3(Math.cos(a) * rr, y, Math.sin(a) * rr)); }
    const curve = new THREE.CatmullRomCurve3(pts);
    const wire = new THREE.TubeGeometry(curve, 110, 0.0016, 3, false);
    const led = [], ph = [];
    for (let i = 0; i < 70; i++) { const q = curve.getPointAt(i / 70); led.push(q.x, q.y, q.z); ph.push(r() * 6.28); }
    for (let i = 0; i < 34; i++) { const a = r() * 6.28, rr = 0.088 * Math.sqrt(r()); led.push(Math.cos(a) * rr, 0.012 + r() * 0.03, Math.sin(a) * rr); ph.push(r() * 6.28); } // 바닥에 수북이
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(led, 3)); g.setAttribute('ph', new THREE.Float32BufferAttribute(ph, 1));
    return { wire, led: g };
  });
  // 병 둘레의 따뜻한 빛무리(멀리서도 보이게)
  const bottleGlowTex = canvasTex(128, 128, (x) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,226,160,.85)'); g.addColorStop(0.3, 'rgba(255,190,100,.38)'); g.addColorStop(1, 'rgba(255,170,80,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });
  const bottleGlowMat = new THREE.SpriteMaterial({ map: bottleGlowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false });
  const poolMat = new THREE.MeshBasicMaterial({ map: bottleGlowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.9, toneMapped: false, fog: false });
  const poolGeo = new THREE.PlaneGeometry(2.8, 2.8); poolGeo.rotateX(-Math.PI / 2);
  W.makeBottle = (hex = '#d8c7a0', variant = 0) => {
    const g = new THREE.Group(), set = lightSets[Math.abs(variant) % 4];
    const body = new THREE.Mesh(bottleGeo, glass); body.renderOrder = 3;
    const led = new THREE.Points(set.led, ledMat); led.renderOrder = 2; led.frustumCulled = false;
    const halo = new THREE.Sprite(bottleGlowMat); halo.position.y = 0.12; halo.scale.set(1.0, 1.0, 1); halo.renderOrder = 4;
    g.add(new THREE.Mesh(set.wire, wireMat), led, new THREE.Mesh(letterGeo, letterMat), new THREE.Mesh(bandGeo, tagMat(hex)), body, new THREE.Mesh(corkGeo, corkMat), new THREE.Mesh(tagGeo, tagMat(hex)), halo);
    g.scale.setScalar(2.3);
    return g;
  };
  const pools = new THREE.Group(); scene.add(pools); // 물에 비친 불빛
  const myTagTex = canvasTex(256, 96, (x) => {
    x.fillStyle = 'rgba(255,250,240,.95)'; x.beginPath(); x.roundRect(8, 8, 240, 64, 32); x.fill();
    x.beginPath(); x.moveTo(116, 72); x.lineTo(128, 90); x.lineTo(140, 72); x.fill();
    x.fillStyle = '#2d2f4a'; x.font = '800 38px Pretendard, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('🍾 내 병', 128, 42);
  });
  const myTag = new THREE.Sprite(new THREE.SpriteMaterial({ map: myTagTex, depthTest: false, transparent: true, fog: false })); myTag.scale.set(1.9, 0.71, 1); myTag.renderOrder = 5; myTag.visible = false; scene.add(myTag);
  const myRing = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.7, 32), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide }));
  myRing.rotation.x = -Math.PI / 2; myRing.visible = false; scene.add(myRing);
  // 부두 앞바다에 흩어 놓음(부두와 등대는 피해서)
  W.bottleHome = (id) => {
    const r = rand(id * 7919 + 13);
    for (let i = 0; i < 12; i++) {
      const z = DOCK.z1 - 1.5 + Math.pow(r(), 0.8) * 13, x = (r() - 0.5) * 2 * (4 + (z - DOCK.z1 + 1.5) * 0.75); // 부두 끝 앞바다에 부채꼴로
      if (Math.abs(x - DOCK.x) < 2.6 && z < DOCK.z1 + 1.8) continue;
      if (Math.hypot(x - 2.6, z - 31.4) < 2.6) continue;
      return { x, z, ph: r() * 6.28, sp: 0.6 + r() * 0.6, yaw: r() * 6.28 };
    }
    return { x: -4 - r() * 4, z: DOCK.z1 + 3, ph: 0, sp: 0.8, yaw: 0 };
  };
  W.myBottleId = null;
  W.setBottles = (list, myUid) => {
    bottles.clear(); pools.clear();
    W.myBottleId = null;
    for (const b of list) {
      const h = W.bottleHome(b.id), m = W.makeBottle(b.color >= 0 ? COLORS[b.color].hex : '#d8c7a0', b.id);
      m.rotation.order = 'YXZ';
      const pool = new THREE.Mesh(poolGeo, poolMat); pools.add(pool);
      m.userData = { ...h, id: b.id, mine: !!myUid && b.uid === myUid, pool };
      m.position.set(h.x, -0.36, h.z); bottles.add(m);
      if (m.userData.mine) W.myBottleId = b.id;
    }
  };
  W.bottleMesh = (id) => bottles.children.find((m) => m.userData.id === id) || null;
  W.bottleList = () => bottles.children;

  // ── 4. 포춘쿠키 가게: 오븐과 선반이 있는 아늑한 빵집, 쿠키 굽는 산타 점원(bakery.js)
  const sx = BAKERY.x, sz = BAKERY.z;
  W.cookieGeo = cookieGeo; W.cookieMat = cookieMat;
  buildBakery(scene, W, { obb, circle, dotTex });

  // ── 5. 온기 오두막: 문이 달린 통나무집. 들어가면 지붕이 사라지고 앞벽이 낮아져 방 안이 다 보여요.
  // 오두막은 예전 자리 좌표로 짓고, 통째로 새 자리(CABIN)로 옮겨요.
  const CAB0 = { x0: 15, z0: 9.5 }, OFX = CABIN.x0 - CAB0.x0, OFZ = CABIN.z0 - CAB0.z0;
  const cobb = (x, z, ...r) => obb(x + OFX, z + OFZ, ...r), ccircle = (x, z, r) => circle(x + OFX, z + OFZ, r);
  const cab = new THREE.Group(); cab.position.set(OFX, 0, OFZ); scene.add(cab);
  const stone = mat(0x9aa1ad, { roughness: 0.95, flatShading: true });
  const x0 = CAB0.x0, x1 = CAB0.x0 + (CABIN.x1 - CABIN.x0), z0 = CAB0.z0, z1 = CAB0.z0 + (CABIN.z1 - CABIN.z0), floor = CABIN.floor, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, WH = 3.5, T = 0.3;
  const DW = 1.3, DH = 2.3, dz0 = cz - DW / 2, dz1 = cz + DW / 2;
  // 방이 넓어져서 가구 자리는 예전 방(15~24, 9.5~16.5) 기준 좌표를 새 방 크기 비율로 펼쳐요(가구 크기는 그대로)
  const kx = (x1 - x0) / 9, kz = (z1 - z0) / 7, mx = (v) => x0 + (v - x0) * kx, mz = (v) => z0 + (v - z0) * kz;
  const logTex = canvasTex(256, 256, (x, w, h) => {
    for (let i = 0; i < 8; i++) {
      const g = x.createLinearGradient(0, i * 32, 0, i * 32 + 32);
      g.addColorStop(0, '#5e3b22'); g.addColorStop(0.15, '#9b6a43'); g.addColorStop(0.5, '#bd8858'); g.addColorStop(0.85, '#8e5d39'); g.addColorStop(1, '#4f311c');
      x.fillStyle = g; x.fillRect(0, i * 32, w, 32);
      x.strokeStyle = 'rgba(70,40,20,.22)'; x.lineWidth = 1;
      for (let k = 0; k < 4; k++) { const y = i * 32 + 8 + k * 5; x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(w * 0.3, y + 2, w * 0.6, y - 2, w, y + 1); x.stroke(); }
    }
  });
  logTex.wrapS = logTex.wrapT = THREE.RepeatWrapping; logTex.repeat.set(3, 1.6);
  const logMat = new THREE.MeshStandardMaterial({ map: logTex, roughness: 0.85 });
  const plankTex = canvasTex(256, 256, (x, w) => {
    const cols = ['#c99566', '#b98757', '#d3a171', '#c08c5c'];
    for (let i = 0; i < 8; i++) { x.fillStyle = cols[i % 4]; x.fillRect(0, i * 32, w, 32); x.fillStyle = 'rgba(80,45,20,.35)'; x.fillRect(0, i * 32, w, 2); x.fillRect((i * 97) % 200 + 20, i * 32, 2, 32); }
  });
  plankTex.wrapS = plankTex.wrapT = THREE.RepeatWrapping; plankTex.repeat.set(3, 2.4);
  const stoneTex = canvasTex(256, 256, (x, w, h) => {
    x.fillStyle = '#5f5a57'; x.fillRect(0, 0, w, h); const r = rand(31);
    for (let row = 0; row < 8; row++) for (let c = 0; c < 6; c++) {
      const g = 140 + r() * 60 | 0; x.fillStyle = `rgb(${g},${g - 4 - r() * 10 | 0},${g - 10 - r() * 16 | 0})`;
      x.beginPath(); x.roundRect(c * 52 + (row % 2) * 26 - 30 + r() * 4, row * 32 + 2, 44 + r() * 8, 27 + r() * 3, 9); x.fill();
    }
  });
  stoneTex.wrapS = stoneTex.wrapT = THREE.RepeatWrapping;
  const stoneM = (rx, ry) => { const t = stoneTex.clone(); t.needsUpdate = true; t.repeat.set(rx, ry); return new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 }); };
  const plaid = (a, b, c) => { const t = canvasTex(128, 128, (x, w, h) => { x.fillStyle = a; x.fillRect(0, 0, w, h); x.fillStyle = b; for (const p of [16, 80]) { x.globalAlpha = 0.55; x.fillRect(p, 0, 28, h); x.fillRect(0, p, w, 28); } x.globalAlpha = 1; x.fillStyle = c; for (const p of [28, 92]) { x.fillRect(p, 0, 4, h); x.fillRect(0, p, w, 4); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); return t; };
  const cushM = new THREE.MeshStandardMaterial({ map: plaid('#b8383a', '#7d1f22', '#f3e3c3'), roughness: 0.95 });
  const blanketM = new THREE.MeshStandardMaterial({ map: plaid('#2f6b4c', '#1d4a33', '#f1dfb8'), roughness: 0.95, side: THREE.DoubleSide });
  const cream = mat(0xf4ecdc, { roughness: 0.95 });
  const cyl = (r, h, m, x, y, z, seg = 10) => at(new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), m), x, y, z);
  // 둥근 모서리 쿠션(앞뒤로 부풀어 있음)
  const rounded = (w, h, r, depth, bev) => {
    const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelSegments: 4, curveSegments: 6 }); g.translate(0, 0, -depth / 2); return g;
  };

  // 기초, 마루
  cab.add(box(x1 - x0 + 0.5, 0.9, z1 - z0 + 0.5, stoneM(6, 0.6), cx, floor - 0.47, cz));
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), new THREE.MeshStandardMaterial({ map: plankTex, roughness: 0.75 }));
  fl.rotation.x = -Math.PI / 2; fl.position.set(cx, floor + 0.002, cz); cab.add(fl);
  // 벽: 북·동·서(문), 남쪽 벽은 안에 있을 때 낮아짐
  const wallBox = (w, h, d, x, y, z) => { const b = box(w, h, d, logMat, x, y, z); b.userData.cabinWall = true; W.blockers.push(b); return b; };
  const westL = dz0 - z0, westR = z1 - dz1;
  const lintelTex = logTex.clone(); lintelTex.needsUpdate = true; lintelTex.repeat.set(0.45, (WH - DH) / WH * 1.6);
  const lintel = box(T, WH - DH, DW, new THREE.MeshStandardMaterial({ map: lintelTex, roughness: 0.85 }), x0, DH + (WH - DH) / 2, cz); lintel.userData.cabinWall = true; W.blockers.push(lintel);
  // 벽마다 묶어 두고, 방 안에 있을 때 카메라 쪽 벽만 낮춰서 속이 보이게 합니다.
  const wallN = new THREE.Group(), wallE = new THREE.Group(), wallW = new THREE.Group(), south = new THREE.Group(); cab.add(wallN, wallE, wallW, south);
  wallN.add(wallBox(x1 - x0 + T, WH, T, cx, WH / 2, z0)); wallE.add(wallBox(T, WH, z1 - z0, x1, WH / 2, cz));
  wallW.add(wallBox(T, WH, westL, x0, WH / 2, z0 + westL / 2), wallBox(T, WH, westR, x0, WH / 2, dz1 + westR / 2), lintel);
  south.add(wallBox(x1 - x0 + T, WH, T, cx, WH / 2, z1));
  const cornerM = mat(0x6e4a2f, { roughness: 0.8 });
  for (const [px, pz] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) (pz === z1 ? south : wallN).add(cyl(0.22, WH + 0.1, cornerM, px, WH / 2, pz, 12));
  cobb(cx, z0, (x1 - x0) / 2 + T / 2, T / 2); cobb(cx, z1, (x1 - x0) / 2 + T / 2, T / 2); cobb(x1, cz, T / 2, (z1 - z0) / 2);
  cobb(x0, z0 + westL / 2, T / 2, westL / 2); cobb(x0, dz1 + westR / 2, T / 2, westR / 2); cobb(x0, cz, T / 2, DW / 2); // 닫힌 문
  W.insideCabin = (x, z) => x - OFX > x0 + 0.05 && x - OFX < x1 && z - OFZ > z0 && z - OFZ < z1;
  W.cabinCenter = new THREE.Vector3(cx + OFX, floor, cz + OFZ); W.cabinDoor = { x: x0 + OFX, z: cz + OFZ };

  // 창문: 겉은 커튼 너머 따뜻한 불빛(속은 안 보임), 안은 눈 내리는 밤 풍경
  const warmWinTex = canvasTex(128, 128, (x, w, h) => {
    const g = x.createRadialGradient(64, 70, 6, 64, 64, 90); g.addColorStop(0, '#fff3c4'); g.addColorStop(0.5, '#ffc46b'); g.addColorStop(1, '#d9772f'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.fillStyle = 'rgba(165,45,45,.8)';
    x.beginPath(); x.moveTo(0, 0); x.lineTo(36, 0); x.quadraticCurveTo(20, 70, 30, 128); x.lineTo(0, 128); x.fill();
    x.beginPath(); x.moveTo(128, 0); x.lineTo(92, 0); x.quadraticCurveTo(108, 70, 98, 128); x.lineTo(128, 128); x.fill();
  });
  const nightWinTex = canvasTex(128, 128, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#1c2a55'); g.addColorStop(1, '#5a6fa3'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.fillStyle = '#e9f1ff'; x.beginPath(); x.ellipse(64, 140, 95, 42, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#26365a'; for (const [px, s] of [[26, 1], [100, 0.75]]) { x.beginPath(); x.moveTo(px, 106 - 52 * s); x.lineTo(px - 18 * s, 108); x.lineTo(px + 18 * s, 108); x.fill(); }
    const r = rand(5); x.fillStyle = '#fff'; for (let i = 0; i < 40; i++) { x.beginPath(); x.arc(r() * w, r() * h * 0.85, 0.8 + r() * 1.6, 0, 7); x.fill(); }
  });
  const winOut = new THREE.MeshStandardMaterial({ map: warmWinTex, emissive: 0xffffff, emissiveMap: warmWinTex, emissiveIntensity: 0.85, roughness: 0.4 });
  const winIn = new THREE.MeshBasicMaterial({ map: nightWinTex });
  const frameM = mat(0x5a3a22);
  const addWindow = (parent, x, y, z, nx, nz, w = 1.1, h = 0.95) => {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = Math.atan2(nx, nz); parent.add(g);
    g.add(at(new THREE.Mesh(new THREE.PlaneGeometry(w, h), winOut), 0, 0, T / 2 + 0.012));
    const i = at(new THREE.Mesh(new THREE.PlaneGeometry(w, h), winIn), 0, 0, -T / 2 - 0.012); i.rotation.y = Math.PI; g.add(i);
    for (const s of [1, -1]) {
      const zz = s * (T / 2 + 0.03);
      g.add(box(w + 0.16, 0.08, 0.06, frameM, 0, h / 2 + 0.04, zz), box(w + 0.22, 0.08, 0.12, frameM, 0, -h / 2 - 0.04, zz + s * 0.03), box(0.08, h, 0.06, frameM, -w / 2 - 0.04, 0, zz), box(0.08, h, 0.06, frameM, w / 2 + 0.04, 0, zz), box(0.05, h, 0.04, frameM, 0, 0, zz), box(w, 0.05, 0.04, frameM, 0, 0, zz));
    }
    g.add(box(w + 0.22, 0.06, 0.14, snowCap, 0, -h / 2 + 0.02, T / 2 + 0.1));
    return g;
  };
  const wins = new Map([[wallN, [addWindow(wallN, mx(17.4), 1.85, z0, 0, -1)]], [wallW, [addWindow(wallW, x0, 1.75, mz(10.6), -1, 0, 0.95), addWindow(wallW, x0, 1.75, mz(15.2), -1, 0, 0.95)]],
    [south, [addWindow(south, mx(18.2), 1.75, z1, 0, 1), addWindow(south, mx(21.8), 1.75, z1, 0, 1)]], [wallE, []]]);

  // 지붕(눈 덮인 박공지붕)과 양쪽 박공벽: 안에 들어가면 사라짐
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x8b3a3a, roughness: 0.8, transparent: true, opacity: 1 });
  const roofSnow = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, transparent: true, opacity: 1 });
  const gableTex = logTex.clone(); gableTex.needsUpdate = true; gableTex.repeat.set(0.35, 0.5);
  const gableMat = new THREE.MeshStandardMaterial({ map: gableTex, roughness: 0.85, transparent: true, opacity: 1 });
  const roof = new THREE.Group(); cab.add(roof);
  const PITCH = 0.55, half = (z1 - z0) / 2, Lh = half + 0.75, ridge = WH + half * Math.tan(PITCH) + 0.12;
  for (const s of [-1, 1]) {
    const len = Lh / Math.cos(PITCH), yc = ridge - Lh / 2 * Math.tan(PITCH);
    const r = box(x1 - x0 + 1.1, 0.2, len, roofMat, cx, yc, cz + s * Lh / 2); r.rotation.x = s * PITCH; roof.add(r);
    const sn = box(x1 - x0 + 1.16, 0.12, len - 0.12, roofSnow, cx, yc + 0.15, cz + s * (Lh / 2 - 0.02)); sn.rotation.x = s * PITCH; roof.add(sn);
  }
  roof.add(box(x1 - x0 + 1.2, 0.18, 0.3, roofSnow, cx, ridge + 0.1, cz));
  const gGeo = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-half - T / 2, 0), new THREE.Vector2(half + T / 2, 0), new THREE.Vector2(0, ridge - WH)]), { depth: T, bevelEnabled: false });
  gGeo.translate(0, 0, -T / 2); gGeo.rotateY(Math.PI / 2);
  for (const gx of [x0, x1]) roof.add(at(new THREE.Mesh(gGeo, gableMat), gx, WH, cz));
  W.roof = { group: roof, mats: [roofMat, roofSnow, gableMat], a: 1 };
  // 바깥 굴뚝(동쪽 박공벽)과 연기
  const chimX = x1 + T / 2 + 0.5, chimTop = ridge + 0.9;
  wallE.add(box(1.0, chimTop + 0.3, 1.3, stoneM(2, 6), chimX, (chimTop + 0.3) / 2 - 0.3, cz), box(1.2, 0.2, 1.5, stone, chimX, chimTop + 0.1, cz));
  cobb(chimX, cz, 0.5, 0.65);
  const smokeTex = canvasTex(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(235,235,240,.7)'); g.addColorStop(1, 'rgba(235,235,240,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
  const smoke = [0, 1, 2, 3, 4, 5].map((i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false })); s.userData.ph = i / 6; scene.add(s); return s; });

  // 문: 바깥엔 리본 화환, 옆엔 등불. 경첩을 축으로 안쪽으로 열림
  const doorTex = canvasTex(128, 256, (x, w, h) => {
    const cols = ['#7b4a2b', '#8a5532', '#734427', '#865230'];
    for (let i = 0; i < 4; i++) { x.fillStyle = cols[i]; x.fillRect(i * 32, 0, 32, h); x.fillStyle = 'rgba(40,20,10,.5)'; x.fillRect(i * 32, 0, 2, h); }
    x.fillStyle = '#4a2f1d'; for (const y of [36, 206]) x.fillRect(0, y, w, 14);
  });
  const doorFace = new THREE.MeshStandardMaterial({ map: doorTex, roughness: 0.8 }), doorSide = mat(0x5e3b22);
  const hinge = new THREE.Group(); hinge.position.set(x0, floor, dz0); wallW.add(hinge);
  { const leaf = at(new THREE.Mesh(new THREE.BoxGeometry(0.09, DH - 0.02, DW - 0.04), [doorFace, doorFace, doorSide, doorSide, doorSide, doorSide]), 0, (DH - 0.02) / 2, DW / 2); hinge.add(leaf); W.blockers.push(leaf); }
  const brass = new THREE.MeshStandardMaterial({ color: 0xe0b85c, metalness: 0.8, roughness: 0.3 });
  for (const s of [-1, 1]) hinge.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), brass), s * 0.07, 1.05, DW - 0.17));
  const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.075, 8, 22), mat(0x2f7d55, { flatShading: true })); wreath.rotation.y = Math.PI / 2; wreath.position.set(-0.08, 1.62, DW / 2); hinge.add(wreath);
  const berry = mat(0xd9363e, { roughness: 0.4 });
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; hinge.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), berry), -0.14, 1.62 + Math.sin(a) * 0.24, DW / 2 + Math.cos(a) * 0.24)); }
  for (const s of [-1, 1]) { const b = box(0.04, 0.1, 0.14, berry, -0.14, 1.36, DW / 2 + s * 0.08); b.rotation.x = s * 0.5; hinge.add(b); }
  for (const s of [-1, 1]) wallW.add(box(0.12, DH + 0.1, 0.1, frameM, x0 + s * 0.17, (DH + 0.1) / 2, dz0 - 0.05), box(0.12, DH + 0.1, 0.1, frameM, x0 + s * 0.17, (DH + 0.1) / 2, dz1 + 0.05), box(0.12, 0.12, DW + 0.3, frameM, x0 + s * 0.17, DH + 0.06, cz));
  cab.add(box(0.8, 0.06, 1.8, stone, x0 - 0.5, 0.03, cz), box(0.55, 0.02, 0.95, mat(0x9c4a3a, { roughness: 1 }), x0 - 0.6, 0.075, cz)); // 돌계단과 바깥 깔개
  cab.add(box(0.75, 0.02, 1.0, mat(0x6a7f52, { roughness: 1 }), x0 + 0.6, floor + 0.012, cz)); // 안쪽 깔개
  const lantern = new THREE.Group(); lantern.position.set(x0 - 0.22, 2.25, dz1 + 0.5); wallW.add(lantern);
  lantern.add(box(0.2, 0.28, 0.2, new THREE.MeshStandardMaterial({ color: 0xffe2a0, emissive: 0xffb04a, emissiveIntensity: 1.6 }), 0, 0, 0), box(0.26, 0.05, 0.26, iron, 0, 0.17, 0), box(0.24, 0.04, 0.24, iron, 0, -0.16, 0), box(0.16, 0.04, 0.04, iron, 0.1, 0.2, 0));
  const lanternHalo = new THREE.Sprite(bottleGlowMat); lanternHalo.scale.set(1.3, 1.3, 1); lantern.add(lanternHalo);
  W.door = { hinge, open: false, peer: false, a: 0 };

  // ── 방 안: 큰 돌 벽난로
  const fx = x1 - T / 2, ff = fx - 1.0; // 안쪽 벽면, 벽난로 앞면
  const fpS = stoneM(1.2, 1.4), soot = new THREE.MeshStandardMaterial({ color: 0x1e1512, roughness: 1 });
  const FO = 2.6, FP = 0.8, FHW = FO / 2 + FP; // 불구멍 너비, 양옆 기둥 너비, 벽난로 반폭(가로로 넓은 벽난로)
  const fpW = stoneM(2.2, 1.4);
  cab.add(box(1.0, 2.2, FP, fpS, fx - 0.5, floor + 1.1, cz - FO / 2 - FP / 2), box(1.0, 2.2, FP, fpS, fx - 0.5, floor + 1.1, cz + FO / 2 + FP / 2), box(1.0, 1.0, FO, fpW, fx - 0.5, floor + 1.7, cz));
  cab.add(box(0.4, 1.2, FO, soot, fx - 0.2, floor + 0.6, cz), box(0.62, 0.05, FO, soot, fx - 0.7, floor + 0.025, cz));
  { const arch = box(1.06, 0.14, FO + 0.1, stone, fx - 0.5, floor + 1.22, cz); cab.add(arch); } // 불구멍 위 돌 테
  cab.add(box(0.85, 0.12, FHW * 2 + 0.6, stoneM(0.6, 3.4), ff - 0.42, floor + 0.06, cz)); // 앞 돌바닥
  cab.add(box(0.36, 0.16, FHW * 2 + 0.2, woodDark, ff - 0.06, floor + 2.28, cz)); // 선반
  cab.add(box(0.7, WH - floor - 2.36, FO + 0.3, fpS, fx - 0.35, (WH + floor + 2.36) / 2, cz)); // 굴뚝 기둥
  cobb(fx - 0.5, cz, 0.55, FHW);
  { // 카메라가 벽난로와 굴뚝 속이나 뒤로 들어가 눈사람을 가리지 않게: 보이지 않는 막이
    const ghost = new THREE.MeshBasicMaterial({ visible: false });
    for (const b of [box(1.0, 2.36, FHW * 2, ghost, fx - 0.5, floor + 1.18, cz), box(0.7, WH - floor, FO + 0.3, ghost, fx - 0.35, (WH + floor) / 2, cz)]) { cab.add(b); W.blockers.push(b); }
  }
  // 벽난로 위 액자: 오늘 탄 걱정 수
  const frameTex = canvasTex(512, 256, () => {});
  const frame = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.62), new THREE.MeshStandardMaterial({ map: frameTex, roughness: 0.6 })); frame.position.set(fx - 0.735, floor + 2.82, cz); frame.rotation.y = -Math.PI / 2; cab.add(frame);
  cab.add(box(0.04, 0.72, 1.42, mat(0xc89b3c, { metalness: 0.5, roughness: 0.4 }), fx - 0.7, floor + 2.82, cz));
  W.setBurned = (n) => redraw(frameTex, (x, w, h) => {
    x.fillStyle = '#fff6e4'; x.fillRect(0, 0, w, h); x.fillStyle = '#5a3a24'; x.textAlign = 'center';
    x.font = '600 38px Pretendard, sans-serif'; x.fillText('오늘 마을에서', w / 2, 70);
    x.font = '800 74px Pretendard, sans-serif'; x.fillText(`${n.toLocaleString('ko-KR')}개`, w / 2, 152);
    x.font = '600 38px Pretendard, sans-serif'; x.fillText('의 걱정이 탔어요', w / 2, 212);
  });
  W.setBurned(0);
  // 불: 엇갈려 쌓은 장작, 빨갛게 달아오른 숯, 크게 일렁이는 불꽃
  W.fireAt = new THREE.Vector3(fx - 0.55 + OFX, floor + 0.45, cz + OFZ);
  for (const [a, dzz, y] of [[0.35, -0.5, 0.1], [-0.35, -0.1, 0.1], [0.35, 0.3, 0.1], [-0.35, 0.65, 0.1], [0.05, -0.3, 0.22], [-0.05, 0.4, 0.22]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.0, 8), woodDark); l.rotation.set(Math.PI / 2, 0, 0); l.rotation.y = a; l.position.set(fx - 0.55, floor + y, cz + dzz); cab.add(l); }
  const ember = new THREE.Mesh(new THREE.CircleGeometry(0.5, 24), new THREE.MeshBasicMaterial({ map: bottleGlowTex, color: 0xff6a20, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  ember.rotation.x = -Math.PI / 2; ember.scale.set(0.85, 2.5, 1); ember.position.set(fx - 0.55, floor + 0.06, cz); cab.add(ember);
  // 불꽃: 원뿔 대신, 일렁이는 잡음(노이즈)으로 모양을 그린 판을 여러 장 겹쳐요.
  //   아래는 넓고 뜨거운 금빛, 위로 갈수록 가늘고 빨갛게 혀처럼 갈라지며 흔들려요. 늘 카메라 쪽을 바라봐요.
  const fireU = { uTime: { value: 0 }, uBoost: { value: 0 } };
  const flameGeo = new THREE.PlaneGeometry(1, 1, 1, 1); flameGeo.translate(0, 0.5, 0);
  const flameVS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
  const flameFS = `uniform float uTime, uBoost, uSeed; varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
    float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
    void main(){
      float y = vUv.y, sp = 1.0 + uBoost * 0.9;
      float n = fbm(vec2(vUv.x * 2.6 + uSeed, y * 2.8 - uTime * 1.7 * sp));
      float n2 = fbm(vec2(vUv.x * 5.5 - uSeed * 1.7, y * 4.6 - uTime * 2.6 * sp));
      float x = (vUv.x - 0.5) * 2.0;
      x += (n - 0.5) * 1.0 * y + sin(uTime * 2.7 + uSeed + y * 4.0) * 0.1 * y;
      float width = 0.66 * pow(max(1.0 - y, 0.0), 0.6) * (0.8 + 0.4 * n);
      float body = 1.0 - smoothstep(width * 0.45, width + 0.001, abs(x));
      float top = 1.0 - smoothstep(0.38, 0.95, y + (n2 - 0.5) * 0.65);
      float a = body * top * smoothstep(0.0, 0.12, y);
      float heat = a * (1.2 - y) * (1.0 - 0.55 * smoothstep(0.0, width + 0.001, abs(x)));
      vec3 c = mix(vec3(0.72, 0.1, 0.02), vec3(1.0, 0.42, 0.07), smoothstep(0.04, 0.32, heat));
      c = mix(c, vec3(1.0, 0.78, 0.3), smoothstep(0.3, 0.66, heat));
      c = mix(c, vec3(1.0, 0.96, 0.82), smoothstep(0.7, 0.98, heat));
      gl_FragColor = vec4(c * (1.0 + uBoost * 0.15), a * (0.92 - uBoost * 0.12));
    }`;
  const flames = [];
  const addFlame = (dx, dz, w, h, seed, flareK) => {
    const m = new THREE.Mesh(flameGeo, new THREE.ShaderMaterial({ uniforms: { ...fireU, uSeed: { value: seed } }, vertexShader: flameVS, fragmentShader: flameFS,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    m.position.set(fx - 0.55 + dx, floor + 0.1, cz + dz); m.renderOrder = 3;
    m.userData = { w, h, ph: seed, flare: flareK, wx: fx - 0.55 + dx + OFX, wz: cz + dz + OFZ }; cab.add(m); flames.push(m);
  };
  // 뒤쪽 큰 불꽃 4장, 앞쪽 작은 불꽃 5장(엇갈려 놓아 두툼하게)
  [-0.78, -0.26, 0.26, 0.78].forEach((z, i) => addFlame(-0.08, z, 0.95, 1.05 + (i % 2) * 0.12, 3.1 + i * 7.3, 1));
  [-0.95, -0.5, 0, 0.5, 0.95].forEach((z, i) => addFlame(0.12, z + 0.08, 0.62, 0.62 + (i % 2) * 0.12, 11.7 + i * 5.9, 0.8));
  // 불티: 장작 사이에서 톡톡 튀어 올라 사라지는 작은 불씨
  const SPK = 40, spkPos = new Float32Array(SPK * 3), spk = [];
  const spkGeo = new THREE.BufferGeometry(); spkGeo.setAttribute('position', new THREE.BufferAttribute(spkPos, 3));
  const spkMat = new THREE.PointsMaterial({ map: bottleGlowTex, color: 0xffb055, size: 0.09, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const sparks = new THREE.Points(spkGeo, spkMat); sparks.frustumCulled = false; cab.add(sparks);
  const spawnSpark = (o, b = 0) => { o.x = fx - 0.55 + (Math.random() - 0.5) * 0.35; o.y = floor + 0.25 + Math.random() * 0.2; o.z = cz + (Math.random() - 0.5) * 2.0;
    o.v = 0.5 + Math.random() * 0.7 + b * 1.6; o.life = 0.8 + Math.random() * 1.2 + b; o.t = 0; o.ph = Math.random() * 6; };
  for (let i = 0; i < SPK; i++) { const o = {}; spawnSpark(o); o.t = Math.random() * o.life; spk.push(o); }
  // 불빛이 벽난로 앞에 은은하게 번지는 빛 무리(종이를 넣으면 확 밝아져요)
  const glowM = new THREE.MeshBasicMaterial({ map: bottleGlowTex, color: 0xff8c3a, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending });
  const fGlow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), glowM); fGlow.rotation.y = -Math.PI / 2; fGlow.position.set(ff - 0.15, floor + 0.7, cz); fGlow.scale.set(3.6, 2.2, 1); fGlow.renderOrder = 4; cab.add(fGlow);
  const fireLight = new THREE.PointLight(0xff8a3d, 7.5, 18, 1.4); fireLight.position.set(ff - 0.4, floor + 1.0, cz); cab.add(fireLight);
  W.fire = { flames, light: fireLight, boost: 0, flash: 0, u: fireU, spk, spkPos, spkGeo, spawnSpark, glow: glowM, ember: ember.material };
  // 선반 위: 양말 셋, 초 두 개, 반짝이는 솔가지 장식
  const sockM = [mat(0xc8383c, { roughness: 0.9 }), mat(0x2f8a55, { roughness: 0.9 }), mat(0xc8383c, { roughness: 0.9 })];
  [-1, 0, 1].forEach((k, i) => {
    const s = new THREE.Group(); s.position.set(ff - 0.22, floor + 2.2, cz + k * 1.35); s.rotation.y = -Math.PI / 2; s.rotation.z = (i - 1) * 0.06; cab.add(s);
    s.add(box(0.2, 0.42, 0.07, sockM[i], 0, -0.26, 0), box(0.32, 0.17, 0.07, sockM[i], 0.06, -0.5, 0), box(0.25, 0.11, 0.09, cream, 0, -0.04, 0));
  });
  const candleFlame = new THREE.MeshBasicMaterial({ color: 0xffd36b });
  for (const s of [-1, 1]) { cab.add(cyl(0.05, 0.26, cream, ff - 0.08, floor + 2.49, cz + s * (FHW - 0.1))); const fl2 = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.07, 6), candleFlame); fl2.position.set(ff - 0.08, floor + 2.66, cz + s * (FHW - 0.1)); cab.add(fl2); }
  const pineM = mat(0x2f7d55, { flatShading: true, roughness: 0.9 });
  const garlandPts = [], garlandCol = [], garlandPh = [], garlandSz = [];
  for (let i = 0; i < 25; i++) {
    const zz = cz - 2.1 + i * 0.175, sag = Math.sin((i % 6) / 6 * Math.PI) * 0.12;
    cab.add(at(new THREE.Mesh(new THREE.IcosahedronGeometry(0.075, 0), pineM), ff - 0.24, floor + 2.18 - sag, zz));
    garlandPts.push(ff - 0.3, floor + 2.16 - sag, zz + 0.05); garlandCol.push(...[[1, 0.45, 0.35], [1, 0.85, 0.45], [0.5, 0.9, 1]][i % 3]); garlandPh.push(i * 1.9); garlandSz.push(0.14);
  }
  // 방 위쪽을 빙 두른 줄전구(북·서쪽 벽, 동쪽 벽은 굴뚝 기둥 피해서)
  const addLights = (wall, ax, az, bx, bz, n, sags) => {
    const pos = [], cl = [], ph = [], sz = [];
    for (let i = 0; i <= n; i++) { const u = i / n; pos.push(lerp(ax, bx, u), WH - 0.28 - Math.abs(Math.sin(u * Math.PI * sags)) * 0.2, lerp(az, bz, u)); cl.push(...[[1, 0.78, 0.4], [1, 0.92, 0.7], [1, 0.6, 0.4]][i % 3]); ph.push(i * 2.3 + ax); sz.push(0.17); }
    const p = new THREE.Points(glowAttrs(new THREE.BufferGeometry(), pos, cl, ph, sz), ornGlowMat); p.frustumCulled = false; wall.add(p); // 벽과 함께 낮아짐
  };
  addLights(wallN, x0 + 0.3, z0 + 0.2, x1 - 0.3, z0 + 0.2, 44, 6);
  addLights(wallW, x0 + 0.2, z0 + 0.3, x0 + 0.2, z1 - 0.3, 34, 5);
  addLights(wallE, x1 - 0.2, z0 + 0.3, x1 - 0.2, cz - FO / 2 - 0.25, 8, 1); addLights(wallE, x1 - 0.2, cz + FO / 2 + 0.25, x1 - 0.2, z1 - 0.3, 8, 1);
  { const p = new THREE.Points(glowAttrs(new THREE.BufferGeometry(), garlandPts, garlandCol, garlandPh, garlandSz), ornGlowMat); p.frustumCulled = false; cab.add(p); }

  // 흔들의자: 둥근 받침, 등살, 양쪽 팔걸이, 방석과 등쿠션, 팔걸이에 걸친 담요
  const chairBase = new THREE.Group(); chairBase.position.set(mx(21.2), floor, mz(15.25)); chairBase.rotation.y = 2.5; cab.add(chairBase);
  const chair = new THREE.Group(); chair.scale.setScalar(1.25); chairBase.add(chair);
  const cw = mat(0x8a5634, { roughness: 0.6 }), cwD = mat(0x6b3f24, { roughness: 0.6 });
  const RR = 1.1, ARC = 0.82;
  for (const s of [-0.28, 0.28]) { const g = new THREE.TorusGeometry(RR, 0.032, 6, 24, ARC); g.rotateZ(-Math.PI / 2 - ARC / 2); g.rotateY(Math.PI / 2); g.translate(s, RR + 0.035, 0); chair.add(new THREE.Mesh(g, cwD)); }
  for (const s of [-0.28, 0.28]) for (const zz of [-0.22, 0.22]) chair.add(cyl(0.025, 0.36, cw, s, 0.25, zz, 8));
  chair.add(box(0.6, 0.05, 0.54, cw, 0, 0.44, 0), box(0.6, 0.04, 0.04, cw, 0, 0.3, 0.22), box(0.6, 0.04, 0.04, cw, 0, 0.3, -0.22));
  const cback = new THREE.Group(); cback.position.set(0, 0.44, -0.25); cback.rotation.x = -0.2; chair.add(cback);
  for (const s of [-0.28, 0.28]) { cback.add(cyl(0.028, 0.82, cw, s, 0.41, 0, 8)); cback.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), cw), s, 0.84, 0)); }
  cback.add(box(0.62, 0.11, 0.05, cw, 0, 0.76, 0), box(0.56, 0.05, 0.04, cw, 0, 0.1, 0));
  for (let i = 0; i < 5; i++) cback.add(cyl(0.012, 0.62, cw, -0.2 + i * 0.1, 0.42, 0, 6));
  const backCush = new THREE.Mesh(rounded(0.46, 0.52, 0.1, 0.04, 0.035), cushM); backCush.position.set(0, 0.43, 0.07); cback.add(backCush);
  const seatGeo = rounded(0.5, 0.46, 0.1, 0.05, 0.035); seatGeo.rotateX(-Math.PI / 2);
  chair.add(at(new THREE.Mesh(seatGeo, cushM), 0, 0.5, 0.02), at(new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), mat(0x7d1f22)), 0, 0.555, 0.02));
  for (const s of [-1, 1]) {
    chair.add(box(0.08, 0.045, 0.6, cw, s * 0.33, 0.7, 0), cyl(0.022, 0.27, cw, s * 0.33, 0.57, 0.24, 8), cyl(0.015, 0.27, cw, s * 0.33, 0.57, 0.03, 6), cyl(0.015, 0.27, cw, s * 0.33, 0.57, -0.15, 6));
    const tip = at(new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), cw), s * 0.33, 0.705, 0.3); tip.scale.set(1, 0.7, 1.1); chair.add(tip);
  }
  { // 팔걸이에 걸친 얇은 담요(부드러운 모서리, 끝에 술)
    const top = rounded(0.36, 0.13, 0.04, 0.008, 0.008); top.rotateX(-Math.PI / 2); top.rotateY(Math.PI / 2); chair.add(at(new THREE.Mesh(top, blanketM), 0.35, 0.732, -0.02));
    const hangG = rounded(0.36, 0.34, 0.05, 0.008, 0.008); hangG.rotateY(Math.PI / 2); const hang = at(new THREE.Mesh(hangG, blanketM), 0.425, 0.56, -0.02); hang.rotation.z = -0.12; chair.add(hang);
    for (let i = 0; i < 9; i++) { const fr = box(0.012, 0.05, 0.012, cream, 0.445, 0.37, -0.18 + i * 0.04); fr.rotation.z = -0.12; chair.add(fr); }
  }
  W.chair = chair; ccircle(mx(21.2), mz(15.25), 0.5);
  // 안락의자(벽난로 맞은편), 쿠션 하나
  const arm = new THREE.Group(); arm.position.set(mx(21.4), floor, mz(10.95)); arm.rotation.y = 0.55; cab.add(arm);
  const fab = mat(0x46705a, { roughness: 0.95 }), fabD = mat(0x3b604c, { roughness: 0.95 });
  arm.add(box(0.9, 0.3, 0.82, fab, 0, 0.3, 0));
  for (const s of [-0.38, 0.38]) for (const zz of [-0.32, 0.32]) arm.add(cyl(0.035, 0.15, woodDark, s, 0.075, zz, 8));
  { const g = rounded(0.6, 0.62, 0.12, 0.1, 0.05); g.rotateX(-Math.PI / 2); arm.add(at(new THREE.Mesh(g, fabD), 0, 0.53, 0.06)); }
  { const b = new THREE.Mesh(rounded(0.9, 0.72, 0.16, 0.14, 0.06), fab); b.position.set(0, 0.85, -0.34); b.rotation.x = -0.12; arm.add(b); }
  for (const s of [-1, 1]) { const g = rounded(0.84, 0.46, 0.14, 0.12, 0.06); g.rotateY(Math.PI / 2); arm.add(at(new THREE.Mesh(g, fab), s * 0.42, 0.55, 0.0)); }
  { const pl = new THREE.Mesh(rounded(0.34, 0.3, 0.1, 0.08, 0.05), cushM); pl.position.set(0.16, 0.76, -0.18); pl.rotation.set(-0.35, 0, 0.25); arm.add(pl); }
  ccircle(mx(21.4), mz(10.95), 0.55);
  // 둥근 깔개
  const rugTex = canvasTex(256, 256, (x, w, h) => { const cols = ['#a8383c', '#e8d2a6', '#7d2a2e', '#d9b77a', '#a8383c', '#f1e1bf']; for (let i = 0; i < 6; i++) { x.fillStyle = cols[i]; x.beginPath(); x.arc(w / 2, h / 2, 128 - i * 20, 0, Math.PI * 2); x.fill(); } });
  const rug = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshStandardMaterial({ map: rugTex, roughness: 1 }));
  rug.rotation.x = -Math.PI / 2; rug.scale.set(2.2, 3.0, 1); rug.position.set(mx(21.0), floor + 0.01, cz); cab.add(rug);
  // 흔들의자 옆 탁자: 코코아 잔, 책, 초
  const st = new THREE.Group(); st.position.set(mx(20.05), floor, mz(15.85)); cab.add(st);
  st.add(cyl(0.32, 0.04, wood, 0, 0.62, 0, 20), cyl(0.04, 0.6, woodDark, 0, 0.31, 0), cyl(0.2, 0.03, woodDark, 0, 0.015, 0, 16));
  st.add(cyl(0.05, 0.1, mat(0xe9e2d6, { roughness: 0.4 }), 0.1, 0.69, 0.05, 12), at(new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.009, 6, 12), mat(0xe9e2d6)), 0.16, 0.69, 0.05));
  st.add(cyl(0.042, 0.005, mat(0x6b3f24), 0.1, 0.738, 0.05, 12));
  st.add(box(0.2, 0.04, 0.15, mat(0x2f6fe0), -0.1, 0.66, -0.06), box(0.18, 0.035, 0.14, mat(0xe9b400), -0.1, 0.698, -0.05));
  ccircle(mx(20.05), mz(15.85), 0.36);
  // 키 큰 스탠드 조명
  const lampG = new THREE.Group(); lampG.position.set(mx(20.55), floor, mz(10.1)); cab.add(lampG);
  lampG.add(cyl(0.16, 0.03, iron, 0, 0.015, 0, 16), cyl(0.018, 1.5, iron, 0, 0.76, 0, 8));
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.26, 0.3, 18, 1, true), new THREE.MeshStandardMaterial({ color: 0xf6d9a6, emissive: 0xffb860, emissiveIntensity: 0.9, side: THREE.DoubleSide, roughness: 0.8 }));
  shade.position.y = 1.55; lampG.add(shade);
  const lampLight = new THREE.PointLight(0xffc078, 2.4, 8, 1.5); lampLight.position.set(mx(20.55), floor + 1.45, mz(10.2)); cab.add(lampLight);
  ccircle(mx(20.55), mz(10.1), 0.22);
  // 책장(북쪽 벽)
  const shelf = new THREE.Group(); shelf.position.set(mx(19.5), floor, z0 + T / 2 + 0.22); cab.add(shelf);
  shelf.add(box(1.6, 2.3, 0.42, woodDark, 0, 1.15, 0));
  const bookCols = [0xd94b4f, 0x2f6fe0, 0xe9b400, 0x2f9e5c, 0x8e4ec6, 0xf2711c, 0xf4ecdc];
  for (let r = 0; r < 4; r++) for (let i = 0; i < 8; i++) { if ((r * 8 + i) % 11 === 5) continue; shelf.add(box(0.15, 0.36 - ((i * 7 + r) % 3) * 0.05, 0.3, mat(bookCols[(i + r * 3) % 7]), -0.6 + i * 0.17, 0.32 + r * 0.55 - ((i * 7 + r) % 3) * 0.025, 0.08)); }
  shelf.add(cyl(0.12, 0.18, mat(0xc0603c), 0.45, 2.39, 0.02, 12), at(new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 0), pineM), 0.45, 2.6, 0.02));
  cobb(mx(19.5), z0 + T / 2 + 0.22, 0.82, 0.24);
  // 작은 식탁과 의자 둘: 쿠키 한 접시, 찻주전자, 잔 두 개
  const tb = new THREE.Group(); tb.position.set(mx(17.4), floor, mz(10.85)); cab.add(tb);
  tb.add(cyl(0.55, 0.06, wood, 0, 0.76, 0, 24), cyl(0.07, 0.72, woodDark, 0, 0.37, 0), box(0.7, 0.05, 0.1, woodDark, 0, 0.03, 0), box(0.1, 0.05, 0.7, woodDark, 0, 0.03, 0));
  tb.add(cyl(0.2, 0.025, mat(0xffffff, { roughness: 0.3 }), 0.05, 0.8, 0.12, 20));
  for (let i = 0; i < 5; i++) { const c = new THREE.Mesh(W.cookieGeo, W.cookieMat); c.position.set(0.05 + Math.cos(i * 1.3) * 0.1, 0.84 + 0.06, 0.12 + Math.sin(i * 1.3) * 0.1); c.scale.setScalar(0.8); c.rotation.set(0, i * 1.3, 0); tb.add(c); }
  const pot = mat(0x5c8fc9, { roughness: 0.35 });
  tb.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), pot), -0.18, 0.9, -0.1), cyl(0.05, 0.05, pot, -0.18, 1.03, -0.1), at(new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), pot), -0.18, 1.07, -0.1));
  { const sp = cyl(0.02, 0.16, pot, -0.04, 0.93, -0.1, 6); sp.rotation.z = -0.9; tb.add(sp); }
  for (const s of [-1, 1]) tb.add(cyl(0.045, 0.09, mat(s > 0 ? 0xd94b4f : 0xf4ecdc, { roughness: 0.4 }), s * 0.3, 0.83, 0.2, 12));
  for (const s of [-1, 1]) { const sg = new THREE.Group(); sg.position.set(s * 0.82, 0, 0); tb.add(sg); sg.add(cyl(0.21, 0.06, wood, 0, 0.47, 0, 16), at(new THREE.Mesh(seatGeo, cushM), 0, 0.51, 0)); sg.children[1].scale.set(0.7, 0.6, 0.7); for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; sg.add(cyl(0.02, 0.46, woodDark, Math.sin(a) * 0.13, 0.23, Math.cos(a) * 0.13, 6)); } ccircle(mx(17.4) + s * 0.82, mz(10.85), 0.24); }
  ccircle(mx(17.4), mz(10.85), 0.6);
  // 침대(남서쪽 구석): 조각보 이불과 베개
  const quiltTex = canvasTex(128, 128, (x) => { const cols = ['#c8383c', '#f1dfb8', '#2f8a55', '#e9b400', '#4f7fc4', '#e8825a']; const r = rand(12); for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { x.fillStyle = cols[(r() * 6) | 0]; x.fillRect(i * 22, j * 22, 21, 21); } });
  const bed = new THREE.Group(); bed.position.set(mx(16.5), floor, z1 - 0.95); cab.add(bed);
  bed.add(box(2.1, 0.28, 1.3, wood, 0, 0.2, 0), box(2.0, 0.18, 1.2, cream, 0, 0.43, 0));
  bed.add(box(1.45, 0.07, 1.27, new THREE.MeshStandardMaterial({ map: quiltTex, roughness: 0.95 }), 0.3, 0.55, 0), box(0.2, 0.09, 1.28, cream, -0.47, 0.56, 0));
  { const g = rounded(0.95, 0.42, 0.12, 0.08, 0.06); g.rotateX(-Math.PI / 2); g.rotateY(Math.PI / 2); bed.add(at(new THREE.Mesh(g, cream), -0.75, 0.6, 0)); }
  bed.add(box(0.1, 1.05, 1.38, woodDark, -1.07, 0.55, 0), box(0.08, 0.62, 1.38, woodDark, 1.07, 0.36, 0));
  cobb(mx(16.5), z1 - 0.95, 1.12, 0.7);
  // 쉴 수 있는 자리: obj 기준 spot(눈사람 발이 놓이는 곳), face는 바라보는 쪽, reach는 눈사람까지 거리, near보다 가까우면 앉을 수 있어요
  {
    const round = (o) => (x, z) => Math.hypot(x - o.x, z - o.z);
    const add = (id, kind, obj, spot, face, near, more = {}) => {
      obj.updateWorldMatrix(true, false); const at0 = obj.localToWorld(spot.clone());
      (W.seats = W.seats || []).push({ id, kind, obj, spot, face, near, at: at0, reach: round(at0), ...more });
    };
    const P3 = (x, y, z) => new THREE.Vector3(x, y, z);
    add(1, 'sit', chair, P3(0, 0.55, 0.07), 2.5, 1.3, { rocks: true });
    add(2, 'sit', arm, P3(0, 0.62, 0.12), 0.55, 1.35);
    add(3, 'sit', tb, P3(-0.82, 0.54, 0), Math.PI / 2, 1.0);
    add(4, 'sit', tb, P3(0.82, 0.54, 0), -Math.PI / 2, 1.0);
    const bx = mx(16.5) + OFX, bz = z1 - 0.95 + OFZ, bedReach = (x, z) => Math.hypot(Math.max(0, Math.abs(x - bx) - 1.12), Math.max(0, Math.abs(z - bz) - 0.7));
    add(5, 'lie', bed, P3(0.05, 0.56, -0.34), Math.PI / 2, 0.95, { reach: bedReach });
    add(6, 'lie', bed, P3(0.05, 0.56, 0.34), Math.PI / 2, 0.95, { reach: bedReach });
    W.seatFloor = floor; W.quiltTex = quiltTex;
  }
  // 장작 더미, 작은 크리스마스트리, 문 옆 옷걸이(빨간 목도리)
  for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.62, 8), r % 2 ? wood : woodDark); l.rotation.z = Math.PI / 2; l.position.set(mx(23.3), floor + 0.09 + r * 0.16, mz(15.25) + i * 0.19 + r * 0.095); cab.add(l); }
  cobb(mx(23.3), mz(15.25) + 0.3, 0.35, 0.45);
  const mt = new THREE.Group(); mt.position.set(mx(23.05), floor, mz(10.35)); cab.add(mt);
  mt.add(cyl(0.22, 0.32, mat(0xc0483c), 0, 0.16, 0, 14));
  for (let i = 0; i < 3; i++) mt.add(at(new THREE.Mesh(new THREE.ConeGeometry(0.62 - i * 0.16, 0.7, 10), i % 2 ? leafB : leafA), 0, 0.62 + i * 0.4, 0));
  mt.add(at(new THREE.Mesh(new THREE.ExtrudeGeometry(starShape(0.14, 0.06), { depth: 0.04, bevelEnabled: false }).center(), starMat), 0, 1.72, 0));
  { const pts = [], cl = [], ph = [], sz = []; for (let i = 0; i < 26; i++) { const u = i / 26, y = 0.4 + u * 1.2, a = u * 16, r = (0.6 - u * 0.48) + 0.02; pts.push(Math.sin(a) * r, y, Math.cos(a) * r); cl.push(...[[1, 0.4, 0.35], [1, 0.85, 0.4], [0.45, 0.85, 1], [0.5, 1, 0.55]][i % 4]); ph.push(i * 2.7); sz.push(0.16); } const p = new THREE.Points(glowAttrs(new THREE.BufferGeometry(), pts, cl, ph, sz), ornGlowMat); p.frustumCulled = false; mt.add(p); }
  ccircle(mx(23.05), mz(10.35), 0.55);
  const rack = new THREE.Group(); rack.position.set(15.6, floor, mz(11.7)); cab.add(rack);
  rack.add(cyl(0.03, 1.8, woodDark, 0, 0.9, 0, 8), cyl(0.18, 0.04, woodDark, 0, 0.02, 0, 12));
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; rack.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), woodDark), Math.sin(a) * 0.12, 1.72, Math.cos(a) * 0.12)); }
  rack.add(box(0.1, 0.7, 0.04, mat(0xd9363e, { roughness: 1 }), 0.1, 1.33, 0.06), box(0.1, 0.55, 0.04, mat(0xd9363e, { roughness: 1 }), 0.12, 1.4, -0.04));
  ccircle(15.6, mz(11.7), 0.22);

  // ── 6. 별빛 언덕
  const hill = PLACES.hill, hy = groundHeight(hill.x, hill.z);
  buildHill(scene, W, { obb, circle, stone, snowCap, glowAttrs, ornGlowMat });
  buildSled(scene, W, { obb, circle, snowCap, glowAttrs, ornGlowMat }); // 서쪽 비탈 썰매장: 줄서기, 리프트, 얼음 레일 // 계단, 등대 단상, 전구 울타리, 별똥별, 오로라
  const hb = new THREE.Group(); hb.position.set(hill.x + 2.0, hy, hill.z - 1.6); hb.rotation.y = -0.9 + Math.PI; scene.add(hb);
  hb.add(box(1.6, 0.08, 0.45, wood, 0, 0.45, 0), box(1.6, 0.4, 0.07, wood, 0, 0.75, -0.2), box(1.5, 0.08, 0.4, snowCap, 0, 0.53, 0));
  for (const s of [-0.7, 0.7]) hb.add(box(0.07, 0.45, 0.4, iron, s, 0.22, 0));
  obb(hb.position.x, hb.position.z, 0.85, 0.3, -hb.rotation.y);

  // ── 하늘의 풍등 300개와 별
  const lanternGeo = new THREE.LatheGeometry([[0, 0], [0.22, 0.02], [0.3, 0.3], [0.32, 0.6], [0.27, 0.85], [0, 0.9]].map(([x, y]) => new THREE.Vector2(x, y)), 12);
  const lanternMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, toneMapped: false, fog: false });
  W.lanternGeo = lanternGeo;
  let lanterns = new THREE.InstancedMesh(lanternGeo, lanternMat, 320); lanterns.count = 0; lanterns.frustumCulled = false; scene.add(lanterns);
  W.lanternItems = []; W.lanternPos = [];
  // 풍등 자리: 셋 중 둘은 마을을 빙 둘러 지평선 위에 낮게(어디서 걸어도 보이게), 하나는 별빛 언덕 위 하늘 높이
  W.lanternSpot = (id) => {
    const r = rand(id * 2654435761), a = r() * Math.PI * 2;
    if (r() < 0.66) { const d = 44 + r() * 34, south = Math.cos(a) > 0 ? 1.6 : 0.95; return new THREE.Vector3(Math.sin(a) * d, 10 + d * 0.12 + r() * 6, Math.cos(a) * d * south); } // 남쪽은 바다 위 멀리
    const d = 4 + r() * 18; return new THREE.Vector3(hill.x + Math.sin(a) * d, hy + 12 + r() * 16, hill.z - 4 + Math.cos(a) * d * 0.8);
  };
  const warm = new THREE.Color(0xffb35c);
  W.lanternCur = []; W.myLanternIdx = -1;
  const myLTex = canvasTex(256, 96, (x) => {
    x.fillStyle = 'rgba(255,250,240,.95)'; x.beginPath(); x.roundRect(8, 8, 240, 64, 32); x.fill();
    x.beginPath(); x.moveTo(116, 72); x.lineTo(128, 90); x.lineTo(140, 72); x.fill();
    x.fillStyle = '#2d2f4a'; x.font = '800 38px Pretendard, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('🏮 내 풍등', 128, 42);
  });
  const myLTag = new THREE.Sprite(new THREE.SpriteMaterial({ map: myLTex, depthTest: false, transparent: true, fog: false })); myLTag.renderOrder = 6; myLTag.visible = false; scene.add(myLTag);
  W.setLanterns = (list, myUid = W.myUid) => {
    W.myUid = myUid;
    W.lanternItems = list; W.lanternPos = list.map((l) => W.lanternSpot(l.id));
    W.lanternCur = W.lanternPos.map((p) => p.clone());
    W.myLanternIdx = myUid ? list.findIndex((l) => l.uid === myUid) : -1;
    lanterns.count = list.length;
    list.forEach((l, i) => lanterns.setColorAt(i, col.set(COLORS[l.color]?.hex || '#ffb35c').lerp(warm, 0.72)));
    haloGeo.setDrawRange(0, list.length);
    if (lanterns.instanceColor) lanterns.instanceColor.needsUpdate = true;
  };
  W.lanternMesh = () => lanterns;
  // 등마다 따뜻한 빛무리를 둘러서, 멀리서도 불이 켜진 등으로 보이게 합니다.
  const haloTex = canvasTex(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,214,140,.95)'); g.addColorStop(0.35, 'rgba(255,170,80,.45)'); g.addColorStop(1, 'rgba(255,150,60,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
  const haloGeo = new THREE.BufferGeometry(); const haloArr = new Float32Array(320 * 3);
  haloGeo.setAttribute('position', new THREE.BufferAttribute(haloArr, 3)); haloGeo.setDrawRange(0, 0);
  const halos = new THREE.Points(haloGeo, new THREE.PointsMaterial({ size: 7, map: haloTex, transparent: true, depthWrite: false, fog: false, toneMapped: false, blending: THREE.AdditiveBlending }));
  halos.frustumCulled = false; scene.add(halos);
  W.haloTex = haloTex;
  const starGeo = new THREE.BufferGeometry(); const MAXS = 6000; const sp = new Float32Array(MAXS * 3);
  { const r = rand(424242); for (let i = 0; i < MAXS; i++) { const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 70; sp.set([hill.x + Math.cos(a) * d, 48 + r() * 30, hill.z - 10 + Math.sin(a) * d * 0.8], i * 3); } }
  starGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3)); starGeo.setDrawRange(0, 0);
  const starMatP = new THREE.PointsMaterial({ size: 1.4, map: dotTex, transparent: true, depthWrite: false, color: 0xfff3c8, fog: false, blending: THREE.AdditiveBlending });
  const starPts = new THREE.Points(starGeo, starMatP); starPts.frustumCulled = false; scene.add(starPts);
  W.setStars = (n) => starGeo.setDrawRange(0, Math.min(MAXS, n));

  // ── 마을 둘레의 전나무
  const pineSpots = [];
  { const r = rand(77);
    for (let i = 0; i < 900 && pineSpots.length < 42; i++) {
      const a = r() * Math.PI * 2, d = 12 + r() * 62, x = Math.sin(a) * d, z = Math.cos(a) * d;
      if (z > SHORE_Z - 1) continue;
      if (Math.hypot(x, z) < 12) continue;
      if (Object.values(PLACES).some((p) => Math.hypot(p.x - x, p.z - z) < p.r + 4)) continue;
      if (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 2) continue;
      if (x > CABIN.x0 - 2 && x < CABIN.x1 + 2 && z > CABIN.z0 - 2 && z < CABIN.z1 + 2) continue;
      if (signSpots.some((sp) => { const dx = x - sp.x, dz = z - sp.z, f = dx * sp.nx + dz * sp.nz, l = Math.abs(dx * sp.nz - dz * sp.nx); return Math.hypot(dx, dz) < 4.5 || (f > -2 && f < 14 && l < 4 + f * 0.25); })) continue; // 표지판 둘레와 표지판 앞(보는 쪽)
      if (Math.hypot(x - sx, z - sz) < 6.5) continue;
      if (roads.some((rd) => segDist(x, z, rd) < 5)) continue; // 큰길 양옆은 넓게 비워 둠
      if (Math.hypot(x - hill.x, z - hill.z) < 6.5) continue;
      if (x > -34 && x < -1 && z > -62 && z < -17) continue; // 썰매장
      if (nearRail(x, z, 3.5)) continue; // 미끄럼틀 레일 둘레
      if (rinkK(x, z) < 1.3) continue; // 얼음호수 둘레
      if (Math.hypot(x - hill.x, z - hill.z) < HILL.foot - 6) continue; // 높은 언덕 비탈
      pineSpots.push({ x, z, s: 0.8 + r() * 0.9 });
    } }
  W.pineSpots = pineSpots; W.roads = roads;
  // 둘레 나무는 큰 트리(각진 원뿔)와 다르게, 층마다 끝이 둥글게 부푼 몽실몽실한 전나무
  const puffTier = (R, H) => { const pts = [new THREE.Vector2(0, -0.12 * H), new THREE.Vector2(R * 0.7, -0.1 * H), new THREE.Vector2(R * 0.97, -0.02 * H)];
    for (let k = 1; k <= 12; k++) { const y = k / 12, r = R * Math.sqrt(Math.max(0, 1 - y * y)) * (1 - 0.42 * y) + (k === 12 ? 0 : 0); pts.push(new THREE.Vector2(r, y * H)); }
    return new THREE.LatheGeometry(pts, 18); };
  const puffA = mat(0x3f8d6a, { roughness: 0.9 }), puffB = mat(0x347b5b, { roughness: 0.9 }), bark = mat(0x6e4a2f, { roughness: 0.9 });
  const pineLayers = [0, 1, 2].map((i) => new THREE.InstancedMesh(puffTier(1.55 - i * 0.42, 1.55 - i * 0.12), i % 2 ? puffB : puffA, pineSpots.length));
  const pineTrunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.22, 1.0, 8), bark, pineSpots.length);
  // 층마다 소복이 덮인 눈: 층 윗부분을 살짝 크게 감싸고, 아랫단은 몽글몽글 물결치며 흘러내린 모양(가장자리는 도톰하게)
  const snowMantle = (R, H, seed) => {
    const SEG = 48, ROWS = 12, pos = [], idx = [];
    const prof = (y) => { const yn = Math.min(1, Math.max(0, y / H)); return R * Math.sqrt(Math.max(0, 1 - yn * yn)) * (1 - 0.42 * yn); };
    for (let j = 0; j <= SEG; j++) {
      const th = j / SEG * Math.PI * 2;
      const edge = H * (0.4 + 0.09 * Math.sin(th * 5 + seed) + 0.05 * Math.sin(th * 11 + seed * 2.3) + 0.03 * Math.sin(th * 17 + seed));
      for (let k = 0; k <= ROWS; k++) {
        const t = k / ROWS, y = edge + (H * 1.0 - edge) * Math.pow(t, 0.8);
        const lip = Math.exp(-t * t / 0.012) * 0.07 * R; // 아랫단 도톰
        const r = (prof(y) + 0.045 * R) * (k === ROWS ? 0 : 1) + lip;
        pos.push(Math.cos(th) * r, y + 0.015 * H - lip * 0.4, Math.sin(th) * r);
      }
    }
    for (let j = 0; j < SEG; j++) for (let k = 0; k < ROWS; k++) { const a = j * (ROWS + 1) + k, b2 = a + ROWS + 1; idx.push(a, a + 1, b2, a + 1, b2 + 1, b2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  };
  const pineSnow = [0, 1, 2].map((i) => new THREE.InstancedMesh(snowMantle(1.55 - i * 0.42, 1.55 - i * 0.12, i * 1.7 + 0.4), snowCap, pineSpots.length));
  const pineMound = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), snowCap, pineSpots.length); // 나무 밑 눈 더미
  pineSpots.forEach((p, k) => {
    const y = groundY(p.x, p.z);
    pineLayers.forEach((m, i) => { dummy.position.set(p.x, y + (0.75 + i * 1.05) * p.s, p.z); dummy.rotation.set(0, k, 0); dummy.scale.setScalar(p.s); dummy.updateMatrix(); m.setMatrixAt(k, dummy.matrix); pineSnow[i].setMatrixAt(k, dummy.matrix); });
    dummy.rotation.set(0, 0, 0);
    dummy.position.set(p.x, y + 0.5 * p.s, p.z); dummy.scale.setScalar(p.s); dummy.updateMatrix(); pineTrunk.setMatrixAt(k, dummy.matrix);
    dummy.position.set(p.x, y - 0.05, p.z); dummy.scale.set(1.25 * p.s, 0.22 * p.s, 1.25 * p.s); dummy.rotation.set(0, k, 0); dummy.updateMatrix(); pineMound.setMatrixAt(k, dummy.matrix);
    if (Math.hypot(p.x, p.z) < 54) circle(p.x, p.z, 0.7 * p.s);
  });
  scene.add(...pineLayers, ...pineSnow, pineTrunk, pineMound);

  // ── 내리는 눈
  const SN = 1400, snowPos = new Float32Array(SN * 3), snowVel = new Float32Array(SN);
  { const r = rand(9); for (let i = 0; i < SN; i++) { snowPos.set([(r() - 0.5) * 50, r() * 22, (r() - 0.5) * 50], i * 3); snowVel[i] = 0.6 + r() * 0.8; } }
  const snowGeo = new THREE.BufferGeometry(); snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const flakes = new THREE.Points(snowGeo, new THREE.PointsMaterial({ size: 0.16, map: dotTex, transparent: true, depthWrite: false, color: 0xffffff, opacity: 0.9 }));
  flakes.frustumCulled = false; scene.add(flakes);

  // ── 반짝임 터뜨리기(소원 달기, 물방울, 불티)
  const bursts = [];
  W.burst = (pos, { color = 0xffe08a, n = 26, speed = 2.2, up = 1.5, life = 1.0, size = 0.16, gravity = -3 } = {}) => {
    const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), v = [];
    for (let i = 0; i < n; i++) { p.set([pos.x, pos.y, pos.z], i * 3); const a = Math.random() * Math.PI * 2, e = Math.random(); v.push(Math.cos(a) * speed * e, up * (0.5 + Math.random()), Math.sin(a) * speed * e); }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ size, map: dotTex, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    pts.frustumCulled = false; scene.add(pts); bursts.push({ pts, v, t: 0, life, gravity });
  };

  // ── 매 프레임
  W.update = (dt, t, focus, camera) => {
    skyU.uTime.value = t; seaU.value = t;
    sky.position.copy(camera.position);
    const dh = Math.hypot(focus.x - hill.x, focus.z - hill.z);
    const night = clamp(1 - (dh - 4) / 22, 0, 1);
    skyU.uNight.value = lerp(skyU.uNight.value, night, 0.05); W.nightK = skyU.uNight.value;
    scene.fog.color.copy(fogDusk).lerp(fogNight, skyU.uNight.value * 0.85);
    hemi.intensity = 1.15 - skyU.uNight.value * 0.45; sun.intensity = 1.4 - skyU.uNight.value * 0.9;
    starMatP.opacity = 0.25 + skyU.uNight.value * 0.75;
    bigStar.rotation.y = t * 0.6;
    beamPivot.rotation.y = t * (Math.PI * 2 / 8);
    W.shopLamps.forEach((l, i) => { l.rotation.z = Math.sin(t * 1.3 + i) * 0.12; });
    for (const u of W.updaters) u(dt, t, camera);
    for (const b of bottles.children) { // 물결 따라 천천히 떠다님
      const u = b.userData; if (u.held) continue;
      b.position.x = u.x + Math.sin(t * 0.07 * u.sp + u.ph) * 2.2; b.position.z = u.z + Math.cos(t * 0.05 * u.sp + u.ph) * 1.2;
      b.position.y = -0.36 + Math.sin(t * 1.4 + u.ph) * 0.07; // 바다 위에 둥실
      u.pool.position.set(b.position.x, -0.33, b.position.z); u.pool.scale.setScalar(1 + Math.sin(t * 1.4 + u.ph) * 0.08);
      b.rotation.set(Math.sin(t + u.ph) * 0.18, u.yaw + t * 0.05 * u.sp, Math.PI / 2 - 0.25);
      if (u.mine) { myTag.position.set(b.position.x, 0.75 + Math.sin(t * 2) * 0.06, b.position.z); myRing.position.set(b.position.x, -0.34, b.position.z); myRing.scale.setScalar(1 + Math.sin(t * 2.4) * 0.12); }
    }
    myTag.visible = myRing.visible = !!W.myBottleId && !!W.bottleMesh(W.myBottleId);
    for (const b of bottles.children) if (b.userData.held) b.userData.pool.visible = false;
    for (const p of pools.children) if (!bottles.children.some((b) => b.userData.pool === p)) p.visible = false; // 주워 간 병
    ledMat.uniforms.uTime.value = t;
    ornGlowMat.uniforms.uTime.value = t; ornGlowMat.uniforms.uPx.value = innerHeight * Math.min(devicePixelRatio, 2);
    // 불꽃: 평소엔 흔들리고, 종이를 넣으면 확 커지며 색이 바뀜
    const f = W.fire; f.boost = Math.max(0, f.boost - dt * 0.42); f.flash = Math.max(0, f.flash - dt * 2.2);
    const fb = Math.min(1, f.boost); f.u.uTime.value = t; f.u.uBoost.value = fb;
    for (const m of f.flames) {
      const u = m.userData, k = 1 + Math.sin(t * 2.1 + u.ph) * 0.07 + Math.sin(t * 5.3 + u.ph * 2) * 0.04 + f.boost * 1.3 * u.flare;
      m.scale.set(u.w * (1 + fb * 0.15), u.h * k, 1);
      m.rotation.y = Math.atan2(camera.position.x - u.wx, camera.position.z - u.wz); // 늘 카메라 쪽으로
    }
    for (let i = 0; i < f.spk.length; i++) { // 불티: 흔들리며 올라가고, 다 타면 장작 사이에서 다시
      const o = f.spk[i]; o.t += dt; if (o.t > o.life) f.spawnSpark(o, f.boost);
      o.y += o.v * dt; o.x += Math.sin(t * 3 + o.ph) * dt * 0.12; o.z += Math.cos(t * 2.3 + o.ph) * dt * 0.15;
      f.spkPos[i * 3] = o.x; f.spkPos[i * 3 + 1] = o.y; f.spkPos[i * 3 + 2] = o.z;
    }
    f.spkGeo.attributes.position.needsUpdate = true;
    const flick = Math.sin(t * 13) * 0.6 + Math.sin(t * 7.3) * 0.5 + Math.sin(t * 23.7) * 0.25;
    f.light.intensity = 4.6 + flick + f.boost * 6 + f.flash * 12;
    f.light.color.setHSL(0.07 + fb * 0.03, 1, 0.55 + fb * 0.12);
    f.glow.opacity = 0.24 + flick * 0.03 + fb * 0.18 + f.flash * 0.22;
    f.ember.opacity = 0.85 + flick * 0.08 + fb * 0.15;
    W.chair.rotation.x = Math.sin(t * 1.2) * 0.06;
    // 오두막 안에 들어가면 지붕이 사라지고 앞(남쪽) 벽이 낮아져 방 안이 다 보여요. 나오면 다시 덮여서 속이 안 보여요.
    const inside = W.insideCabin(focus.x, focus.z), ka = Math.min(1, dt * 6);
    const R = W.roof; R.a = lerp(R.a, inside ? 0 : 1, ka); if (Math.abs(R.a - (inside ? 0 : 1)) < 0.01) R.a = inside ? 0 : 1;
    for (const m of R.mats) m.opacity = R.a; R.group.visible = R.a > 0.01;
    // 방 안에 있을 때는 카메라와 눈사람 사이에 있는 벽만 낮아져요(바깥과 같은 시점으로 둘러볼 수 있게).
    const cp = camera.position, m = 0.6;
    const cut = new Map([[south, cp.z - OFZ > z1 - m], [wallN, cp.z - OFZ < z0 + m], [wallE, cp.x - OFX > x1 - m], [wallW, cp.x - OFX < x0 + m]]);
    for (const [g, c] of cut) { g.scale.y = lerp(g.scale.y, inside && c ? 0.3 : 1, ka); for (const w of wins.get(g)) w.visible = g.scale.y > 0.85; }
    for (const s2 of smoke) s2.visible = wallE.scale.y > 0.85;
    const D = W.door; D.a = lerp(D.a, D.open || D.peer ? 1.45 : 0, Math.min(1, dt * 7)); D.hinge.rotation.y = D.a;
    smoke.forEach((s2) => { const u = (t * 0.12 + s2.userData.ph) % 1; s2.position.set(chimX + OFX + Math.sin(t * 0.5 + u * 4) * 0.4 * u, chimTop + 0.3 + u * 3.2, cz + OFZ - u * 0.8); s2.scale.setScalar(0.6 + u * 1.6); s2.material.opacity = (1 - u) * Math.min(1, u * 6) * 0.75; });
    // 풍등: 천천히 흔들림
    const lm = lanterns;
    for (let i = 0; i < lm.count; i++) {
      const p = W.lanternPos[i]; if (!p) continue; const ph = (W.lanternItems[i].id % 97) * 0.37;
      const mine = i === W.myLanternIdx, sc = p.distanceTo(focus) > 22 ? 2.3 : 1.6; // 멀리 있는 등은 조금 크게
      dummy.position.set(p.x + Math.sin(t * 0.25 + ph) * 0.9, p.y + Math.sin(t * 0.6 + ph) * 0.45, p.z + Math.cos(t * 0.2 + ph) * 0.9);
      dummy.rotation.set(Math.sin(t * 0.7 + ph) * 0.08, ph + t * 0.1, 0); dummy.scale.setScalar(mine ? sc * 1.35 : sc); dummy.updateMatrix(); lm.setMatrixAt(i, dummy.matrix);
      W.lanternCur[i]?.copy(dummy.position);
      haloArr[i * 3] = dummy.position.x; haloArr[i * 3 + 1] = dummy.position.y + 0.3 * sc; haloArr[i * 3 + 2] = dummy.position.z;
      if (mine) myLTag.position.set(dummy.position.x, dummy.position.y + 1.6 * sc + 0.6, dummy.position.z);
    }
    if (lm.count) { lm.instanceMatrix.needsUpdate = true; haloGeo.attributes.position.needsUpdate = true; }
    myLTag.visible = W.myLanternIdx >= 0;
    if (myLTag.visible) { const d = myLTag.position.distanceTo(camera.position); myLTag.scale.set(d * 0.1, d * 0.037, 1); }
    // 눈
    const sp2 = snowGeo.attributes.position.array;
    for (let i = 0; i < SN; i++) {
      let y = sp2[i * 3 + 1] - snowVel[i] * dt; let x = sp2[i * 3] + Math.sin(t + i) * 0.15 * dt;
      if (y < 0) y += 22;
      sp2[i * 3] = x; sp2[i * 3 + 1] = y;
    }
    snowGeo.attributes.position.needsUpdate = true;
    flakes.position.set(focus.x, 0, focus.z); // 눈은 눈사람 둘레 50m 안에서만 내림
    // 반짝임
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i]; b.t += dt; const a = b.pts.geometry.attributes.position.array;
      for (let k = 0; k < b.v.length / 3; k++) { b.v[k * 3 + 1] += b.gravity * dt; a[k * 3] += b.v[k * 3] * dt; a[k * 3 + 1] += b.v[k * 3 + 1] * dt; a[k * 3 + 2] += b.v[k * 3 + 2] * dt; }
      b.pts.geometry.attributes.position.needsUpdate = true; b.pts.material.opacity = 1 - b.t / b.life;
      if (b.t > b.life) { scene.remove(b.pts); b.pts.geometry.dispose(); b.pts.material.dispose(); bursts.splice(i, 1); }
    }
  };
  return W;
}

// 걸을 수 있는지: 나무, 집, 호수와 부딪히면 밀어냅니다. 바다는 부두 위로만.
// 마을 끝: 가로 44m, 세로 52m 타원(별빛 언덕 꼭대기와 오두막이 넉넉히 들어가요). 1을 넘으면 눈사람이 스스로 돌아서요.
export const EDGE = { rx: 44, rz: 52 };
export const edgeK = (x, z) => Math.hypot(x / EDGE.rx, z / EDGE.rz);
export function collide(W, p, prev, radius = 0.32) {
  for (let pass = 0; pass < 2; pass++) {
    for (const c of W.colliders.circles) {
      const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), m = c.r + radius;
      if (d < m && d > 1e-6) { p.x = c.x + dx / d * m; p.z = c.z + dz / d * m; }
    }
    for (const b of W.colliders.boxes) {
      const dx = p.x - b.x, dz = p.z - b.z;
      const lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c; // 상자 기준 좌표
      const ox = b.hw + radius - Math.abs(lx), oz = b.hd + radius - Math.abs(lz);
      if (ox > 0 && oz > 0) {
        let nx = lx, nz = lz;
        if (ox < oz) nx = Math.sign(lx || 1) * (b.hw + radius); else nz = Math.sign(lz || 1) * (b.hd + radius);
        p.x = b.x + nx * b.c + nz * b.s; p.z = b.z - nx * b.s + nz * b.c;
      }
    }
  }
  // 바다: 부두 위로만 걸어 들어갈 수 있음
  const edge = DOCK.w - radius * 0.6;
  if (p.z > SEA_Z) {
    const wasOnDock = prev && prev.z > SEA_Z - 0.02;
    if (wasOnDock || Math.abs(p.x - DOCK.x) < edge) p.x = clamp(p.x, DOCK.x - edge, DOCK.x + edge);
    else p.z = SEA_Z;
  }
  if (p.z > DOCK.z1 - radius) p.z = DOCK.z1 - radius;
  const k = edgeK(p.x, p.z); if (k > 1.06 && p.z < SEA_Z) { p.x *= 1.06 / k; p.z *= 1.06 / k; } // 마을 끝 바깥으로는 못 나감(부두는 예외)
  return p;
}
