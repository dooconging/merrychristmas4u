// 소복소복 마을 · 시작점
import './type.js'; // 모든 글자: 프리텐다드 세미볼드, 자간 -2%
import * as THREE from 'three';
import { G, tick, clamp, lerp, angDiff } from './game.js';
import { api, applyState, poll, connect, on, send, sendPos } from './net.js';
import { buildWorld, standY } from './world.js';
import { Snowman } from './snowman.js';
import { makeFootprints } from './footprints.js';
import { setupInput, updatePlayer, updateCamera, cam, snapCamera, zoomBy } from './player.js';
import { $, toast, arrive, setAction, openModal, closeModal, modalOpen } from './ui.js';
import { wake, sfx, setOn, isOn, fireLevel } from './sound.js';
import { PLACES, PLACE_ORDER, COLORS, HATS, ROOM_CAP, ID_RE } from '../shared/rules.js';
import { tree } from './places/tree.js';
import { lake } from './places/lake.js';
import { dock } from './places/dock.js';
import { shop } from './places/shop.js';
import { cabin, fireScare } from './places/cabin.js';
import { hill } from './places/hill.js';
import { sled } from './places/sled.js';
import { rink } from './places/rink.js';
import { door, doorZone } from './places/door.js';
import { seat, seatById, nearSeat, rest, unrest, seatBusy, resendSeat } from './places/seat.js';
import { mapHTML, bindMap } from './map.js';

const PLACE_MODS = { tree, lake, dock, shop, cabin, hill, sled, rink, door, seat };
G.door = door; G.cam = cam; G.standY = standY; G.apiOk = true;
let edgeToastAt = 0;
G.onEdge = () => { if (performance.now() - edgeToastAt > 6000) { edgeToastAt = performance.now(); toast('여기부터는 눈이 너무 깊어요. 마을 쪽으로 돌아갈게요', 2400); } };

// ── 3D 화면
const canvas = $('#view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene(); G.scene = scene;
const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 900);
G.camera = camera;
if (['127.0.0.1', 'localhost'].includes(location.hostname)) window.SOBOK = G; // 내 컴퓨터에서 시험할 때만
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.fov = innerWidth < innerHeight ? 64 : 55; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
const W = buildWorld(scene); G.W = W;
const prints = makeFootprints(scene); Snowman.quiltTex = W.quiltTex; Snowman.onStep = prints.step; // 걸을 때 눈 발자국과 발소리

// ── 마을 기록이 바뀌면 풍경에 반영
const visible = (list, kind) => (list || []).filter((x) => !G.hidden.has(kind + ':' + x.id));
on('world', (w, old) => {
  if (old && w.tiers > (old.tiers || 1) && !G.acting) { W.growTree(old.tiers || 1, w.tiers, (ms, fn) => import('./game.js').then((m) => m.tween(ms, fn))).then(() => W.setWishes({ ...w, wishes: visible(w.wishes, 'wish') })); }
  else W.setWishes({ ...w, wishes: visible(w.wishes, 'wish') });
  W.setCoins(w.coins.recent); W.setCoinSign(w.coins);
  W.setBottles(w.bottles, G.me?.id); W.setLanterns(visible(w.lanterns, 'lantern'), G.me?.id); W.setStars(w.stars); W.setBurned(w.burned);
});
on('mine', () => refreshButton());

// ── 같은 방 눈사람들
function addPeer(p) {
  if (p.uid === G.me.id || G.peers.has(p.uid)) return;
  const sm = new Snowman({ id: p.uid, color: p.color, hat: p.hat });
  sm.pos.set(p.x, standY(p.x, p.z), p.z); sm.heading = p.r || 0; scene.add(sm.root);
  const peer = { sm, color: p.color, tx: p.x, tz: p.z, tr: p.r || 0, moving: false };
  G.peers.set(p.uid, peer);
  if (p.act) sm.setBubble(PLACES[p.act]?.icon);
  peer.seat = seatById(p.seat); if (peer.seat) { rest(sm, peer.seat, 0); sm.seatT = 1; sm.poseK = 1; } // 들어오기 전부터 쉬고 있던 사람
}
function removePeer(uid) { const p = G.peers.get(uid); if (p) { p.sm.dispose(); G.peers.delete(uid); } }
function setCount(n) { G.roomN = n; } // 방 인원 숫자는 화면에 보여 주지 않아요
on('peer', (m) => {
  switch (m.t) {
    case 'hi':
      for (const uid of [...G.peers.keys()]) removePeer(uid);
      m.peers.forEach(addPeer); setCount(m.n); resendSeat(); break;
    case 'join': addPeer(m.peer); setCount(m.n); break;
    case 'leave': removePeer(m.uid); setCount(m.n); break;
    case 'p': { const p = G.peers.get(m.uid); if (p) { p.tx = m.x; p.tz = m.z; p.tr = m.r; p.moving = !!m.m; p.last = performance.now(); } break; }
    case 'wave': { const p = G.peers.get(m.uid); if (p) { p.sm.wave(); } break; }
    case 'emote': { const p = G.peers.get(m.uid); if (p) p.sm.emote(m.e); break; }
    case 'sit': { if (m.uid === G.me.id) { seatBusy(); break; } const p = G.peers.get(m.uid); if (p) { p.seat = seatById(m.s); if (!p.seat && p.sm.seat) unrest(p.sm); } break; }
    case 'act': { const p = G.peers.get(m.uid); if (p) { p.sm.setBubble(m.place ? PLACES[m.place]?.icon : null); if (!m.place && p.iceSled) { p.sm.root.remove(p.iceSled); p.iceSled = null; } } break; }
    case 'fx': { const p = G.peers.get(m.uid); if (!p) break; for (const mod of Object.values(PLACE_MODS)) mod.onFx?.(p, m.kind, m.d || {}); break; }
  }
});
on('status', (s, m) => {
  if (s === 'online') { refreshButton(); }
  if (s === 'offline') { setCount(G.peers.size + 1); refreshButton(); }
  if (s === 'watch') toast('마을이 붐벼서 다른 눈사람은 잠시 보이지 않아요. 장소 행동은 모두 할 수 있어요', 3600);
  if (s === 'again') toast('다른 창에서 같은 아이디로 들어왔어요', 3000);
  if (s === 'auth') { localStorage.removeItem('sobok:me'); toast('다시 들어와 주세요', 3000); setTimeout(() => location.reload(), 1500); }
});

// ── 행동 버튼: 장소 테두리 안에 들어가면 그 장소의 행동으로
let here = null;
function placeAt(pos) {
  if (G.seat || G.rise) return 'seat';
  if (doorZone(pos)) return 'door'; // 오두막 문 앞(안팎)
  for (const k of PLACE_ORDER) { const p = PLACES[k]; if (Math.hypot(pos.x - p.x, pos.z - p.z) <= p.r) return k; }
  return nearSeat() ? 'seat' : null; // 의자나 침대 곁(벽난로 앞에서는 옆 버튼으로)
}
function refreshButton() {
  if (!G.player || G.busy) return;
  if (!here) { setAction({ icon: '', label: '마음이 가는 곳으로 떠나요', state: 'browse' }); return; }
  if (here === 'door') { setAction(door.button()); return; }
  if (here === 'seat') { const b = seat.button(); if (b) setAction(b); return; }
  const p = PLACES[here], mod = PLACE_MODS[here];
  let b = mod.button();
  if (b === null) b = { label: G.apiOk ? p.act : '다시 연결하는 중', state: 'gray' }; // 서버가 필요한 장소인데 닿지 않음
  else if (p.server && G.usage >= 100) b = { label: '지금은 마을이 붐벼요', state: 'gray' };
  setAction({ key: here, icon: p.icon, state: 'on', ...b });
}
G.refreshButton = refreshButton;
$('#act-btn').addEventListener('click', () => {
  if (!here && !G.busy && !modalOpen()) { wake(); sfx.tap(); openMap(); return; } // 장소 밖: 지도 열기
  if (!here || G.busy || modalOpen()) return;
  wake(); sfx.tap();
  PLACE_MODS[here].start();
});
$('#act-alt').addEventListener('click', () => {
  if (!here || G.busy || modalOpen() || !PLACE_MODS[here].alt) return;
  wake(); sfx.tap();
  PLACE_MODS[here].alt();
});
addEventListener('keydown', (e) => {
  if (e.target.closest?.('input,textarea,button,[role=dialog]') || modalOpen()) return;
  if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) jump(); return; } // 스페이스: 점프
  if (e.key === 'Enter' && G.player && here && !G.busy) { e.preventDefault(); $('#act-btn').click(); }
});
// 마우스로 누른 버튼에 초점이 남으면 스페이스가 점프 대신 그 버튼을 또 눌러서, 초점을 풀어 둬요(키보드로 고른 버튼은 그대로)
$('#hud').addEventListener('click', (e) => { if (e.detail > 0) document.activeElement?.blur?.(); });

// ── 점프와 확대·축소
function jump() {
  const P = G.player; if (!P || G.busy || G.rise || modalOpen()) return;
  if (G.seat) { seat.start(); return; } // 앉아 있을 때는 폴짝 일어나기
  wake(); if (P.hopUp()) { sfx.pop(); send({ t: 'emote', e: 'hop' }); }
}
// 손이 닿는 순간 뛰기: 휴대폰은 다른 손가락으로 걷는 중이면 click이 오지 않을 수 있어요. 키보드로 누른 것(detail 0)만 click으로
$('#jump-btn').addEventListener('pointerdown', (e) => { if (e.button === 0) { e.preventDefault(); jump(); } });
$('#jump-btn').addEventListener('click', (e) => { if (e.detail === 0) jump(); });
$('#zoom-in').addEventListener('click', () => { wake(); sfx.tap(); zoomBy(1 / 1.35); });
$('#zoom-out').addEventListener('click', () => { wake(); sfx.tap(); zoomBy(1.35); });
G.onZoom = (min, max) => { $('#zoom-in').disabled = min; $('#zoom-out').disabled = max; };

// ── 손 흔들기: 어디서나 쓸 수 있는 유일한 공통 동작
// 함께하는 동작: 😊 버튼을 누르면 네 가지가 위로 펼쳐지고, 고르면 내 눈사람이 하고 둘레 사람들에게도 보여요
const EMOTE_SFX = { wave: () => sfx.wave(), heart: () => sfx.sparkle(), jump: () => sfx.pop(), spin: () => sfx.whoosh() };
const emoteOpen = (on) => { $('#emote').classList.toggle('open', on); $('#emote-btn').setAttribute('aria-expanded', on); };
$('#emote-btn').addEventListener('click', (e) => { e.stopPropagation(); wake(); sfx.tap(); emoteOpen(!$('#emote').classList.contains('open')); });
document.querySelectorAll('.emote-item').forEach((b) => b.addEventListener('click', (e) => {
  e.stopPropagation(); if (!G.player) return; const k = b.dataset.e; wake();
  G.player.emote(k); EMOTE_SFX[k]?.(); send(k === 'wave' ? { t: 'wave' } : { t: 'emote', e: k }); emoteOpen(false);
}));
addEventListener('pointerdown', (e) => { if (!e.target.closest?.('#emote')) emoteOpen(false); });

// ── 화면을 눌러 소원·풍등·동전 읽기
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), tmpV = new THREE.Vector3();
function onTap(x, y) {
  if (!G.player || (modalOpen() && G.acting !== 'hill-sky')) return;
  // 하늘의 풍등: 화면에서 누른 자리와 가장 가까운 등(언덕에서 하늘을 볼 때, 그리고 걸어 다닐 때도)
  const pickLantern = (px) => {
    let best = null;
    W.lanternCur.forEach((p, i) => {
      tmpV.copy(p).project(camera); if (tmpV.z > 1 || tmpV.z < -1) return;
      const sx = (tmpV.x + 1) / 2 * innerWidth, sy = (1 - tmpV.y) / 2 * innerHeight, d = Math.hypot(sx - x, sy - y);
      if (d < px && (!best || d < best.d)) best = { d, i };
    });
    return best;
  };
  if (G.acting === 'hill-sky') { const b = pickLantern(44); if (b) { sfx.tap(); hill.read(W.lanternItems[b.i]); } return; }
  if (G.busy) return;
  ndc.set(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera);
  const me = G.player.pos;
  const hits = [];
  if (Math.hypot(me.x, me.z) < 12 || Math.hypot(me.x, me.z) < 18) { // 트리에서 12m 안(작은 트리 포함 조금 넉넉히)
    W.ornMeshes().forEach((m, si) => { for (const h of ray.intersectObject(m)) hits.push({ d: h.distance, fn: () => tree.read(W.ornItems[si][h.instanceId]) }); });
  }
  { const b = pickLantern(30); if (b) hits.push({ d: W.lanternCur[b.i].distanceTo(camera.position) + 1000, fn: () => hill.read(W.lanternItems[b.i]) }); } // 가까운 것(오너먼트·동전)이 먼저
  for (const h of ray.intersectObject(W.coinMesh)) hits.push({ d: h.distance, fn: () => { const c = W.coinItems[h.instanceId]; if (c) toast(`${c.uid} 님이 던진 동전이에요`); } });
  hits.sort((a, b) => a.d - b.d);
  hits[0]?.fn();
}
setupInput(canvas, onTap);

// ── 지도: 장소 이름을 누르면 그곳까지 저절로 걸어감
// ── 지도: 장소 스티커를 누르면 스티커가 커지며 켜지고, 눈보라 한 번에 그곳으로 바로 이동
function openMap() {
  if (G.busy) return;
  const s = openModal(mapHTML(), { center: true, wide: true });
  // 지도 카드가 누른 버튼 자리에서 톡 튀어나와 커지고, 안의 지도는 버튼 쪽(아래)에서부터 둥글게 번지듯 펼쳐져요
  const from = $('#act-btn').getBoundingClientRect(), to = s.getBoundingClientRect();
  s.style.setProperty('--fx', `${Math.round(from.left + from.width / 2 - (to.left + to.width / 2))}px`);
  s.style.setProperty('--fy', `${Math.round(from.top + from.height / 2 - (to.top + to.height / 2))}px`);
  s.classList.add('map-sheet', 'card-open'); sfx.unfold();
  setTimeout(() => s.classList.remove('card-open'), 1200);
  bindMap(s, (k) => { closeModal(); travelTo(k); });
}
async function travelTo(k) {
  const P = G.player, p = PLACES[k]; if (!P) return;
  // 도착 자리: 장소 한가운데(받침돌, 계산대)가 아니라 광장 쪽 테두리 안쪽
  let x, z;
  if (k === 'tree') { x = 0; z = 5; } else if (k === 'cabin') { x = p.x - 1.0; z = p.z; }
  else { const d = Math.hypot(p.x, p.z) || 1; x = p.x - p.x / d * p.r * 0.5; z = p.z - p.z / d * p.r * 0.5; }
  G.busy = true; G.autoPath = null; G.goTarget = null;
  const veil = document.createElement('div'); veil.className = 'travel-veil'; document.body.appendChild(veil);
  sfx.whoosh?.();
  await new Promise((r) => setTimeout(r, 260));
  P.pos.set(x, G.standY(x, z), z); P.heading = Math.atan2(p.x - x, p.z - z) || P.heading;
  if (k === 'tree') P.heading = Math.PI;
  cam.yaw = P.heading; cam.dragYaw = 0; cam.dragPitch = 0; snapCamera();
  veil.classList.add('out'); setTimeout(() => veil.remove(), 500);
  G.busy = false; refreshButton?.();
}
const syncSound = () => { $('#sound-btn').textContent = isOn() ? '🔊' : '🔇'; $('#sound-btn').setAttribute('aria-label', isOn() ? '소리 끄기' : '소리 켜기'); };
$('#sound-btn').addEventListener('click', () => { wake(); setOn(!isOn()); syncSound(); });
syncSound();
$('#set-btn').addEventListener('click', () => {
  const s = openModal(`<h2>설정</h2><div class="set-list">
    <label>소리 <input type="checkbox" id="s-sound" ${isOn() ? 'checked' : ''}></label>
    <label>움직임 줄이기 <input type="checkbox" id="s-reduce" ${G.reduce ? 'checked' : ''}></label>
    </div><p class="sub" style="margin-top:14px">이름: <b>${G.me.id}</b> · ${COLORS[G.me.color].name} ${HATS[G.me.hat]}<br>${G.room ? `${G.room}번 방에 있어요.` : ''} 이 브라우저로 다시 오면 바로 들어와요.</p>`, { center: true });
  s.querySelector('#s-sound').addEventListener('change', (e) => { wake(); setOn(e.target.checked); syncSound(); });
  s.querySelector('#s-reduce').addEventListener('change', (e) => { G.reduce = e.target.checked; localStorage.setItem('sobok:reduce', G.reduce ? '1' : '0'); });
});
if (localStorage.getItem('sobok:reduce') === '1') G.reduce = true;

// ── 입장: 아이디만 넣으면 내 색깔 눈사람이 생김
const device = localStorage.getItem('sobok:device') || (() => { const d = crypto.randomUUID?.() || String(Math.random()).slice(2); localStorage.setItem('sobok:device', d); return d; })();
let saved = null; try { saved = JSON.parse(localStorage.getItem('sobok:me') || 'null'); } catch {}
let preview = null;
const hello = api('/hello');

$('#enter-btn').addEventListener('click', async () => {
  wake(); sfx.tap();
  if (saved?.id && saved?.token) {
    const r = await api('/join', { id: saved.id, token: saved.token });
    if (r.ok) { enterVillage({ ...saved, ...r, welcomeBack: true }); if (r.notice) setTimeout(() => toast(`내가 띄운 병을 ${r.notice.recv}명이 주워 읽었어요 · ♡ ${r.notice.hearts}`, 3600), 1200); return; }
    if (r.code === 'offline') { $('#id-err').textContent = ''; toast('마을에 잠시 닿지 않아요. 조금 뒤에 다시 와 주세요'); return; }
    localStorage.removeItem('sobok:me'); saved = null;
  }
  $('#entry-start').hidden = true; $('#entry-id').hidden = false; $('#entry').classList.add('step2'); $('#id-input').focus(); // 이름 정하기부터는 소개글을 접어 카드가 짧아져요
});
$('#entry-id').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = $('#id-input').value.trim(), err = $('#id-err');
  if (!ID_RE.test(id)) { err.textContent = '이름은 한글, 영문, 숫자로 2~10자예요'; return; }
  err.textContent = '';
  const r = await api('/join', { id, device });
  if (!r.ok) { err.textContent = r.code === 'offline' ? '마을에 잠시 닿지 않아요. 조금 뒤에 다시 와 주세요' : r.msg; return; }
  saved = { id: r.id, token: r.token, color: r.color, hat: r.hat, rerolled: r.rerolled };
  localStorage.setItem('sobok:me', JSON.stringify(saved));
  showLook();
});
function showLook() {
  $('#entry-id').hidden = true; $('#entry-look').hidden = false;
  $('#look-id').textContent = saved.id;
  $('#look-desc').textContent = `${COLORS[saved.color].name} ${HATS[saved.hat]}를 쓴 눈사람과 함께 걸어요`;
  $('#reroll-btn').disabled = !!saved.rerolled;
  $('#reroll-btn').textContent = saved.rerolled ? '색은 한 번만 바꿀 수 있어요' : '다른 색으로 바꾸기 · 1번';
  if (!preview) { preview = new Snowman({ id: saved.id, color: saved.color, hat: saved.hat }); scene.add(preview.root); }
  else preview.setLooks(saved.color, saved.hat);
  preview.pos.set(0, 0, 10); preview.heading = 0;
}
$('#reroll-btn').addEventListener('click', async () => {
  G.me = saved;
  const r = await api('/reroll', {});
  if (!r.ok) { toast(r.msg); return; }
  Object.assign(saved, { color: r.color, hat: r.hat, rerolled: true });
  localStorage.setItem('sobok:me', JSON.stringify(saved));
  sfx.sparkle(); showLook(); preview.jump();
});
$('#go-btn').addEventListener('click', () => enterVillage(saved));

async function enterVillage(me) {
  G.me = { id: me.id, token: me.token, color: me.color, hat: me.hat, rerolled: me.rerolled };
  if (G.world) { W.setBottles(G.world.bottles, G.me.id); W.setLanterns(visible(G.world.lanterns, 'lantern'), G.me.id); } // '내 병', '내 풍등' 표시
  localStorage.setItem('sobok:me', JSON.stringify(G.me));
  document.documentElement.style.setProperty('--me', COLORS[G.me.color].hex);
  const h = await hello; G.watch = !!h.watch; G.fortunes = h.fortunes || []; G.usage = h.usage || 0;
  if (preview) { preview.dispose(); preview = null; }
  // 트리 광장 앞에서 시작
  const P = new Snowman(G.me); P.pos.set((Math.random() - 0.5) * 3, 0, 10); P.heading = Math.PI; scene.add(P.root);
  G.player = P; cam.yaw = Math.PI; snapCamera();
  $('#entry').hidden = true; $('#hud').hidden = false;
  sfx.enter();
  setTimeout(() => toast(me.welcomeBack ? '다시 만나서 반가워요.' : '어떤 마음으로 와도 좋아요.', 2600), 900);
  // 카메라는 끌어서 돌릴 때만 움직여요. 이 기기에서 처음이면 한 번 알려 줘요
  if (!localStorage.getItem('sobok:lookhint2')) setTimeout(() => { if (G.busy) return; localStorage.setItem('sobok:lookhint2', '1'); toast(matchMedia('(pointer:coarse)').matches ? '한 손가락으로 끌면 방향이, 두 손가락으로 벌리면 크기가 바뀌어요' : '화면을 끌면 방향이, 마우스 휠을 굴리면 크기가 바뀌어요', 3800); }, 4000);
  await poll();
  connect();
  refreshButton();
}

// 들어오기 전: 마을 전경을 천천히 둘러봄
api('/state').then(applyState);
if (saved?.id) { $('#entry-ask').textContent = `${saved.id} 님, 다시 만나서 반가워요.`; $('#entry-ask').hidden = false; }

// ── 매 프레임
const clock = new THREE.Clock();
let sweatT = 0, posTimer = 0, seatKey = null;
function frame(now) {
  const dt = Math.min(0.05, clock.getDelta()), t = clock.elapsedTime;
  tick(now);
  prints.update(t);
  if (G.player) {
    const moving = updatePlayer(dt);
    const k = placeAt(G.player.pos);
    { const s = G.seat || G.rise ? 'on' : nearSeat()?.id || null; if (s !== seatKey) { seatKey = s; if (k === here) refreshButton(); } } // 의자 곁에 오거나 자리가 차면
    if (k !== here) { const was = here; here = k; if (k && k !== 'door' && k !== 'seat' && was !== 'seat' && !G.busy) { arrive(`${PLACES[k].name}에 왔어요`, PLACES[k].line); sfx.enter(); } refreshButton(); }
    if (here && PLACE_MODS[here].button()?.cool !== undefined && !G.busy) refreshButton(); // 기다리는 중 테두리
    W.lightRing(here);
    if (!G.busy || G.goTarget) sendPos(G.player.pos.x, G.player.pos.z, G.player.heading, moving || !!G.goTarget);
    else sendPos(G.player.pos.x, G.player.pos.z, G.player.heading, false);
    // 같은 방 눈사람: 받은 위치로 부드럽게
    for (const p of G.peers.values()) {
      if (p.scripted) { p.sm.update(dt, false); continue; } // 리프트·썰매 장면 중
      if (p.seat) { rest(p.sm, p.seat, dt); p.sm.update(dt, false); continue; } // 의자·침대에서 쉬는 중
      const sm = p.sm, dx = p.tx - sm.pos.x, dz = p.tz - sm.pos.z, d = Math.hypot(dx, dz);
      const mv = d > 0.03;
      if (d > 8) { sm.pos.x = p.tx; sm.pos.z = p.tz; } else if (mv) { const s = Math.min(d, Math.max(3.2, d * 4) * dt); sm.pos.x += dx / d * s; sm.pos.z += dz / d * s; }
      sm.heading += angDiff(sm.heading, mv && d > 0.2 ? Math.atan2(dx, dz) : p.tr) * Math.min(1, dt * 8);
      sm.pos.y = lerp(sm.pos.y, standY(sm.pos.x, sm.pos.z), Math.min(1, dt * 12));
      sm.update(dt, mv);
    }
    // 오두막 문: 다른 눈사람이 문을 지나가면 저절로 열림
    W.door.peer = [...G.peers.values()].some((p) => Math.hypot(p.sm.pos.x - W.cabinDoor.x, p.sm.pos.z - W.cabinDoor.z) < 1.0);
    fireScare(dt); // 불 바로 앞에 가면 깜짝 놀라 물러남
    // 벽난로 앞에 10초 넘게 서 있으면 땀방울이 맺히고 살짝 작아짐
    const fp = PLACES.cabin, nearFire = Math.hypot(G.player.pos.x - fp.x, G.player.pos.z - fp.z) < 2.6;
    sweatT = nearFire && !moving ? sweatT + dt : nearFire ? sweatT : 0;
    G.player.drop.visible = sweatT > 10;
    G.player.shrink = lerp(G.player.shrink, sweatT > 10 ? 0.92 : 1, dt * 2);
    fireLevel(clamp(1 - Math.hypot(G.player.pos.x - fp.x, G.player.pos.z - fp.z) / 9, 0, 1));
    updateCamera(camera, dt, moving);
    W.update(dt, t, G.player.pos, camera);
  } else {
    // 입장 화면: 트리 둘레를 천천히 도는 카메라
    const a = t * 0.06 + 0.6, r = preview ? 5 : 30;
    if (preview) { preview.update(dt, false); camera.position.set(Math.sin(t * 0.2) * 0.8, 1.15, 10 + 3.4); camera.lookAt(0, innerWidth < innerHeight ? -0.7 : -0.35, 10); }
    else { camera.position.set(Math.sin(a) * r, 11, Math.cos(a) * r); camera.lookAt(0, 6, 0); }
    W.update(dt, t, camera.position.clone().setY(0).multiplyScalar(0.3), camera);
  }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// 서버에 닿는지: 12초마다 받아오는 마을 기록으로 판단합니다(net.js poll).
