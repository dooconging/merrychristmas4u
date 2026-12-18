// 🐟 물고기 도감: 얼음 낚시로 만난 것들을 생김새별로 모아 둬요(이 기기에만 저장).
// 못 만난 것은 그림자만 보이고, 누르면 3D 모형이 폴짝 돌며 나와요. 끌면 이리저리 돌려 볼 수 있어요.
import * as THREE from 'three';
import { FISH } from '../shared/rules.js';
import { makeCatch } from './rinkScene.js';
import { openModal, closeModal, modalOpen } from './ui.js';
import { sfx } from './sound.js';
import { G, esc } from './game.js';

const LOG_KEY = 'sobok-fish';
// 기록: { count, best: {name, cm}, kinds: [이름], dex: { 이름: { n, best, first, last } } }
export function loadLog() {
  let l = {}; try { l = JSON.parse(localStorage.getItem(LOG_KEY) || '{}') || {}; } catch {}
  l = { count: 0, best: null, kinds: [], dex: {}, ...l };
  for (const name of l.kinds) if (!l.dex[name]) l.dex[name] = { n: 1, best: l.best?.name === name ? l.best.cm : 0, first: 0, last: 0 }; // 도감이 생기기 전 기록
  return l;
}
const saveLog = (l) => { try { localStorage.setItem(LOG_KEY, JSON.stringify(l)); } catch {} };

// 한 마리 낚았을 때: 기록을 고치고 { log, isNew, isBest, kindBest }
export function recordCatch(F, cm) {
  const log = loadLog(), now = Date.now();
  log.count++;
  const isNew = !log.dex[F.name];
  if (!log.kinds.includes(F.name)) log.kinds.push(F.name);
  const e = log.dex[F.name] || (log.dex[F.name] = { n: 0, best: 0, first: now, last: now });
  e.n++; e.last = now; if (!e.first) e.first = now;
  const kindBest = cm > 0 && cm > (e.best || 0); if (kindBest) e.best = cm;
  const isBest = cm > 0 && (!log.best || cm > log.best.cm); if (isBest) log.best = { name: F.name, cm };
  saveLog(log);
  return { log, isNew, isBest, kindBest };
}

// 소개 글과 만나기 어려운 정도(★ 1~4)
const ABOUT = {
  빙어: '얼음 아래를 떼 지어 다니는 작은 물고기예요. 투명한 몸이 햇빛에 반짝여요.',
  송어: '옆구리에 분홍빛 줄무늬가 있어요. 힘이 세서 낚아 올리는 맛이 있어요.',
  산천어: '맑고 차가운 물을 좋아하는 푸른빛 물고기예요.',
  '낡은 장화': '누가 잃어버렸을까요? 물고기는 아니지만 도감에 남겨 둘게요.',
  '황금 잉어': '금빛으로 빛나는 귀한 잉어예요. 만나면 좋은 일이 생긴대요.',
  '별빛 물고기': '별빛을 머금은 신비한 물고기예요. 아주 가끔 모습을 보여요.',
};
const stars = (F) => (F.w >= 40 ? 1 : F.w >= 14 ? 2 : F.w >= 6 ? 3 : 4);
const RARE = ['', '자주 만나요', '가끔 만나요', '드물게 만나요', '아주 드물게 만나요'];
const day = (t) => { if (!t) return '예전에'; const d = new Date(t); return (d.getFullYear() === new Date().getFullYear() ? '' : `${d.getFullYear() % 100}년 `) + `${d.getMonth() + 1}월 ${d.getDate()}일`; };

// ── 3D 모형: 도감 전용 작은 렌더러 하나를 같이 써요(썸네일도 이걸로 한 번 찍어 둠)
let R = null;
function stage() {
  if (R) return R;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8fa6d8, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(0.6, 1, 1.2); scene.add(sun);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.01, 10);
  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x151a35, transparent: true, opacity: 0.22 });
  R = { renderer, scene, cam, shadowMat, models: {}, thumbs: {}, ghosts: {} };
  return R;
}
// 모형을 가운데에 놓고 길이 방향이 옆으로 보이게
function model(i, ghost) {
  const S = stage(), key = i + (ghost ? 'g' : '');
  if (S.models[key]) return S.models[key];
  const F = FISH[i], inner = makeCatch(F), g = new THREE.Group();
  if (ghost) inner.traverse((o) => { if (o.isMesh) o.material = S.shadowMat; });
  if (F.name === '낡은 장화') inner.rotation.y = -0.6; else inner.rotation.y = Math.PI / 2;
  g.add(inner);
  const box = new THREE.Box3().setFromObject(g), c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
  inner.position.sub(c); g.userData.r = Math.max(size.x, size.y, size.z) * 0.62;
  S.models[key] = g; return g;
}
function shoot(g, w, h) {
  const S = stage(); S.renderer.setSize(w, h, false);
  S.cam.aspect = w / h; S.cam.position.set(0, g.userData.r * 0.5, g.userData.r / Math.tan(THREE.MathUtils.degToRad(15)) * 0.86); S.cam.lookAt(0, 0, 0); S.cam.updateProjectionMatrix();
  S.scene.add(g); S.renderer.render(S.scene, S.cam); S.scene.remove(g);
}
export function thumb(i, ghost = false) {
  const S = stage(), key = i + (ghost ? 'g' : '');
  if (!S.thumbs[key]) { shoot(model(i, ghost), 160, 120); S.thumbs[key] = S.renderer.domElement.toDataURL('image/png'); }
  return S.thumbs[key];
}

// ── 도감 화면
let live = null; // 지금 열린 도감 { raf }
export function dexOpen() { return !!live; }
export function openDex({ focus = null, fresh = false } = {}) {
  const log = loadLog(), got = FISH.filter((F) => log.dex[F.name]).length;
  let sel = Math.max(0, FISH.findIndex((F) => F.name === focus));
  if (!focus) { const firstGot = FISH.findIndex((F) => log.dex[F.name]); sel = firstGot < 0 ? 0 : firstGot; }
  const cells = FISH.map((F, i) => { const e = log.dex[F.name]; return `<button type="button" class="dex-cell${e ? '' : ' ghost'}${fresh && F.name === focus ? ' fresh' : ''}" data-i="${i}" aria-label="${e ? esc(F.name) : '아직 못 만난 물고기'}">
      <img src="${thumb(i, !e)}" alt="" draggable="false"><span class="dc-name">${e ? esc(F.name) : '???'}</span>${e ? `<span class="dc-n">${e.n}</span>` : ''}${fresh && F.name === focus ? '<span class="dc-new">NEW</span>' : ''}</button>`; }).join('');
  const s = openModal(`<div class="dex">
      <div class="dex-head"><h2>물고기 도감</h2><span class="dex-count"><b>${got}</b>/${FISH.length}</span></div>
      <div class="dex-stage"><div class="dex-view" aria-hidden="true"></div><div class="dex-info" aria-live="polite"></div></div>
      <div class="dex-grid" role="list">${cells}</div>
      <p class="dex-foot">${log.count ? `지금까지 ${log.count}마리를 낚았어요${log.best ? ` · 가장 큰 기록은 ${esc(log.best.name)} ${log.best.cm}cm` : ''}` : '꽁꽁 얼음호수에서 얼음 낚시를 하면 여기에 모여요'}</p>
    </div>`, { center: true, wide: true, onClose: stop });
  s.classList.add('dex-sheet');
  const S = stage(), view = s.querySelector('.dex-view'), info = s.querySelector('.dex-info');
  view.appendChild(S.renderer.domElement); S.renderer.domElement.className = 'dex-canvas';
  let cur = null, spin = 0, vel = 0.6, hop = 0, drag = null, wig = 0;
  const show = (i, pop) => {
    const F = FISH[i], e = log.dex[F.name];
    s.querySelectorAll('.dex-cell').forEach((c) => c.setAttribute('aria-current', +c.dataset.i === i));
    cur = model(i, !e); sel = i; spin = 0; vel = 0.6; if (pop) { hop = 1; sfx.pop?.(); }
    info.innerHTML = e
      ? `<h3>${esc(F.name)}</h3><p class="dex-stars" title="${RARE[stars(F)]}">${'★'.repeat(stars(F))}<i>${'★'.repeat(4 - stars(F))}</i><span>${RARE[stars(F)]}</span></p><p class="dex-about">${ABOUT[F.name] || ''}</p>
        <dl><div><dt>낚은 수</dt><dd>${e.n}마리</dd></div><div><dt>가장 큰</dt><dd>${F.max ? (e.best ? e.best + 'cm' : '-') : '-'}</dd></div><div><dt>처음 만난 날</dt><dd>${day(e.first)}</dd></div></dl>`
      : `<h3>아직 못 만났어요</h3><p class="dex-stars">${'★'.repeat(stars(F))}<i>${'★'.repeat(4 - stars(F))}</i><span>${RARE[stars(F)]}</span></p><p class="dex-about">어떤 물고기일까요? 얼음 아래에서 기다리고 있을지도 몰라요.</p>`;
    info.classList.remove('in'); void info.offsetWidth; info.classList.add('in');
  };
  s.querySelector('.dex-grid').addEventListener('click', (ev) => { const c = ev.target.closest('.dex-cell'); if (c) show(+c.dataset.i, true); });
  // 모형: 끌면 돌아가고, 톡 누르면 파닥파닥
  const cv = S.renderer.domElement;
  cv.onpointerdown = (e) => { drag = { x: e.clientX, t: performance.now(), moved: 0 }; cv.setPointerCapture?.(e.pointerId); };
  cv.onpointermove = (e) => { if (!drag) return; const dx = e.clientX - drag.x; drag.x = e.clientX; drag.moved += Math.abs(dx); spin += dx * 0.012; vel = dx * 0.6; };
  cv.onpointerup = () => { if (drag && drag.moved < 6) { wig = 1; sfx.splash?.(); } drag = null; };
  cv.onpointercancel = () => { drag = null; };
  let last = performance.now();
  const loop = (now) => {
    if (!live) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const w = Math.max(10, view.clientWidth), h = Math.max(10, view.clientHeight);
    if (!drag) { vel += (0.6 - vel) * Math.min(1, dt * 1.5); spin += vel * dt; }
    hop = Math.max(0, hop - dt * 1.6); wig = Math.max(0, wig - dt * 1.4);
    if (cur) {
      const k = 1 - hop, up = Math.sin(k * Math.PI) * (hop > 0 ? 0.35 : 0) * cur.userData.r;
      cur.rotation.set(Math.sin(wig * 30) * 0.35 * wig, spin + (hop > 0 ? (1 - hop) * Math.PI * 2 : 0), Math.sin(now / 900) * 0.06);
      cur.position.y = up + Math.sin(now / 700) * 0.02 * cur.userData.r;
      cur.scale.setScalar(hop > 0 ? 0.6 + 0.4 * Math.min(1, (1 - hop) * 3) : 1);
      shoot(cur, w, h);
    }
    live.raf = requestAnimationFrame(loop);
  };
  live = { raf: 0 };
  show(sel, fresh);
  live.raf = requestAnimationFrame(loop);
  if (fresh) { sfx.sparkle?.(); }
  setTimeout(() => s.querySelector('.dex-cell[aria-current=true]')?.focus({ preventScroll: true }), 80); // 키보드 초점도 고른 칸에
  return s;
}
function stop() { if (live) { cancelAnimationFrame(live.raf); live = null; } }
export function closeDex() { if (live && modalOpen()) closeModal(); }

// 낚시 결과 카드 아래: 도감 여섯 칸. 새로 만난 것은 도장 찍히듯 톡
export function dexStrip(log, freshName) {
  return `<div class="dex-strip" aria-label="물고기 도감 ${FISH.filter((F) => log.dex[F.name]).length}/${FISH.length}">${FISH.map((F, i) => {
    const e = log.dex[F.name];
    return `<span class="ds-cell${e ? '' : ' ghost'}${F.name === freshName ? ' fresh' : ''}"><img src="${thumb(i, !e)}" alt="" draggable="false"></span>`;
  }).join('')}</div>`;
}
