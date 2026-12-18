// 소복소복 마을 눈사람. 공, 원뿔, 원기둥, 도넛 모양만으로 코드에서 만드는 이 마을만의 캐릭터입니다.
// 머리가 몸통보다 조금 큰 2등신, 세로로 긴 콩 눈, 동그란 발로 통통 튀며 움직입니다.
// 눈사람·산타·루돌프(빨간 코 순록) 세 가지 모습이 있고, 모두 이 마을만을 위해 새로 그린 디자인이에요.
import * as THREE from 'three';
import { COLORS } from '../shared/rules.js';
import { lerp } from './game.js';

const SNOW = new THREE.MeshStandardMaterial({ color: 0xfbfcff, roughness: 0.55, metalness: 0 });
const INK = new THREE.MeshStandardMaterial({ color: 0x1b1d2a, roughness: 0.35 });
const SHINE = new THREE.MeshBasicMaterial({ color: 0xffffff });
const CHEEK = new THREE.MeshBasicMaterial({ color: 0xff94a8, transparent: true, opacity: 0.6, depthWrite: false });
const CARROT = new THREE.MeshStandardMaterial({ color: 0xf28c28, roughness: 0.5 });
const TWIG = new THREE.MeshStandardMaterial({ color: 0x6b4a32, roughness: 0.9 });
const WHITE_FUR = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
const DROP = new THREE.MeshStandardMaterial({ color: 0x8fd3ff, roughness: 0.1, transparent: true, opacity: 0.85 });
const SANTA_RED = new THREE.MeshStandardMaterial({ color: 0xd8343a, roughness: 0.7 });
const SKIN = new THREE.MeshStandardMaterial({ color: 0xffd7bf, roughness: 0.6 });
const BELT = new THREE.MeshStandardMaterial({ color: 0x23202a, roughness: 0.45 });
const GOLD = new THREE.MeshStandardMaterial({ color: 0xf2c14e, metalness: 0.6, roughness: 0.3 });
const NOSE_PINK = new THREE.MeshStandardMaterial({ color: 0xff9a8c, roughness: 0.5 });
const FUR_BROWN = new THREE.MeshStandardMaterial({ color: 0xa8714a, roughness: 0.8 });
const CREAM = new THREE.MeshStandardMaterial({ color: 0xf6e4cc, roughness: 0.8 });
const ANTLER = new THREE.MeshStandardMaterial({ color: 0xd8b27a, roughness: 0.7 });
const RED_NOSE = new THREE.MeshStandardMaterial({ color: 0xff3b3b, emissive: 0xff2020, emissiveIntensity: 0.55, roughness: 0.25 });
const HOOF = new THREE.MeshStandardMaterial({ color: 0x4a3426, roughness: 0.7 });
const BOOT = new THREE.MeshStandardMaterial({ color: 0x2a2530, roughness: 0.5 });
const SNOW_FOOT = new THREE.MeshStandardMaterial({ color: 0xf2f5fb, roughness: 0.6 });
// 캐릭터별 재질과 입 위치(루돌프는 주둥이 위, 산타는 수염에 가려져 눈으로 웃어요)
const KINDS = {
  snowman: { skin: SNOW, body: SNOW, foot: SNOW_FOOT, mouthY: 0.578, mouthZ: 0.305 },
  santa: { skin: SKIN, body: SANTA_RED, foot: BOOT, mouthY: 0.555, mouthZ: 0.33 },
  reindeer: { skin: FUR_BROWN, body: FUR_BROWN, foot: HOOF, mouthY: 0.54, mouthZ: 0.36 },
};
export const CHARACTERS = [
  { kind: 'snowman', name: '눈사람', desc: '동글동글 하얀 눈사람' },
  { kind: 'santa', name: '산타', desc: '빨간 옷의 꼬마 산타' },
  { kind: 'reindeer', name: '루돌프', desc: '빨간 코가 반짝이는 순록' },
];
const mats = new Map();
const knit = (c) => { if (!mats.has(c)) mats.set(c, new THREE.MeshStandardMaterial({ color: COLORS[c].hex, roughness: 0.85 })); return mats.get(c); };

const sph = (r, ws = 24, hs = 16) => new THREE.SphereGeometry(r, ws, hs);
const G_HEAD = sph(0.32, 40, 28), G_BODY = sph(0.28, 32, 20), G_BODY2 = sph(0.3, 40, 28), G_EYE = sph(0.046, 14, 12), G_SHINE = sph(0.015, 8, 6), G_SHINE2 = sph(0.008, 6, 5);
// 목도리: 도톰한 고리 + 매듭 + 몸통 곡면을 따라 휘는 끝자락
const G_SCARF = new THREE.TorusGeometry(0.245, 0.074, 18, 48), G_KNOT = sph(0.062, 18, 14), TAIL_L = 0.2;
// 끝자락이 몸통(가운데 y .255, 반지름 .3, 비율 1.08 × .93 × 1.06) 겉면에서 살짝 떠 있게: 높이 y(끝자락 기준, 0 ~ -TAIL_L)의 z
function tailZ(y) { const wy = 0.41 + y, x = 0.14; const k = 0.09 - (x / 1.08) ** 2 - ((wy - 0.255) / 0.93) ** 2; return 1.06 * Math.sqrt(Math.max(0.0001, k)) - 0.25 + 0.03; }
const G_TAIL = (() => {
  const g = new THREE.BoxGeometry(0.1, TAIL_L, 0.034, 4, 12, 1); g.translate(0, -TAIL_L / 2, 0);
  const pa = g.attributes.position;
  for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i), t = -y / TAIL_L; pa.setXYZ(i, x * (1 + 0.15 * t), y, z + tailZ(y)); }
  g.computeVertexNormals(); return g;
})();
const G_FOOT = sph(0.085, 16, 12), G_SCARF_END = new THREE.CapsuleGeometry(0.05, 0.14, 4, 10), G_FRINGE = new THREE.CapsuleGeometry(0.012, 0.03, 2, 5);
const G_ANT = new THREE.CylinderGeometry(0.022, 0.026, 1, 8), G_ANT_TIP = sph(0.028, 10, 8), G_MITT = sph(0.065, 16, 12), G_SLEEVE = new THREE.CapsuleGeometry(0.06, 0.12, 4, 10);
const G_CHEEK = new THREE.CircleGeometry(0.06, 22), G_BTN = sph(0.032, 12, 10), G_NOSE = new THREE.ConeGeometry(0.048, 0.11, 16);
const G_ARC = new THREE.TorusGeometry(0.06, 0.012, 10, 20, Math.PI);
// 끝이 둥근 반원 선(입, ^ ^ 눈): 반원 관의 양 끝에 같은 굵기의 구를 붙여 뭉툭하게
function roundArc(r, tube, mat) {
  const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.TorusGeometry(r, tube, 10, 24, Math.PI), mat));
  const cap = new THREE.SphereGeometry(tube, 12, 10); for (const sx of [-1, 1]) g.add(mk(cap, mat, sx * r, 0, 0));
  return g;
}
const G_SHINE_BIG = new THREE.SphereGeometry(0.021, 12, 10);
const G_TWIG = new THREE.CylinderGeometry(0.014, 0.02, 0.32, 6), G_PRONG = new THREE.CylinderGeometry(0.01, 0.012, 0.1, 5);

function mk(geo, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); return m; }

// 벙어리장갑: 나뭇가지 끝에 헐렁하게 걸쳐 끼운 털장갑. 손바닥(통통한 주머니) + 위로 살짝 벌어진 엄지 + 크림색 골지 소맷부리
const G_PALM = sph(0.07, 20, 16), G_THUMB = new THREE.CapsuleGeometry(0.024, 0.036, 4, 10);
const G_CUFF = new THREE.CylinderGeometry(0.05, 0.056, 0.05, 18, 1), G_RIB = new THREE.TorusGeometry(0.054, 0.009, 6, 22);
const CUFF_KNIT = new THREE.MeshStandardMaterial({ color: 0xf6f0e4, roughness: 0.95 });
function mitten(side, mat) {
  const g = new THREE.Group();
  const cuff = mk(G_CUFF, CUFF_KNIT, 0, 0, 0); g.add(cuff);
  for (const y of [-0.012, 0.012]) { const r = mk(G_RIB, CUFF_KNIT, 0, y, 0); r.rotation.x = Math.PI / 2; g.add(r); }
  const palm = mk(G_PALM, mat, 0, 0.078, 0); palm.scale.set(0.95, 1.25, 0.72); g.add(palm);
  const th = mk(G_THUMB, mat, -side * 0.058, 0.055, 0.008); th.rotation.z = side * 0.75; g.add(th);
  g.position.set(0, 0.225, 0); g.rotation.z = side * 0.18; g.rotation.x = 0.12; // 가지 끝에 살짝 기울어 걸쳐 있어요
  return g;
}

// 팔: 눈사람은 짧은 나뭇가지 끝에 내 색 벙어리장갑(헐렁하게 걸쳐 끼움), 산타는 빨간 소매와 하얀 털 소맷부리, 루돌프는 털 팔과 작은 발굽
const WAVE = 2; // 인사하는 시간(초)
function arm(side, kind = 'snowman', mitt = TWIG) {
  const g = new THREE.Group();
  if (kind === 'snowman') {
    const t = mk(G_TWIG, TWIG, 0, 0.12, 0); t.scale.y = 0.75; g.add(t);
    const p1 = mk(G_PRONG, TWIG, 0.02, 0.22, 0); p1.rotation.z = -0.7; p1.scale.y = 0.8; g.add(p1);
    g.add(mitten(side, mitt));
  } else if (kind === 'santa') {
    g.add(mk(G_SLEEVE, SANTA_RED, 0, 0.1, 0));
    const cuff = mk(new THREE.TorusGeometry(0.055, 0.024, 8, 18), WHITE_FUR, 0, 0.2, 0); cuff.rotation.x = Math.PI / 2; g.add(cuff);
    const m = mk(G_MITT, mitt, 0, 0.26, 0); m.scale.set(1, 1.1, 0.85); g.add(m);
  } else {
    g.add(mk(G_SLEEVE, FUR_BROWN, 0, 0.11, 0));
    const h = mk(sph(0.058, 14, 10), HOOF, 0, 0.23, 0); h.scale.set(1, 0.8, 0.9); g.add(h);
  }
  g.position.set(side * 0.27, 0.32, 0);
  g.rotation.z = side * -1.05;
  return g;
}

// 말랑한 산타 모자 몸통: 옆이 살짝 부푼 원뿔을 돌려 깎고(Lathe), 위로 갈수록 옆·아래로 휘게 구부려요.
let _slouch;
function slouchHat() {
  if (_slouch) return _slouch;
  const H = 0.46, R = 0.285, N = 18, pts = [];
  for (let i = 0; i <= N; i++) { const t = i / N; pts.push(new THREE.Vector2(Math.max(0.004, R * Math.pow(1 - t, 0.9) * (1 + 0.16 * Math.sin(Math.PI * t))), H * t)); }
  const geo = new THREE.LatheGeometry(pts, 40);
  const bend = (t) => ({ x: 0.2 * t * t * t + 0.05 * t * t, y: -0.1 * t * t * t, rz: 0.9 * t * t }); // 끝으로 갈수록 오른쪽으로 접힘
  const pa = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < pa.count; i++) {
    v.fromBufferAttribute(pa, i); const t = v.y / H, b = bend(t);
    // 그 높이의 단면을 rz만큼 기울이고 중심을 옮김
    const c = Math.cos(b.rz), sn = Math.sin(b.rz), lx = v.x, ly = 0;
    pa.setXYZ(i, b.x + lx * c - ly * sn, v.y + b.y - lx * sn * 0.35, v.z);
  }
  geo.computeVertexNormals();
  const bt = bend(1);
  _slouch = { geo, tip: new THREE.Vector3(bt.x, H + bt.y, 0) };
  return _slouch;
}
function hatMesh(type, mat) {
  const g = new THREE.Group();
  if (type === 0) { // 방울 털모자
    const cap = mk(new THREE.SphereGeometry(0.3, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), mat, 0, 0.82, 0); cap.scale.y = 0.95; g.add(cap);
    const rim = mk(new THREE.TorusGeometry(0.3, 0.055, 10, 32), mat, 0, 0.83, 0); rim.rotation.x = Math.PI / 2; g.add(rim);
    g.add(mk(sph(0.075, 14, 10), mat, 0, 1.13, 0));
  } else if (type === 1) { // 귀마개
    const band = mk(new THREE.TorusGeometry(0.33, 0.022, 8, 28, Math.PI), mat, 0, 0.68, 0); g.add(band);
    for (const s of [-1, 1]) { const m = mk(new THREE.CylinderGeometry(0.095, 0.095, 0.07, 20), mat, s * 0.32, 0.66, 0); m.rotation.z = Math.PI / 2; g.add(m); }
  } else { // 산타 모자: 말랑하게 부푼 몸통이 끝으로 갈수록 옆으로 폭 접혀 내려오고, 끝에 방울이 딱 붙어 있어요
    const { geo, tip } = slouchHat();
    const cap = mk(geo, mat, 0, 0.83, 0); g.add(cap);
    const rim = mk(new THREE.TorusGeometry(0.288, 0.068, 16, 48), WHITE_FUR, 0, 0.845, 0); rim.rotation.x = Math.PI / 2; rim.scale.set(1.04, 1, 0.82); g.add(rim);
    g.add(mk(sph(0.072, 18, 14), WHITE_FUR, tip.x, 0.83 + tip.y, tip.z));
    g.rotation.x = -0.08;
  }
  return g;
}

// 이름표와 머리 위 말풍선은 캔버스 그림을 스프라이트로 띄웁니다.
// 이름표: 간결한 흰 알약 + 옅은 회색 테두리 + 진한 글자. 거리와 상관없이 화면에서 늘 같은 크기라 어디서나 잘 보여요.
function labelTexture(text) {
  const s = 3, ph = 40 * s, padX = 20 * s, line = 1.5 * s, sh = 6 * s;
  const c = document.createElement('canvas'), ctx = c.getContext('2d');
  const font = `600 ${21 * s}px Pretendard, sans-serif`;
  ctx.font = font; const tw = Math.ceil(ctx.measureText(text).width);
  const pw = tw + padX * 2, w = pw + sh * 2, h = ph + sh * 2;
  c.width = w; c.height = h; ctx.font = font;
  const x0 = sh, y0 = sh * 0.7, r = ph / 2;
  ctx.save(); ctx.shadowColor = 'rgba(20,24,60,.16)'; ctx.shadowBlur = sh; ctx.shadowOffsetY = 1.5 * s;
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.roundRect(x0, y0, pw, ph, r); ctx.fill(); ctx.restore();
  ctx.strokeStyle = '#e9e9ee'; ctx.lineWidth = line; ctx.beginPath(); ctx.roundRect(x0 + line / 2, y0 + line / 2, pw - line, ph - line, r - line / 2); ctx.stroke();
  ctx.fillStyle = '#151a35'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, x0 + pw / 2, y0 + ph / 2 + s);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return { tex, aspect: w / h };
}
function bubbleTexture(icon) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(255,255,255,.96)'; ctx.beginPath(); ctx.arc(64, 56, 46, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(52, 96); ctx.lineTo(64, 122); ctx.lineTo(76, 96); ctx.fill();
  ctx.font = '56px "Apple Color Emoji","Segoe UI Emoji",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(icon, 64, 60);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
}
// 채팅 말풍선: 글이 길면 세 줄까지 접고, 넘치면 …
function sayTexture(text) {
  const F = 30, PAD = 18, LH = 38, MAXW = 340, c = document.createElement('canvas'), x = c.getContext('2d');
  const font = `600 ${F}px Pretendard, "Apple SD Gothic Neo", sans-serif`; x.font = font;
  // 띄어쓰기에서 먼저 줄을 바꾸고, 한 낱말이 한 줄보다 길 때만 글자 사이에서 끊어요
  const lines = []; let cur = '';
  for (const word of text.split(/(?<= )/)) {
    if (x.measureText(cur + word).width <= MAXW) { cur += word; continue; }
    if (cur.trim()) { lines.push(cur.trimEnd()); cur = ''; }
    for (const ch of Array.from(word)) { if (x.measureText(cur + ch).width > MAXW && cur) { lines.push(cur); cur = ch; } else cur += ch; }
  }
  if (cur.trim()) lines.push(cur.trimEnd());
  if (lines.length > 3) { lines.length = 3; lines[2] = lines[2].slice(0, -1) + '…'; }
  const w = Math.ceil(Math.max(...lines.map((l) => x.measureText(l).width)) + PAD * 2), h = lines.length * LH + PAD * 2 - 8, tail = 14;
  c.width = w + 8; c.height = h + tail + 8;
  x.font = font; x.fillStyle = 'rgba(255,255,255,.97)'; x.strokeStyle = 'rgba(67,92,245,.22)'; x.lineWidth = 3;
  x.beginPath(); x.roundRect(4, 4, w, h, 22); x.moveTo(c.width / 2 - 12, h + 3); x.lineTo(c.width / 2, h + tail + 2); x.lineTo(c.width / 2 + 12, h + 3); x.fill(); x.stroke();
  x.fillStyle = 'rgba(255,255,255,.97)'; x.fillRect(c.width / 2 - 10, h - 2, 20, 6); // 꼬리와 몸 사이 선 지우기
  x.fillStyle = '#151a35'; x.textAlign = 'center'; x.textBaseline = 'middle';
  lines.forEach((l, i) => x.fillText(l, c.width / 2, 4 + PAD - 4 + LH / 2 + i * LH));
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return { tex, aspect: c.width / c.height, px: c.height };
}
let shadowTex;
function shadow() {
  if (!shadowTex) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(40,50,90,.38)'); g.addColorStop(1, 'rgba(40,50,90,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64); shadowTex = new THREE.CanvasTexture(c);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.02; m.renderOrder = 1; return m;
}

export class Snowman {
  constructor({ id, color, hat, kind = 'snowman' }) {
    this.id = id; this.kind = kind;
    this.root = new THREE.Group();     // 위치와 방향
    this.bob = new THREE.Group();      // 통통 튀기, 눌림
    this.shade = shadow(); this.root.add(this.shade, this.bob);
    this.pose = null; this.poseK = 0; this.tilt = 0; // 앉기(sit)·눕기(lie)
    this.pos = new THREE.Vector3(); this.heading = Math.PI; this.target = null;
    this.speed = 0; this.phase = 0; this.wobble = 0; this.time = Math.random() * 10;
    this.jumpY = 0; this.shrink = 1; this.waveT = 0; this.throwT = 0; this.expr = 'base'; this.exprTimer = 0;
    this.build(color, hat);
    this.setLabel(id, color);
  }

  // 캐릭터 3가지(kind): snowman 눈사람 · santa 산타 · reindeer 루돌프(빨간 코 순록). 모두 같은 2등신 몸과 같은 표정·동작을 써요.
  build(color, hat, kind = this.kind || 'snowman') {
    this.color = color; this.hatType = hat; this.kind = kind;
    this.bob.clear(); this.feet = [];
    const mat = knit(color), K = KINDS[kind] || KINDS.snowman;
    const skin = K.skin, bodyMat = K.body;
    // 몸통: 동글동글 찹쌀떡처럼 살짝 퍼진 공
    const body = mk(G_BODY2, bodyMat, 0, 0.255, 0); body.scale.set(1.08, 0.93, 1.06); this.bob.add(body);
    // 발: 바닥에 동그란 발 두 개
    for (const sd of [-1, 1]) { const f = mk(G_FOOT, K.foot, sd * 0.12, 0.035, 0.12); f.scale.set(1, 0.6, 1.25); this.bob.add(f); this.feet.push(f); }
    if (kind === 'snowman') {
      this.bob.add(mk(G_BTN, INK, 0, 0.31, 0.3), mk(G_BTN, INK, 0, 0.2, 0.31));
    } else if (kind === 'santa') {
      const hem = mk(new THREE.TorusGeometry(0.28, 0.06, 12, 36), WHITE_FUR, 0, 0.1, 0); hem.rotation.x = Math.PI / 2; hem.scale.set(1.08, 1.06, 1); this.bob.add(hem);
      const belt = mk(new THREE.TorusGeometry(0.315, 0.034, 8, 40), BELT, 0, 0.255, 0); belt.rotation.x = Math.PI / 2; belt.scale.set(1.04, 1.03, 1); this.bob.add(belt);
      const buckle = mk(new THREE.TorusGeometry(0.045, 0.014, 6, 4), GOLD, 0, 0.255, 0.322); buckle.rotation.z = Math.PI / 4; buckle.scale.set(1.3, 1, 1); this.bob.add(buckle);
      for (const y of [0.37, 0.17]) this.bob.add(mk(G_BTN, WHITE_FUR, 0, y, 0.3));
    } else {
      const belly = mk(G_BODY2, CREAM, 0, 0.25, 0.185); belly.scale.set(0.6, 0.66, 0.48); this.bob.add(belly);
      const puff = mk(sph(0.075, 14, 10), CREAM, 0, 0.22, -0.31); this.bob.add(puff); // 꼬리
    }
    // 목: 눈사람·루돌프는 내 색 목도리, 산타는 하얀 털 칼라
    if (kind === 'santa') {
      const collar = mk(new THREE.TorusGeometry(0.235, 0.065, 12, 32), WHITE_FUR, 0, 0.44, 0); collar.rotation.x = Math.PI / 2; this.bob.add(collar);
      this.tail = new THREE.Object3D(); this.bob.add(this.tail);
    } else {
      const scarf = mk(G_SCARF, mat, 0, 0.44, 0); scarf.rotation.x = Math.PI / 2; scarf.scale.set(1, 1, 0.92); this.bob.add(scarf);
      // 앞 오른쪽에 동그란 매듭, 거기서 몸을 따라 부드럽게 흘러내리는 넓적한 끝자락(끝에 술)
      const knot = mk(G_KNOT, mat, 0.13, 0.43, 0.245); knot.scale.set(1.15, 0.95, 0.75); this.bob.add(knot);
      this.tail = new THREE.Group(); this.tail.position.set(0.14, 0.41, 0.25); this.tail.rotation.z = 0.12;
      this.tail.add(new THREE.Mesh(G_TAIL, mat));
      for (const x of [-0.035, -0.012, 0.012, 0.035]) { const f = mk(G_FRINGE, mat, x, -TAIL_L - 0.022, tailZ(-TAIL_L) + 0.004); this.tail.add(f); }
      this.bob.add(this.tail);
    }
    this.armL = arm(-1, kind, mat); this.armR = arm(1, kind, mat); this.bob.add(this.armL, this.armR);
    // 머리
    this.head = new THREE.Group(); this.head.position.y = 0;
    const hd = mk(G_HEAD, skin, 0, 0.67, 0); hd.scale.set(1.07, 0.97, 1); this.head.add(hd);
    const face = new THREE.Group(); this.face = face; this.head.add(face);
    const mY = K.mouthY, mZ = K.mouthZ;
    this.eyes = new THREE.Group();
    for (const sd of [-1, 1]) {
      // 동글동글 큰 눈 + 위쪽 큰 반짝임 하나, 아래쪽 작은 반짝임 하나(초롱초롱)
      const e = mk(G_EYE, INK, sd * 0.112, 0.703, 0.29); e.scale.set(1.12, 1.32, 0.62); this.eyes.add(e);
      this.eyes.add(mk(G_SHINE_BIG, SHINE, sd * 0.112 + 0.017, 0.728, 0.32));
      this.eyes.add(mk(G_SHINE2, SHINE, sd * 0.112 - 0.016, 0.678, 0.318));
    }
    this.happy = new THREE.Group(); // ^ ^ 눈
    for (const sd of [-1, 1]) { const ar = roundArc(0.045, 0.011, INK); ar.position.set(sd * 0.11, 0.69, 0.298); this.happy.add(ar); }
    this.wow = new THREE.Group(); // 동그래진 눈과 ㅇ 입
    for (const sd of [-1, 1]) { const e = mk(G_EYE, INK, sd * 0.115, 0.71, 0.29); e.scale.set(1.2, 1.2, 0.6); this.wow.add(e); this.wow.add(mk(G_SHINE, SHINE, sd * 0.115 + 0.018, 0.73, 0.32)); }
    this.wow.add(mk(new THREE.TorusGeometry(0.026, 0.01, 6, 14), INK, 0, mY - 0.02, mZ));
    this.sulk = new THREE.Group(); // 처진 눈썹
    for (const sd of [-1, 1]) {
      const e = mk(G_EYE, INK, sd * 0.11, 0.695, 0.292); e.scale.set(0.9, 1.05, 0.6); this.sulk.add(e);
      const br = mk(new THREE.BoxGeometry(0.075, 0.014, 0.01), kind === 'santa' ? WHITE_FUR : INK, sd * 0.11, 0.785, 0.295); br.rotation.z = sd * 0.35; this.sulk.add(br);
    }
    this.smile = roundArc(0.04, 0.0125, INK); this.smile.position.set(0, mY, mZ); this.smile.rotation.z = Math.PI; // 끝이 뭉툭한 U자 입
    this.mouthY = mY;
    face.add(this.eyes, this.happy, this.wow, this.sulk, this.smile);
    for (const sd of [-1, 1]) { const c = mk(G_CHEEK, CHEEK, sd * 0.2, 0.62, 0.272); c.rotation.y = sd * 0.58; face.add(c); }
    if (kind === 'snowman') {
      const nose = mk(G_NOSE, CARROT, 0, 0.645, 0.345); nose.rotation.x = Math.PI / 2; face.add(nose);
      face.add(mk(sph(0.018, 8, 6), CARROT, 0, 0.645, 0.4));
    } else if (kind === 'santa') {
      // 하얀 턱수염(아래쪽을 감싸는 구름 모양), 콧수염, 동그란 코, 하얀 눈썹
      for (const [x, y, z, r] of [[0, 0.5, 0.16, 0.2], [-0.13, 0.54, 0.15, 0.13], [0.13, 0.54, 0.15, 0.13], [-0.07, 0.44, 0.17, 0.12], [0.07, 0.44, 0.17, 0.12], [0, 0.41, 0.2, 0.1]]) { const b = mk(sph(r, 18, 12), WHITE_FUR, x, y, z); b.scale.set(1.1, 1, 0.85); face.add(b); }
      for (const sd of [-1, 1]) { const m = mk(sph(0.06, 14, 10), WHITE_FUR, sd * 0.06, 0.6, 0.31); m.scale.set(1.5, 0.75, 0.8); m.rotation.z = sd * -0.3; face.add(m); }
      face.add(mk(sph(0.045, 14, 10), NOSE_PINK, 0, 0.645, 0.335));
      for (const sd of [-1, 1]) { const b = mk(sph(0.035, 10, 8), WHITE_FUR, sd * 0.11, 0.8, 0.28); b.scale.set(1.6, 0.7, 0.8); this.eyes.add(b); this.happy.add(b.clone()); this.wow.add(b.clone()); }
    } else {
      const muz = mk(sph(0.13, 22, 16), CREAM, 0, 0.575, 0.245); muz.scale.set(1.35, 0.92, 0.95); face.add(muz);
      face.add(mk(sph(0.058, 18, 14), RED_NOSE, 0, 0.625, 0.36));
      face.add(mk(G_SHINE, SHINE, 0.018, 0.65, 0.412));
      // 귀: 옆으로 쫑긋
      for (const sd of [-1, 1]) { const ear = mk(sph(0.075, 14, 10), skin, sd * 0.33, 0.77, -0.02); ear.scale.set(1.7, 0.6, 0.9); ear.rotation.z = sd * 0.45; this.head.add(ear); const inner = mk(sph(0.05, 12, 8), NOSE_PINK, sd * 0.345, 0.775, 0.02); inner.scale.set(1.6, 0.45, 0.4); inner.rotation.z = sd * 0.45; this.head.add(inner); }
      // 뿔: 끝이 동그란 귀여운 가지뿔
      for (const sd of [-1, 1]) {
        const ant = new THREE.Group(); ant.position.set(sd * 0.14, 0.93, -0.03); ant.rotation.z = sd * -0.35; this.head.add(ant);
        const seg = (x0, y0, x1, y1) => { const l = Math.hypot(x1 - x0, y1 - y0), c = mk(G_ANT, ANTLER, (x0 + x1) / 2, (y0 + y1) / 2, 0); c.scale.y = l; c.rotation.z = -Math.atan2(x1 - x0, y1 - y0); ant.add(c); ant.add(mk(G_ANT_TIP, ANTLER, x1, y1, 0)); };
        seg(0, 0, sd * 0.03, 0.2); seg(sd * 0.015, 0.09, sd * 0.11, 0.15); seg(sd * 0.025, 0.16, -sd * 0.05, 0.25);
      }
    }
    this.drop = mk(sph(0.03, 10, 8), DROP, 0.18, 0.84, 0.22); this.drop.scale.y = 1.5; this.drop.visible = false; this.head.add(this.drop);
    if (kind === 'snowman') this.head.add(hatMesh(hat, mat));
    else if (kind === 'santa') this.head.add(hatMesh(2, SANTA_RED));
    this.bob.add(this.head);
    this.setExpr(this.expr);
  }

  setLabel(text, color) {
    if (this.label) { this.root.remove(this.label); this.label.material.map.dispose(); }
    const { tex, aspect } = labelTexture(text);
    // sizeAttenuation 끔: 멀리 있어도 가까이 있어도 화면에서 같은 크기
    this.label = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, sizeAttenuation: false }));
    const h = 0.05; this.label.scale.set(h * aspect, h, 1); this.label.position.y = 1.5; this.label.renderOrder = 10;
    this.root.add(this.label);
  }
  setLooks(color, hat, kind = this.kind) { this.build(color, hat, kind); this.setLabel(this.id, color); }

  // 채팅: 머리 위에 몇 초 동안 말풍선(화면에서 늘 같은 크기)
  say(text, id) {
    this.unsay();
    const { tex, aspect, px } = sayTexture(text);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, sizeAttenuation: false }));
    const h = 0.05 * px / 72; sp.scale.set(h * aspect, h, 1); sp.renderOrder = 12;
    sp.userData = { id, t: 0, life: 5 + Math.min(5, Array.from(text).length * 0.12), lift: 0.032 / h }; // lift: 이름표 위로 띄우는 만큼(화면 크기 기준)
    this.speech = sp; this.root.add(sp);
  }
  unsay(id) {
    const sp = this.speech; if (!sp || (id !== undefined && sp.userData.id !== id)) return;
    sp.removeFromParent(); sp.material.map.dispose(); sp.material.dispose(); this.speech = null;
  }
  setBubble(icon) {
    this.bubbleIcon = icon || null;
    if (this.bubble) { this.root.remove(this.bubble); this.bubble.material.map.dispose(); this.bubble = null; }
    if (!icon) return;
    this.bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: bubbleTexture(icon), depthTest: false, transparent: true }));
    this.bubble.scale.set(0.5, 0.5, 1); this.bubble.position.y = 1.9; this.bubble.renderOrder = 11; this.root.add(this.bubble);
  }

  // 표정 4가지: base(기본), smile(웃음), wow(놀람), sulk(시무룩)
  setExpr(e, ms = 0) {
    this.expr = e; this.exprTimer = ms;
    this.eyes.visible = e === 'base'; this.happy.visible = e === 'smile';
    this.wow.visible = e === 'wow'; this.sulk.visible = e === 'sulk';
    this.smile.visible = e !== 'wow';
    this.smile.scale.set(e === 'smile' ? 1.3 : 1, e === 'sulk' ? -0.6 : 1, 1);
    this.smile.position.y = this.mouthY - (e === 'sulk' ? 0.01 : 0);
  }
  wave() { this.waveT = WAVE; }
  // 함께하는 동작: wave(손 흔들기), heart(머리 위로 하트 몽글몽글), jump(깡충 두 번), spin(제자리 빙글)
  emote(k) {
    if (k === 'wave') { this.wave(); this.setExpr('smile', 1200); }
    else if (k === 'heart') { this.setExpr('smile', 1600); this.heartT = 1.8; this.spawnHearts(); }
    else if (k === 'jump') { this.setExpr('wow', 700); this.jump(); this.hop2 = 0.6; }
    else if (k === 'hop') this.hopUp();
    else if (k === 'spin' && this.pose !== 'lie') { this.setExpr('smile', 1000); this.spinT = 0.9; }
  }
  spawnHearts() {
    if (!Snowman.heartTex) {
      const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
      x.fillStyle = '#ff6f91'; x.beginPath(); x.moveTo(32, 56); x.bezierCurveTo(4, 36, 6, 10, 22, 10); x.bezierCurveTo(28, 10, 32, 15, 32, 19); x.bezierCurveTo(32, 15, 36, 10, 42, 10); x.bezierCurveTo(58, 10, 60, 36, 32, 56); x.fill();
      x.fillStyle = 'rgba(255,255,255,.7)'; x.beginPath(); x.ellipse(22, 22, 5, 3.5, -0.6, 0, 7); x.fill();
      Snowman.heartTex = new THREE.CanvasTexture(c); Snowman.heartTex.colorSpace = THREE.SRGBColorSpace;
    }
    this.hearts = this.hearts || [];
    for (let i = 0; i < 6; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: Snowman.heartTex, transparent: true, depthWrite: false }));
      const side = i % 2 ? 1 : -1; s.userData = { t: -i * 0.15, x: side * (0.28 + Math.random() * 0.3), s: 0.2 + Math.random() * 0.12, ph: Math.random() * 6 };
      s.visible = false; this.root.add(s); this.hearts.push(s);
    }
  }
  throw() { this.throwT = 0.6; }
  // 쉬는 자세: 'sit' 앉기, 'lie' 눕기(눈을 감고 이불을 덮어요), null 일어나기
  setPose(p) {
    if (p === this.pose) return;
    this.pose = p; if (p) this.poseKind = p;
    if (p === 'lie') { this.setExpr('smile'); this.setBubble('💤'); this.spinT = 0; }
    else if (this.bubbleIcon === '💤') { this.setBubble(null); this.setExpr('base'); }
    if (p === 'lie' && !this.cover) { // 몸을 둥글게 덮는 조각보 이불
      const g = new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), gp = g.attributes.position, uv = g.attributes.uv;
      for (let i = 0; i < gp.count; i++) uv.setXY(i, 0.5 + gp.getX(i) * 0.4, 0.5 + gp.getZ(i) * 0.46); // 위에서 덮은 것처럼 네모 조각이 보이게
      this.cover = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: Snowman.quiltTex || null, roughness: 0.95 }));
      this.cover.position.set(0, 0, -0.16); this.root.add(this.cover);
    }
  }
  hopUp() { if (this.jumpT > 0) return false; this.hop2 = 0; this.jump(0.55); return true; } // 점프 한 번
  jump(d = 0.55) { this.jumpT = d; this.jumpD = d; }

  update(dt, moving) {
    this.time += dt;
    if (this.exprTimer > 0) { this.exprTimer -= dt * 1000; if (this.exprTimer <= 0) this.setExpr(this.pose === 'lie' ? 'smile' : 'base'); }
    // 걸을 때 위아래로 눌렸다 늘어나며 통통, 멈추면 한 번 출렁이고 좌우로 살짝 흔들림
    this.speed = lerp(this.speed, moving ? 1 : 0, Math.min(1, dt * 10));
    if (moving) { this.phase += dt * 11; this.wobble = 1; } else this.wobble = Math.max(0, this.wobble - dt * 1.6);
    { const n = Math.floor(this.phase / Math.PI); if (moving && n !== this.stepN && this.speed > 0.4 && !(this.jumpT > 0)) Snowman.onStep?.(this, n); this.stepN = n; } // 통 하고 내려앉는 순간 = 한 걸음
    const hop = Math.abs(Math.sin(this.phase)) * 0.13 * this.speed;
    const squash = 1 - Math.cos(this.phase * 2) * 0.06 * this.speed;
    const settle = Math.sin(this.time * 14) * 0.05 * this.wobble * (1 - this.speed);
    let jy = 0;
    if (this.jumpT > 0) { this.jumpT -= dt; const d = this.jumpD || 0.55, k = 1 - this.jumpT / d; jy = Math.sin(Math.PI * Math.min(1, k)) * d; }
    else if (this.hop2 > 0) { this.hop2 = 0; this.jump(0.4); } // 깡충: 한 번 더 작게
    this.bob.position.y = hop + jy;
    const sy = (squash + settle) * this.shrink, sxz = (1 + (1 - squash) * 0.5 - settle * 0.5) * this.shrink;
    this.bob.scale.set(sxz, sy, sxz);
    this.bob.rotation.z = (1 - this.speed) * Math.sin(this.time * 1.8) * 0.035;
    this.bob.rotation.x = this.speed * 0.08;
    this.head.rotation.x = this.expr === 'sulk' ? 0.25 : 0;
    this.tail.rotation.x = -this.speed * 0.6 - Math.sin(this.phase * 2) * 0.15 * this.speed;
    // 팔: 손 흔들기, 던지기
    this.armR.rotation.z = -1.05; this.armR.rotation.x = 0; this.armL.rotation.z = 1.05;
    this.armL.rotation.x = Math.sin(this.phase) * 0.4 * this.speed; this.armR.rotation.x = -Math.sin(this.phase) * 0.4 * this.speed;
    if (this.waveT > 0) { // 인사: 왼손은 편하게 내리고, 오른손을 머리 옆으로 번쩍 들어 좌우로 흔들어요
      this.waveT = Math.max(0, this.waveT - dt); const u = WAVE - this.waveT, e = Math.min(1, u / 0.22, this.waveT / 0.28), k = e * e * (3 - 2 * e);
      this.armR.rotation.z = lerp(-1.05, -0.5 + Math.sin(u * 12.5) * 0.34, k); this.armR.rotation.x *= 1 - k;
      this.armL.rotation.z = lerp(1.05, 2.35, k); this.armL.rotation.x *= 1 - k;
      this.bob.rotation.z += k * 0.07; // 흔드는 손 반대쪽으로 살짝 갸웃
    }
    if (this.throwT > 0) { this.throwT -= dt; const k = 1 - this.throwT / 0.6; this.armR.rotation.z = -1.05 - Math.sin(k * Math.PI) * 1.6; this.armR.rotation.x = -Math.sin(k * Math.PI) * 1.2; }
    if (this.stick && !(this.waveT > 0)) { this.armR.rotation.set(1.2 - this.stick.lift * 0.35, 0, -0.3); } // 꼬치를 앞으로 내민 손
    // 앉기·눕기: 자세로 부드럽게 넘어감
    const pk = this.poseK = this.pose ? Math.min(1, this.poseK + dt * 3) : Math.max(0, this.poseK - dt * 4), lie = this.poseKind === 'lie';
    const lk = lie ? pk * pk * (3 - 2 * pk) : 0, sk = lie ? 0 : pk * pk * (3 - 2 * pk);
    this.feet.forEach((f, i) => { f.position.set((i ? 1 : -1) * (0.12 + sk * 0.01), 0.035 + sk * 0.06, 0.12 + sk * 0.19); f.rotation.x = -sk * 0.9; });
    if (pk > 0) {
      this.bob.rotation.x = lerp(this.bob.rotation.x, lie ? -Math.PI / 2 : -0.1, lie ? lk : sk) + this.tilt * pk;
      this.bob.rotation.z *= 1 - pk * 0.8;
      this.bob.position.y += lk * 0.3;
      if (lie) { const br = Math.sin(this.time * 1.7) * 0.02 * lk; this.bob.scale.z *= 1 + br; if (!(this.waveT > 0)) this.armL.rotation.z = lerp(this.armL.rotation.z, 0.75, lk); if (!(this.waveT > 0)) this.armR.rotation.z = lerp(this.armR.rotation.z, -0.75, lk); }
    }
    if (this.cover) { this.cover.visible = lk > 0.5; const c = Math.max(0.01, (lk - 0.5) * 2), br = 1 + Math.sin(this.time * 1.7) * 0.02; this.cover.scale.set(0.4, 0.64 * c * br, 0.46); }
    this.shade.visible = pk < 0.3;
    if (this.label) this.label.position.set(0, 1.5 - lk * 0.28, -lk * 0.7);
    if (this.bubble) this.bubble.position.set(0, 1.9 - lk * 0.22 + Math.sin(this.time * 3) * 0.04, -lk * 0.7);
    if (this.speech) { // 말풍선: 톡 커지며 나왔다가 끝에 스르르
      const u = this.speech.userData; u.t += dt;
      const sc = Math.min(1, u.t * 8), a = Math.min(1, (u.life - u.t) * 2);
      this.speech.center.set(0.5, this.bubble ? 0 : -u.lift); // 이름표 바로 위(장소 말풍선이 있으면 그 위)
      this.speech.position.set(0, (this.bubble ? 2.2 : 1.5) - lk * 0.28, -lk * 0.7); this.speech.material.opacity = Math.max(0, a);
      this.speech.scale.x = this.speech.scale.y * (this.speech.material.map.image.width / this.speech.material.map.image.height) * (0.6 + 0.4 * sc);
      if (u.t >= u.life) this.unsay();
    }
    // 하트: 머리 위로 몽글몽글 떠올라 흔들리며 사라져요
    if (this.hearts?.length) for (const h of [...this.hearts]) {
      const u = h.userData; u.t += dt; if (u.t < 0) continue; h.visible = true;
      const k = u.t / 1.4; h.position.set(u.x * (1 + k * 0.4) + Math.sin(u.t * 5 + u.ph) * 0.07, 0.95 + k * 1.05, 0.2);
      const sc = u.s * Math.min(1, u.t * 6) * (1 + Math.sin(u.t * 9) * 0.06); h.scale.set(sc, sc, 1); h.material.opacity = Math.max(0, 1 - k * k);
      if (k >= 1) { h.removeFromParent(); h.material.dispose(); this.hearts.splice(this.hearts.indexOf(h), 1); }
    }
    let spin = 0; if (this.spinT > 0) { this.spinT = Math.max(0, this.spinT - dt); const k = 1 - this.spinT / 0.9; spin = (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2) * Math.PI * 2; }
    this.root.position.copy(this.pos);
    this.root.rotation.y = this.heading + spin;
  }
  dispose() { this.root.removeFromParent(); }
}

// 2D 그림(사진으로 저장할 때)
export function drawSnowman2D(ctx, cx, cy, s, color, hat) {
  const hex = COLORS[color].hex;
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s);
  ctx.strokeStyle = '#6b4a32'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-40, 40); ctx.lineTo(-80, 10); ctx.moveTo(-72, 16); ctx.lineTo(-78, -2); ctx.moveTo(40, 40); ctx.lineTo(80, 10); ctx.moveTo(72, 16); ctx.lineTo(78, -2); ctx.stroke();
  ctx.fillStyle = '#fbfcff'; ctx.strokeStyle = '#d4d8e4'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(0, 60, 50, 42, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, -30, 56, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#1b1d2a'; for (const x of [-18, 18]) { ctx.beginPath(); ctx.ellipse(x, -32, 5, 8, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.beginPath(); ctx.arc(0, 52, 3.5, 0, 7); ctx.arc(0, 70, 3.5, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,159,176,.6)'; for (const x of [-34, 34]) { ctx.beginPath(); ctx.ellipse(x, -14, 9, 6, 0, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#f28c28'; ctx.beginPath(); ctx.moveTo(-3, -22); ctx.lineTo(18, -16); ctx.lineTo(-3, -11); ctx.fill();
  ctx.strokeStyle = '#1b1d2a'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, -8, 8, 0.2, Math.PI - 0.2); ctx.stroke();
  ctx.fillStyle = hex; ctx.beginPath(); ctx.roundRect(-48, 16, 96, 16, 8); ctx.fill(); ctx.beginPath(); ctx.roundRect(18, 22, 16, 38, 6); ctx.fill();
  if (hat === 0) { ctx.beginPath(); ctx.moveTo(-52, -48); ctx.quadraticCurveTo(0, -140, 52, -48); ctx.fill(); ctx.beginPath(); ctx.roundRect(-56, -58, 112, 16, 8); ctx.fill(); ctx.beginPath(); ctx.arc(0, -102, 12, 0, 7); ctx.fill(); }
  else if (hat === 1) { ctx.strokeStyle = hex; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, -30, 58, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke(); for (const x of [-56, 56]) { ctx.beginPath(); ctx.arc(x, -26, 15, 0, 7); ctx.fill(); } }
  else { ctx.beginPath(); ctx.moveTo(-50, -56); ctx.quadraticCurveTo(-12, -130, 42, -116); ctx.lineTo(50, -56); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(-56, -62, 112, 16, 8); ctx.fill(); ctx.beginPath(); ctx.arc(44, -116, 10, 0, 7); ctx.fill(); }
  ctx.restore();
}
