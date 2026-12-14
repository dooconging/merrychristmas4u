// 🥠 포춘쿠키 카드: 위에는 오늘의 메시지, 가운데는 메시지 주제에 어울리는 3D 오브제, 아래에는 소복소복 로고.
// 오브제는 주제 10가지(쉼·소원·행운·나·관계·사랑·선택·돈·일상·웃음)마다 하나씩, 주인공 하나만 또렷하게.
// 매끈한 유광 재질(클리어코트) + 부드러운 실내 반사광 + 바닥의 옅은 그림자로 말랑한 3D 아이콘 느낌을 내요.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// 주제별 카드 바탕(브랜드 Snow White에서 주제 빛깔로 은은하게)
export const THEMES = [
  { name: '쉼', tint: '#dfe3ff' }, { name: '소원', tint: '#d3dbff' }, { name: '행운', tint: '#d7f1e4' },
  { name: '나', tint: '#ffe3ec' }, { name: '관계', tint: '#ffe9d9' }, { name: '사랑', tint: '#ffdde8' },
  { name: '선택', tint: '#dbeeff' }, { name: '돈', tint: '#fff1cc' }, { name: '일상', tint: '#ffead6' }, { name: '웃음', tint: '#efe3ff' },
];

const C = { blue: 0x435cf5, soft: 0xa7b6ff, navy: 0x151a35, gold: 0xffc94d, pink: 0xff8fb1, green: 0x3fcf7e, wood: 0xc68a55 };
// 유광(클리어코트) 재질 / 보송한 무광 재질
const gloss = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.32, metalness: 0, clearcoat: 0.8, clearcoatRoughness: 0.18, ...o });
const matte = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.75, metalness: 0, sheen: 0.6, sheenColor: new THREE.Color(0xdfe6ff), sheenRoughness: 0.6, ...o });
const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); return m; };
const sph = (r, w = 40, h = 28) => new THREE.SphereGeometry(r, w, h);
const rbox = (w, h, d, r = 0.06) => new RoundedBoxGeometry(w, h, d, 5, r);
const ext = (shape, depth, bevel = 0.05, seg = 6) => { const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.9, bevelSegments: seg, curveSegments: 32 }); g.center(); return g; };
const lathe = (pts, seg = 64) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
const tube = (pts, r, seg = 48) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z))), seg, r, 12, false);

function starShape(r = 0.3, ri = 0.15) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + Math.PI / 2, rr = i % 2 ? ri : r; const x = Math.cos(a) * rr, y = Math.sin(a) * rr; if (i) s.lineTo(x, y); else s.moveTo(x, y); }
  s.closePath(); return s;
}
function heartShape(k = 1) {
  const s = new THREE.Shape();
  s.moveTo(0, -0.36 * k); s.bezierCurveTo(0.12 * k, -0.24 * k, 0.5 * k, 0, 0.5 * k, 0.24 * k); s.bezierCurveTo(0.5 * k, 0.5 * k, 0.14 * k, 0.56 * k, 0, 0.3 * k);
  s.bezierCurveTo(-0.14 * k, 0.56 * k, -0.5 * k, 0.5 * k, -0.5 * k, 0.24 * k); s.bezierCurveTo(-0.5 * k, 0, -0.12 * k, -0.24 * k, 0, -0.36 * k);
  return s;
}
// 초승달: 큰 원에서 비껴 놓은 작은 원을 뺀 모양
function crescentShape(R, r, dx, dy, n = 120) {
  const out = [], inn = [], a0 = Math.atan2(-dy, -dx);
  for (let i = 0; i <= n; i++) { const t = a0 - Math.PI + i / n * Math.PI * 2, x = Math.cos(t) * R, y = Math.sin(t) * R; if (Math.hypot(x - dx, y - dy) > r) out.push([x, y]); }
  for (let i = 0; i <= n; i++) { const t = a0 - Math.PI + i / n * Math.PI * 2, x = dx + Math.cos(t) * r, y = dy + Math.sin(t) * r; if (Math.hypot(x, y) < R) inn.push([x, y]); }
  const last = out[out.length - 1];
  if (Math.hypot(inn[0][0] - last[0], inn[0][1] - last[1]) > Math.hypot(inn[inn.length - 1][0] - last[0], inn[inn.length - 1][1] - last[1])) inn.reverse();
  const s = new THREE.Shape(); out.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); inn.forEach(([x, y]) => s.lineTo(x, y)); s.closePath(); return s;
}
// 둥실(애니메이션 목록에 들어감). 위치를 먼저 정한 뒤 불러요.
const floaty = (o, amp = 0.04, sp = 1.5, ph = 0) => { const y0 = o.position.y, prev = o.userData.anim; o.userData.anim = (t) => { prev?.(t); o.position.y = y0 + Math.sin(t * sp + ph) * amp; }; return o; };
// 김: 말랑한 방울이 피어올라 사라짐
function steam(x, y, z, n = 3, s = 1) {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const p = mesh(sph(0.065 * s, 20, 14), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.9, transparent: true, opacity: 0.8 })); g.add(p);
    p.userData.anim = (t) => { const k = (t * 0.4 + i / n) % 1; p.position.set(x + Math.sin(k * 5 + i * 2) * 0.06, y + k * 0.6, z); p.scale.setScalar(0.6 + k); p.material.opacity = 0.75 * Math.sin(k * Math.PI); };
  }
  return g;
}
const tinyStar = (x, y, z, s = 1, color = C.gold) => {
  const m = mesh(ext(starShape(0.085 * s, 0.04 * s), 0.02, 0.02, 3), gloss(color, { emissive: color, emissiveIntensity: 0.35 }), x, y, z);
  m.userData.anim = (t) => { m.rotation.z = Math.sin(t * 1.3 + x * 3) * 0.3; m.scale.setScalar(0.85 + 0.15 * Math.sin(t * 2.2 + y * 5)); };
  return m;
};

// ── 주제 10가지(바닥 y=0, 높이 약 1.7)
const BUILD = [
  // 0 쉼·걱정: 몽글몽글 구름 베개에 기대 새근새근 잠든 초승달
  () => {
    const g = new THREE.Group();
    const cm = matte(0xffffff, { sheenColor: new THREE.Color(0xc9d3ff) });
    for (const [x, y, z, r] of [[0, 0.42, 0, 0.42], [-0.5, 0.34, 0.06, 0.32], [0.52, 0.35, 0.04, 0.34], [-0.2, 0.68, -0.06, 0.34], [0.24, 0.7, -0.04, 0.36], [-0.82, 0.26, 0.1, 0.2], [0.84, 0.26, 0.1, 0.21]]) g.add(mesh(sph(r), cm, x, y, z));
    const base = mesh(new THREE.CapsuleGeometry(0.28, 1.5, 12, 32), cm, 0, 0.28, 0.02); base.rotation.z = Math.PI / 2; g.add(base);
    const moon = new THREE.Group(); moon.position.set(0.12, 1.06, 0.12); moon.rotation.z = -0.35; moon.scale.setScalar(0.9); g.add(floaty(moon, 0.035, 1.1));
    moon.add(mesh(ext(crescentShape(0.5, 0.42, 0.26, 0.12), 0.18, 0.09, 8), gloss(C.gold, { emissive: 0xffb400, emissiveIntensity: 0.12, roughness: 0.28 })));
    const eye = mesh(new THREE.TorusGeometry(0.06, 0.017, 10, 24, Math.PI), gloss(C.navy, { clearcoat: 0 }), -0.27, -0.02, 0.2); eye.rotation.z = Math.PI + 0.35; moon.add(eye);
    moon.add(mesh(sph(0.045, 16, 12), gloss(C.pink, { roughness: 0.5 }), -0.21, -0.14, 0.19));
    // 수면 모자(초승달 위쪽 뿔에)
    const cap = new THREE.Group(); cap.position.set(-0.08, 0.42, 0); cap.rotation.z = 0.55; moon.add(cap);
    cap.add(mesh(new THREE.ConeGeometry(0.17, 0.42, 40), gloss(C.blue), 0, 0.2, 0));
    const brim = mesh(new THREE.TorusGeometry(0.16, 0.05, 16, 40), matte(0xffffff)); brim.rotation.x = Math.PI / 2; cap.add(brim);
    cap.add(mesh(sph(0.07, 20, 14), matte(0xffffff), 0, 0.43, 0));
    g.add(tinyStar(-0.75, 1.25, 0.1, 1.1), tinyStar(0.85, 1.55, -0.1, 0.8));
    return g;
  },
  // 1 소원: 별이 소복이 담긴 유리병(코르크 마개 · 리본 · 이름표)
  () => {
    const g = new THREE.Group();
    const glass = new THREE.MeshPhysicalMaterial({ color: 0xeef3ff, roughness: 0.05, transmission: 1, thickness: 0.25, ior: 1.35, clearcoat: 1, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false });
    const jar = mesh(lathe([[0, 0], [0.4, 0.01], [0.5, 0.1], [0.53, 0.28], [0.53, 0.86], [0.47, 1.02], [0.33, 1.1], [0.32, 1.2], [0.37, 1.22], [0.37, 1.28], [0.31, 1.29]]), glass); jar.renderOrder = 2; g.add(jar);
    const sm = gloss(C.gold, { emissive: 0xffb000, emissiveIntensity: 0.45 }), sg = ext(starShape(0.14, 0.065), 0.05, 0.035, 4);
    [[-0.22, 0.18, 0.12], [0.18, 0.17, -0.05], [0.02, 0.2, 0.25], [-0.05, 0.36, -0.15], [0.24, 0.38, 0.14], [-0.25, 0.42, 0.0], [0.05, 0.52, 0.1], [-0.12, 0.62, 0.2], [0.18, 0.66, -0.12]].forEach(([x, y, z], i) => { const s = mesh(sg, sm, x, y, z); s.rotation.set(0.5 * i, 0.9 * i, 0.4 * i); g.add(s); });
    const glow = new THREE.PointLight(0xffd27a, 1.6, 2.2); glow.position.set(0, 0.45, 0); g.add(glow);
    g.add(mesh(lathe([[0, 1.2], [0.3, 1.2], [0.33, 1.3], [0.35, 1.44], [0.32, 1.48], [0, 1.49]], 40), gloss(C.wood, { roughness: 0.7, clearcoat: 0.1 })));
    const rib = gloss(C.blue); const band = mesh(new THREE.TorusGeometry(0.335, 0.03, 12, 48), rib, 0, 1.15, 0); band.rotation.x = Math.PI / 2; g.add(band);
    for (const s of [-1, 1]) { const loop = mesh(new THREE.TorusGeometry(0.08, 0.026, 12, 24), rib, s * 0.09, 1.17, 0.33); loop.scale.set(1.3, 0.8, 0.6); loop.rotation.z = s * 0.3; g.add(loop); }
    g.add(mesh(sph(0.04, 16, 12), rib, 0, 1.16, 0.34));
    const tag = mesh(rbox(0.26, 0.18, 0.025, 0.02), matte(0xffffff), 0.3, 0.9, 0.48); tag.rotation.set(0.1, -0.3, -0.2); g.add(tag);
    tag.add(mesh(ext(heartShape(0.12), 0.01, 0.008, 2), gloss(C.pink), 0, 0, 0.02));
    g.add(mesh(tube([[0.1, 1.13, 0.36], [0.2, 1.05, 0.44], [0.27, 0.98, 0.48]], 0.006, 12), matte(0x8a95b8)));
    return g;
  },
  // 2 행운: 반들반들한 네잎클로버 하나
  () => {
    const g = new THREE.Group(), cl = new THREE.Group(); cl.position.set(0, 1.0, 0); cl.rotation.set(-0.45, 0.25, 0.12); g.add(floaty(cl, 0.04, 1.4));
    const leafM = gloss(C.green, { roughness: 0.3 }), vein = gloss(0x8be6b2, { roughness: 0.4 });
    const lg = ext(heartShape(1), 0.08, 0.07, 8);
    for (let i = 0; i < 4; i++) {
      const p = new THREE.Group(); p.rotation.z = i * Math.PI / 2 + Math.PI / 4; cl.add(p);
      const leaf = mesh(lg, leafM, 0, -0.3, 0); leaf.rotation.z = Math.PI; leaf.scale.setScalar(0.62); p.add(leaf);
      p.add(mesh(rbox(0.025, 0.36, 0.02, 0.01), vein, 0, -0.27, 0.075));
    }
    cl.add(mesh(sph(0.07, 20, 14), gloss(0x2fae66), 0, 0, 0.05));
    g.add(mesh(tube([[0, 1.0, -0.05], [0.04, 0.7, 0.05], [0.16, 0.38, 0.12], [0.3, 0.12, 0.08]], 0.035), gloss(0x2fae66)));
    return g;
  },
  // 3 나: 하트 장식이 달린 동그란 손거울
  () => {
    const g = new THREE.Group(), mir = new THREE.Group(); mir.position.set(0, 1.02, 0); mir.rotation.set(0.05, -0.3, -0.2); mir.scale.setScalar(0.86); g.add(floaty(mir, 0.03, 1.3));
    const frame = gloss(C.soft, { roughness: 0.25 });
    mir.add(mesh(new THREE.TorusGeometry(0.5, 0.09, 28, 80), frame));
    const back = mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.06, 64), frame, 0, 0, -0.04); back.rotation.x = Math.PI / 2; mir.add(back);
    mir.add(mesh(new THREE.CircleGeometry(0.46, 64), new THREE.MeshPhysicalMaterial({ color: 0xdfe7ff, metalness: 1, roughness: 0.06, clearcoat: 1 }), 0, 0, 0));
    for (const [x, w] of [[-0.18, 0.09], [-0.04, 0.04]]) { const sh = mesh(new THREE.PlaneGeometry(w, 0.55), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 }), x, 0.05, 0.01); sh.rotation.z = -0.6; mir.add(sh); }
    mir.add(mesh(lathe([[0, 0], [0.07, 0.02], [0.075, 0.3], [0.1, 0.42], [0.11, 0.5], [0, 0.56]], 40), frame, 0, -1.08, 0));
    mir.add(mesh(ext(heartShape(0.42), 0.06, 0.05, 6), gloss(C.pink, { roughness: 0.25 }), 0, 0.6, 0.03));
    g.add(tinyStar(0.62, 1.55, 0.1, 1, 0xffffff));
    return g;
  },
  // 4 관계: 짠! 마주 기댄 머그잔 두 개
  () => {
    const g = new THREE.Group();
    const mug = (x, col, tilt, accent) => {
      const m = new THREE.Group(); m.position.set(x, 0, 0); m.rotation.set(0, x < 0 ? 0.35 : -0.35, tilt); g.add(m);
      const mat = gloss(col, { roughness: 0.22 });
      m.add(mesh(lathe([[0, 0], [0.27, 0], [0.31, 0.04], [0.33, 0.7], [0.3, 0.72], [0.28, 0.12], [0, 0.12]]), mat));
      const cof = mesh(new THREE.CircleGeometry(0.29, 48), gloss(0x6b3d22, { roughness: 0.2 }), 0, 0.6, 0); cof.rotation.x = -Math.PI / 2; m.add(cof);
      const hd = mesh(new THREE.TorusGeometry(0.15, 0.045, 16, 32, Math.PI * 1.25), mat, x < 0 ? -0.33 : 0.33, 0.38, 0); hd.rotation.z = x < 0 ? Math.PI * 0.375 : -Math.PI * 0.625; m.add(hd);
      const band = mesh(new THREE.TorusGeometry(0.325, 0.025, 10, 48), gloss(accent), 0, 0.2, 0); band.rotation.x = Math.PI / 2; m.add(band);
    };
    mug(-0.36, C.blue, 0.14, C.soft); mug(0.36, 0xffffff, -0.14, C.blue);
    g.add(steam(-0.42, 0.85, 0), steam(0.42, 0.85, 0));
    g.add(floaty(mesh(ext(heartShape(0.42), 0.06, 0.05, 6), gloss(C.pink), 0, 1.5, 0.1), 0.05, 1.6));
    return g;
  },
  // 5 사랑: 하트 봉인이 붙은 연분홍 편지
  () => {
    const g = new THREE.Group(), env = new THREE.Group(); env.position.set(0, 0.92, 0); env.rotation.set(-0.12, -0.35, 0.12); g.add(floaty(env, 0.04, 1.3));
    const paper = matte(0xffe6ee, { sheenColor: new THREE.Color(0xffffff) });
    env.add(mesh(rbox(1.3, 0.86, 0.08, 0.04), paper));
    const flap = new THREE.Shape(); flap.moveTo(-0.63, 0.41); flap.lineTo(0.63, 0.41); flap.quadraticCurveTo(0.05, -0.06, 0, -0.08); flap.quadraticCurveTo(-0.05, -0.06, -0.63, 0.41);
    env.add(mesh(ext(flap, 0.02, 0.015, 3), matte(0xffd3e0), 0, 0.16, 0.055));
    env.add(mesh(rbox(1.1, 0.5, 0.02, 0.01), matte(0xffffff), 0, 0.33, -0.02));
    for (let i = 0; i < 2; i++) env.add(mesh(rbox(0.6 - i * 0.2, 0.025, 0.01, 0.005), matte(0xd9def0), -0.1, 0.46 - i * 0.07, -0.005));
    env.add(mesh(ext(heartShape(0.5), 0.07, 0.06, 8), gloss(0xff5c8a, { roughness: 0.2 }), 0, 0.02, 0.1));
    g.add(floaty(mesh(ext(heartShape(0.3), 0.05, 0.04, 6), gloss(C.pink), 0.72, 1.62, 0.1), 0.06, 1.8, 1));
    return g;
  },
  // 6 선택·성장: 갈림길 이정표(눈 모자) 옆에 돋아난 새싹
  () => {
    const g = new THREE.Group();
    g.add(mesh(rbox(0.13, 1.6, 0.13, 0.04), gloss(0xb9794a, { roughness: 0.55, clearcoat: 0.3 }), -0.1, 0.8, 0));
    const snowM = matte(0xffffff); const cap = mesh(sph(0.12, 24, 16), snowM, -0.1, 1.62, 0); cap.scale.set(1.2, 0.55, 1.2); g.add(cap);
    const arrow = (y, dir, col, rot) => {
      const s = new THREE.Shape(); s.moveTo(-0.32, -0.11); s.lineTo(0.22, -0.11); s.lineTo(0.36, 0); s.lineTo(0.22, 0.11); s.lineTo(-0.32, 0.11); s.closePath();
      const a = mesh(ext(s, 0.06, 0.035, 5), gloss(col, { roughness: 0.25 }), -0.1 + dir * 0.28, y, 0.09); a.scale.x = dir; a.rotation.z = rot; g.add(a);
      const ln = mesh(rbox(0.3, 0.025, 0.01, 0.005), matte(0xffffff), -0.1 + dir * 0.25, y, 0.155); ln.rotation.z = rot; g.add(ln);
    };
    arrow(1.32, 1, C.blue, 0.06); arrow(1.0, -1, C.soft, -0.05);
    const mound = mesh(sph(0.42, 32, 16), snowM, -0.05, 0, 0); mound.scale.set(1.25, 0.3, 1.1); g.add(mound);
    const sp = new THREE.Group(); sp.position.set(0.42, 0.06, 0.25); g.add(sp);
    sp.add(mesh(tube([[0, 0, 0], [0.02, 0.15, 0], [0, 0.3, 0]], 0.022, 12), gloss(0x2fae66)));
    for (const s of [-1, 1]) { const l = mesh(ext(heartShape(0.32), 0.02, 0.02, 3), gloss(C.green), s * 0.1, 0.34, 0); l.rotation.z = s * -1.2 + Math.PI; sp.add(l); }
    sp.userData.anim = (t) => { sp.rotation.z = Math.sin(t * 1.5) * 0.08; };
    return g;
  },
  // 7 돈: 동전이 쏙 들어가는 반들반들 돼지 저금통
  () => {
    const g = new THREE.Group(), pk = gloss(0xffa3c0, { roughness: 0.25 }), ink = gloss(C.navy, { clearcoat: 0 });
    const pig = new THREE.Group(); pig.position.set(0, 0.62, 0); pig.rotation.y = -0.5; g.add(pig);
    const body = mesh(sph(0.55), pk); body.scale.set(1.15, 0.95, 1); pig.add(body);
    const snout = mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.16, 40), pk, 0, -0.02, 0.55); snout.rotation.x = Math.PI / 2; pig.add(snout);
    pig.add(mesh(new THREE.CircleGeometry(0.15, 32), gloss(0xff8fb1), 0, -0.02, 0.632));
    for (const s of [-1, 1]) {
      pig.add(mesh(sph(0.03, 12, 8), ink, s * 0.055, -0.02, 0.635));
      pig.add(mesh(sph(0.045, 16, 12), ink, s * 0.19, 0.17, 0.48));
      pig.add(mesh(sph(0.05, 16, 12), gloss(0xff7aa2, { roughness: 0.5 }), s * 0.3, 0.0, 0.44));
      const ear = mesh(new THREE.ConeGeometry(0.11, 0.2, 24), pk, s * 0.27, 0.48, 0.12); ear.rotation.set(0.3, 0, -s * 0.35); pig.add(ear);
      for (const fz of [-1, 1]) pig.add(mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.22, 24), pk, s * 0.3, -0.48, fz * 0.24));
    }
    pig.add(mesh(tube([[0, 0.05, -0.55], [0.06, 0.1, -0.66], [-0.02, 0.17, -0.68], [0.03, 0.2, -0.62]], 0.022, 24), pk));
    pig.add(mesh(rbox(0.3, 0.05, 0.07, 0.02), ink, 0, 0.52, 0));
    const coin = new THREE.Group(); g.add(coin);
    const cm = new THREE.MeshPhysicalMaterial({ color: 0xffcc4d, metalness: 0.85, roughness: 0.22, clearcoat: 0.6 });
    const disc = mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 48), cm); disc.rotation.x = Math.PI / 2; coin.add(disc);
    coin.add(mesh(new THREE.TorusGeometry(0.13, 0.012, 8, 40), cm, 0, 0, 0.028));
    coin.userData.anim = (t) => { const k = (t * 0.45) % 1; coin.position.set(0, 1.72 - Math.min(1, k * 1.25) * 0.55, 0); coin.rotation.set(0, -0.5 + Math.sin(t * 2) * 0.2, 0); coin.visible = k < 0.88; coin.scale.setScalar(k > 0.75 ? Math.max(0.01, 1 - (k - 0.75) * 6) : 1); };
    return g;
  },
  // 8 일상: 따뜻한 라테 한 잔과 갓 구운 크루아상
  () => {
    const g = new THREE.Group(), cer = gloss(0xffffff, { roughness: 0.15 });
    const cup = new THREE.Group(); cup.position.set(0.25, 0, 0); g.add(cup);
    cup.add(mesh(lathe([[0, 0], [0.55, 0], [0.62, 0.04], [0.6, 0.07], [0.3, 0.06], [0, 0.07]]), cer));
    cup.add(mesh(lathe([[0, 0.07], [0.24, 0.07], [0.3, 0.12], [0.37, 0.48], [0.39, 0.56], [0.36, 0.57], [0.34, 0.5], [0, 0.5]]), cer));
    const band = mesh(new THREE.TorusGeometry(0.345, 0.03, 10, 48), gloss(C.blue), 0, 0.28, 0); band.rotation.x = Math.PI / 2; cup.add(band);
    const lat = mesh(new THREE.CircleGeometry(0.35, 48), gloss(0xc58a5a, { roughness: 0.2 }), 0, 0.5, 0); lat.rotation.x = -Math.PI / 2; cup.add(lat);
    const art = mesh(new THREE.ShapeGeometry(heartShape(0.4), 24), matte(0xfff3e2), 0, 0.505, 0.02); art.rotation.x = -Math.PI / 2; cup.add(art);
    const hd = mesh(new THREE.TorusGeometry(0.13, 0.04, 14, 28, Math.PI * 1.25), cer, 0.39, 0.32, 0); hd.rotation.z = -Math.PI * 0.625; cup.add(hd);
    cup.add(steam(0, 0.62, 0, 3, 1.2));
    // 크루아상: 가운데가 통통하고 끝으로 갈수록 가늘어지는 마디를 초승달처럼
    const cr = new THREE.Group(); cr.position.set(-0.55, 0.17, 0.42); cr.rotation.set(0, 0.6, 0); g.add(cr);
    const dough = gloss(0xe0a15f, { roughness: 0.45, clearcoat: 0.5 });
    const N = 7;
    for (let i = 0; i < N; i++) { const u = i / (N - 1) - 0.5, a = u * 2.2, r = 0.2 * (1 - Math.abs(u) * 1.1) + 0.05; const s = mesh(sph(1, 32, 20), dough, Math.sin(a) * 0.42, 0, -Math.cos(a) * 0.42 + 0.42); s.scale.set(r * 0.85, r, r * 1.05); s.rotation.y = a; cr.add(s); }
    return g;
  },
  // 9 웃음: 톡 접힌 포춘쿠키와 삐죽 나온 쪽지
  () => {
    const g = new THREE.Group(), ck = new THREE.Group(); ck.position.set(0, 0.88, 0); ck.rotation.set(0.25, 0.0, -0.06); ck.scale.setScalar(1.25); g.add(floaty(ck, 0.04, 1.4));
    // 통통한 두 볼이 가운데 깊은 주름에서 만나고, 바깥 끝은 뒤로 오므라든 모양. 주름 사이로 쪽지가 삐죽.
    const dough = gloss(0xeab15c, { roughness: 0.36, clearcoat: 0.65 });
    const lobe = new THREE.SphereGeometry(1, 64, 40), lp = lobe.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < lp.count; i++) { // 바깥쪽(+x)으로 갈수록 가늘어지게
      v.fromBufferAttribute(lp, i); const t = (v.x + 1) / 2, k = 1 - 0.68 * t * t;
      lp.setXYZ(i, v.x, v.y * k, v.z * k);
    }
    lobe.computeVertexNormals();
    for (const sd of [-1, 1]) {
      const l = mesh(lobe, dough, sd * 0.33, 0, 0); l.scale.set(sd * 0.46, 0.34, 0.33); l.rotation.set(0, sd * 0.5, sd * -0.45); ck.add(l);
    }
    ck.add(mesh(sph(0.12, 24, 16), dough, 0, -0.12, 0.08));
    const slip = mesh(rbox(0.58, 0.12, 0.01, 0.005), matte(0xffffff), 0.2, -0.08, 0.3); slip.rotation.set(0.1, 0.35, -0.3); ck.add(slip);
    for (let i = 0; i < 3; i++) slip.add(mesh(sph(0.014, 10, 8), gloss(C.blue), 0.08 + i * 0.055, 0, 0.008));
    g.add(tinyStar(-0.7, 1.4, 0.1, 1.1), tinyStar(0.75, 1.5, -0.1, 0.8));
    return g;
  },
];

// 바닥에 번지는 옅은 그림자
let shadowTex = null;
function contactShadow() {
  if (!shadowTex) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    const gr = x.createRadialGradient(64, 64, 4, 64, 64, 64); gr.addColorStop(0, 'rgba(21,26,53,.32)'); gr.addColorStop(0.55, 'rgba(21,26,53,.12)'); gr.addColorStop(1, 'rgba(21,26,53,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 128, 128); shadowTex = new THREE.CanvasTexture(c);
  }
  const m = mesh(new THREE.PlaneGeometry(2.4, 1.3), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }), 0, 0.002, 0); m.rotation.x = -Math.PI / 2; return m;
}

// ── 작은 3D 무대(카드 하나에 하나). 저장할 때 바로 읽을 수 있게 preserveDrawingBuffer.
let R = null;
function stage() {
  if (R) return R;
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(360, 300, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 360 / 300, 0.1, 40);
  cam.position.set(0, 1.75, 5.6); cam.lookAt(0, 0.82, 0);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.9;
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd8defa, 0.6));
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(2.5, 5, 4); scene.add(key);
  const rim = new THREE.DirectionalLight(0xa7b6ff, 0.9); rim.position.set(-4, 2.5, -3); scene.add(rim);
  R = { canvas, renderer, scene, cam, root: null, raf: 0 };
  return R;
}

// 카드 안 그림을 그 주제로 바꾸고 살랑살랑 돌기 시작. 반환: 멈추는 함수
export function mountArt(host, theme, seed = 0) {
  const S = stage();
  if (S.root) { S.scene.remove(S.root); S.root.traverse((o) => { o.geometry?.dispose?.(); if (o.material && o.material.map !== shadowTex) o.material.dispose?.(); }); }
  const root = new THREE.Group(); root.add(contactShadow()); root.add(BUILD[theme % 10]()); S.root = root; S.scene.add(root);
  const anims = []; root.traverse((o) => o.userData.anim && anims.push(o));
  host.appendChild(S.canvas);
  const base = ((seed % 100) / 100 - 0.5) * 0.4, t0 = performance.now();
  cancelAnimationFrame(S.raf);
  const frame = () => {
    if (!S.canvas.isConnected) return;
    const t = (performance.now() - t0) / 1000;
    root.rotation.y = base + Math.sin(t * 0.55) * 0.32;
    for (const o of anims) o.userData.anim(t);
    S.renderer.render(S.scene, S.cam); S.raf = requestAnimationFrame(frame);
  };
  frame();
  return () => cancelAnimationFrame(S.raf);
}
// 저장용: 지금 그림을 정면에 가깝게 한 번 그려서 돌려줌
export function snapArt() {
  const S = stage(); if (!S.root) return null;
  const r = S.root.rotation.y; S.root.rotation.y *= 0.4; S.renderer.render(S.scene, S.cam); S.root.rotation.y = r;
  return S.canvas;
}
