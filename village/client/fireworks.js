// 🎆 폭죽: 별빛 언덕에서 쏘아 올리면 북쪽 하늘에서 크게 터져요. 같은 방 사람이면 마을 어디서든 같은 폭죽을 봐요.
// 움직임은 모두 그래픽카드가 계산해요(불꽃마다 방향만 정해 두고, 시간만 흘려보내요).
import * as THREE from 'three';
import { G, clamp, rand } from './game.js';
import { PLACES, groundHeight } from '../shared/rules.js';
import { sfx } from './ui.js';

const top = PLACES.hill, HY = groundHeight(top.x, top.z);
export const SHAPES = ['꽃', '별', '하트', '눈꽃'];
const PAIRS = [['#ffd36b', '#ff8a4a'], ['#ff7a93', '#ffd0da'], ['#8fb0ff', '#e6edff'], ['#8ff0c0', '#fff3b0'], ['#d09bff', '#ffc2ea'], ['#fff4d6', '#ffcf5a']];
const RISE = 1.15, LIFE = 3.1, MAX = 12; // 오르는 시간, 터진 뒤 남는 시간(초), 한꺼번에 보이는 수
const live = [];

// ── 모양: 불꽃마다 날아갈 자리(반지름 1 기준). 별·하트·눈꽃은 마을을 바라보는 평면 위에
const outline = (pts, n) => { // 꺾은선을 따라 고르게
  const seg = pts.map((p, i) => { const q = pts[(i + 1) % pts.length]; return { p, q, l: Math.hypot(q[0] - p[0], q[1] - p[1]) }; }), L = seg.reduce((s, o) => s + o.l, 0), out = [];
  for (let i = 0; i < n; i++) { let d = i / n * L; for (const s of seg) { if (d <= s.l) { const k = d / s.l; out.push([s.p[0] + (s.q[0] - s.p[0]) * k, s.p[1] + (s.q[1] - s.p[1]) * k]); break; } d -= s.l; } }
  return out;
};
function dirs(shape, r) {
  const out = [], flat = (list, ring = 0) => list.forEach(([x, y]) => out.push([x, y, (r() - 0.5) * 0.12, ring]));
  if (shape === 1) { const s = Array.from({ length: 10 }, (_, i) => { const a = Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? 0.42 : 1; return [Math.cos(a) * q, Math.sin(a) * q]; }); flat(outline(s, 90)); flat(outline(s.map(([x, y]) => [x * 0.5, y * 0.5]), 40), 1); }
  else if (shape === 2) { const s = Array.from({ length: 60 }, (_, i) => { const a = i / 60 * Math.PI * 2; return [Math.sin(a) ** 3, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16 + 0.1]; }); flat(outline(s, 90)); flat(outline(s.map(([x, y]) => [x * 0.55, y * 0.55]), 40), 1); }
  else if (shape === 3) for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + Math.PI / 2, c = Math.cos(a), s = Math.sin(a); for (let k = 1; k <= 10; k++) flat([[c * k / 10, s * k / 10]], k < 4 ? 1 : 0);
    for (const [b, l] of [[0.5, 0.3], [0.76, 0.2]]) for (const sd of [-1, 1]) for (let k = 1; k <= 4; k++) { const e = a + sd * 1.05, q = l * k / 4; flat([[c * b + Math.cos(e) * q, s * b + Math.sin(e) * q]], 1); } }
  else { const N = 130, ga = Math.PI * (3 - Math.sqrt(5)); // 둥근 꽃: 공 모양으로 고르게, 안쪽에 작은 꽃 하나 더
    for (let i = 0; i < N; i++) { const y = 1 - (i + 0.5) / N * 2, q = Math.sqrt(1 - y * y), a = i * ga, j = 0.94 + r() * 0.12; out.push([Math.cos(a) * q * j, y * j, Math.sin(a) * q * j, 0]); }
    for (let i = 0; i < 46; i++) { const y = 1 - (i + 0.5) / 46 * 2, q = Math.sqrt(1 - y * y), a = i * ga; out.push([Math.cos(a) * q * 0.48, y * 0.48, Math.sin(a) * q * 0.48, 1]); } }
  return out;
}

const frag = 'varying vec3 vC; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0 || vA < 0.004) discard; float a = exp(-d * d * 4.0) * vA; float core = smoothstep(0.42, 0.0, d); gl_FragColor = vec4((vC + core * 0.75) * a, a); }';
const base = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false };
const LAGS = 6; // 불꽃마다 뒤로 남는 꼬리
function burstPoints(o, r) {
  const ds = dirs(o.shape, r), n = ds.length * LAGS, p = new Float32Array(n * 3), q = new Float32Array(n * 3); let i = 0;
  for (const [x, y, z, ring] of ds) { const ph = r(); for (let l = 0; l < LAGS; l++, i++) { p.set([x, y, z], i * 3); q.set([ring, l / (LAGS - 1), ph], i * 3); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aQ', new THREE.BufferAttribute(q, 3));
  const [c1, c2] = PAIRS[o.color].map((h) => new THREE.Color(h));
  const m = new THREE.ShaderMaterial({ ...base, fragmentShader: frag,
    uniforms: { uT: { value: 0 }, uR: { value: o.R }, uPx: { value: 800 }, c1: { value: c1 }, c2: { value: c2 } },
    vertexShader: `attribute vec3 aQ; uniform float uT, uR, uPx; uniform vec3 c1, c2; varying vec3 vC; varying float vA;
      void main(){ float t = max(0.0, uT - aQ.y * 0.2 * (1.0 - smoothstep(0.9, 2.4, uT) * 0.4));
        vec3 p = position * uR * (1.0 - exp(-2.9 * t)); p.y -= 0.62 * t * t + 0.1 * t * t * t;
        float life = 1.0 - smoothstep(1.5, ${LIFE.toFixed(1)} - aQ.z * 0.5, uT);
        float tw = mix(1.0, 0.35 + 0.65 * step(0.45, fract(aQ.z * 7.0 + uT * 9.0)), smoothstep(1.2, 1.9, uT)); // 끝에는 반짝반짝
        vA = life * tw * pow(1.0 - aQ.y, 1.6) * (1.0 + 1.2 * exp(-uT * 5.0)); vC = mix(c1, c2, aQ.x); vC = mix(vec3(1.0), vC, smoothstep(0.0, 0.3, uT));
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp((1.25 - aQ.y * 0.65) * uPx / max(1.0, -mv.z), 1.6, 64.0); }` });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.position.copy(o.at); pts.renderOrder = 7; return pts;
}
function rocketPoints(o) {
  const N = 26, p = new Float32Array(N * 3), l = new Float32Array(N); for (let i = 0; i < N; i++) l[i] = i / (N - 1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aL', new THREE.BufferAttribute(l, 1));
  const m = new THREE.ShaderMaterial({ ...base, fragmentShader: frag, uniforms: { uT: { value: 0 }, uPx: { value: 800 }, a: { value: o.from }, b: { value: o.at } },
    vertexShader: `attribute float aL; uniform float uT, uPx; uniform vec3 a, b; varying vec3 vC; varying float vA;
      void main(){ float k = clamp(uT - aL * 0.26, 0.0, 1.0), e = 1.0 - (1.0 - k) * (1.0 - k); vec3 p = mix(a, b, e); p.x += sin(k * 26.0) * 0.16 * (1.0 - k);
        vC = mix(vec3(1.0, 0.95, 0.8), vec3(1.0, 0.6, 0.25), aL); vA = (1.0 - aL) * (1.0 - aL) * step(0.001, k) * (1.0 - smoothstep(0.92, 1.0, uT) * 0.6);
        vec4 mv = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp((1.1 - aL * 0.7) * uPx / max(1.0, -mv.z), 1.6, 40.0); }` });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 7; return pts;
}

// 쏘는 사람이 정하는 값: 모양, 색, 터지는 자리. 숫자만 보내면 모두 같은 폭죽을 그려요
let side = 1;
export function plan(shape) { side = -side; return { shape, color: Math.floor(Math.random() * PAIRS.length), x: side * (7 + Math.random() * 13), z: top.z - 24 - Math.random() * 6, p: HY + 25 + Math.random() * 6 }; }
export function launch(d, from) {
  const int = (v, n) => clamp(Math.floor(+v || 0), 0, n - 1);
  const o = { shape: int(d.shape, SHAPES.length), color: int(d.color, PAIRS.length), from: from.clone(), t: 0, boomed: false };
  o.at = new THREE.Vector3(clamp(+d.x || 0, -24, 24), clamp(+d.p || 0, HY + 22, HY + 34), clamp(+d.z || 0, top.z - 32, top.z - 22)); o.R = o.shape ? 10.5 : 11.5;
  if (live.length >= MAX) end(live.shift());
  o.rocket = rocketPoints(o); G.scene.add(o.rocket); live.push(o);
  const far = G.camera.position.distanceTo(o.from); sfx.rocket(clamp(1.1 - far / 130, 0.12, 1) * muffle());
  return o;
}
const muffle = () => (G.player && G.W.insideCabin(G.player.pos.x, G.player.pos.z) ? 0.35 : 1);
const drop = (p) => { if (!p) return; p.removeFromParent(); p.geometry.dispose(); p.material.dispose(); };
function end(o) { drop(o.rocket); drop(o.burst); }

// 매 프레임. 터지는 순간에는 온 마을의 눈이 폭죽 빛깔로 살짝 물들어요
const glow = new THREE.Color(), white = new THREE.Color(0xcfd8ff);
export function fireworksTick(dt) {
  const px = innerHeight * Math.min(devicePixelRatio, 2) * 0.96; let best = 0;
  for (const o of [...live]) {
    o.t += dt;
    if (!o.boomed) {
      o.rocket.material.uniforms.uT.value = o.t / RISE; o.rocket.material.uniforms.uPx.value = px;
      if (o.t < RISE) continue;
      o.boomed = true; drop(o.rocket); o.rocket = null;
      o.burst = burstPoints(o, rand(Math.round(o.at.x * 1000) + 99999)); G.scene.add(o.burst);
      const d = G.camera.position.distanceTo(o.at); sfx.boom(clamp(1.15 - d / 160, 0.3, 1) * muffle(), d / 420);
    }
    const t = o.t - RISE; o.burst.material.uniforms.uT.value = t; o.burst.material.uniforms.uPx.value = px;
    const f = Math.exp(-t * 2.4) * (G.reduce ? 0.3 : 1); if (f > best) { best = f; glow.set(PAIRS[o.color][0]); }
    if (t > LIFE) { end(o); live.splice(live.indexOf(o), 1); }
  }
  const h = G.W.hemi; h.color.copy(white).lerp(glow, best * 0.55); h.intensity += best * 0.5;
}
