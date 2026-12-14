// 👣 눈 발자국: 눈사람이 통통 걸을 때마다 눈 위에 작은 자국이 꾹꾹 남았다가 천천히 사라져요.
// 내 눈사람은 발소리도 함께(눈 위는 뽀드득, 부두와 집 안은 나무 소리, 계단은 돌 소리).
import * as THREE from 'three';
import { G } from './game.js';
import { sfx } from './sound.js';
import { standY, DOCK, SHORE_Z } from './world.js';
import { STAIRS } from './hillScene.js';
import { PLACES } from '../shared/rules.js';
import { BAKERY } from './bakery.js';

const MAX = 600, LIFE = 26, FADE = 10;

function printTex() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 96; const x = c.getContext('2d');
  // 가운데는 푹 눌려 그늘지고 테두리는 살짝 밝게 밀려 올라온 눈
  const g = x.createRadialGradient(32, 50, 4, 32, 48, 30);
  g.addColorStop(0, 'rgba(105,122,158,.85)'); g.addColorStop(0.6, 'rgba(138,154,188,.7)'); g.addColorStop(0.82, 'rgba(255,255,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.beginPath(); x.ellipse(32, 48, 28, 44, 0, 0, Math.PI * 2); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function surface(x, z) {
  const W = G.W;
  if (W.insideCabin?.(x, z)) return 'wood';
  if (Math.abs(x - DOCK.x) < DOCK.w + 0.1 && z > DOCK.z0 + 2.5) return 'wood';
  { const dx = x - BAKERY.x, dz = z - BAKERY.z, c = Math.cos(BAKERY.rot), s = Math.sin(BAKERY.rot);
    if (Math.abs(dx * c - dz * s) < BAKERY.W / 2 && Math.abs(dx * s + dz * c) < BAKERY.D / 2) return 'wood'; }
  const d = z - PLACES.hill.z;
  if (Math.abs(x - STAIRS.x) < STAIRS.w / 2 && d > STAIRS.dTop && d < STAIRS.dBottom) return 'stone';
  if (z > SHORE_Z + 1.5) return 'sand';
  return 'snow';
}

export function makeFootprints(scene) {
  const geo = new THREE.PlaneGeometry(0.17, 0.25); geo.rotateX(-Math.PI / 2);
  const birth = new Float32Array(MAX).fill(-999);
  geo.setAttribute('aBirth', new THREE.InstancedBufferAttribute(birth, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    uniforms: { uMap: { value: printTex() }, uTime: { value: 0 }, uLife: { value: LIFE }, uFade: { value: FADE } },
    vertexShader: `attribute float aBirth; uniform float uTime; uniform float uLife; uniform float uFade; varying vec2 vUv; varying float vA;
      void main(){ vUv = uv; float age = uTime - aBirth;
        vA = clamp(age * 8.0, 0.0, 1.0) * (1.0 - smoothstep(uLife - uFade, uLife, age));
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform sampler2D uMap; varying vec2 vUv; varying float vA;
      void main(){ vec4 c = texture2D(uMap, vUv); if (c.a * vA < 0.01) discard; gl_FragColor = vec4(c.rgb, c.a * vA); }`,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, MAX); mesh.frustumCulled = false; mesh.renderOrder = 1; scene.add(mesh);
  const hide = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < MAX; i++) mesh.setMatrixAt(i, hide);
  let next = 0, now = 0;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1);

  // 한 걸음: 좌우 번갈아 살짝 비켜서 찍어요
  const step = (sm, n) => {
    const x0 = sm.pos.x, z0 = sm.pos.z, kind = surface(x0, z0), mine = sm === G.player;
    if (mine) sfx.step(kind);
    if (kind === 'wood' || G.W.insideCabin?.(x0, z0)) return;
    // 통 내려앉을 때마다 두 발 자국이 나란히(살짝 앞뒤로 어긋나게)
    const h = sm.heading, fx = Math.sin(h), fz = Math.cos(h), rx = Math.cos(h), rz = -Math.sin(h), stag = n % 2 ? 0.04 : -0.04;
    for (const side of [-1, 1]) {
      const x = x0 + rx * 0.09 * side + fx * stag * side, z = z0 + rz * 0.09 * side + fz * stag * side;
      p.set(x, standY(x, z) + (kind === 'stone' ? 0.035 : 0.02), z);
      q.setFromAxisAngle(up, h + side * 0.1); s.setScalar(sm.shrink ?? 1);
      m.compose(p, q, s); mesh.setMatrixAt(next, m); birth[next] = now;
      next = (next + 1) % MAX;
    }
    mesh.instanceMatrix.needsUpdate = true; geo.attributes.aBirth.needsUpdate = true;
  };
  return { step, update(t) { now = t; mat.uniforms.uTime.value = t; } };
}
