// 소복소복 마을 · 시작점
import './move.js'; // 옛 주소로 왔으면 새 주소로 옮겨요. 저장된 정보를 읽기 전에 먼저 해요
import './type.js'; // 모든 글자: 프리텐다드 세미볼드, 자간 -2%
import * as THREE from 'three';
import { G, tick, clamp, lerp, angDiff } from './game.js';
import { api, applyState, poll, connect, on, send, sendPos, leaveRoom } from './net.js';
import { buildWorld, standY } from './world.js';
import { Snowman } from './snowman.js';
import { makeFootprints } from './footprints.js';
import { setupInput, updatePlayer, updateCamera, cam, snapCamera, zoomBy } from './player.js';
import { $, toast, arrive, setAction, openModal, closeModal, modalOpen } from './ui.js';
import { wake, sfx, setOn, isOn, fireLevel, isBgmOn, setBgm, bgmState } from './sound.js';
G.bgm = bgmState;
import { PLACES, PLACE_ORDER, COLORS, ROOM_CAP, ID_RE, GENDERS, cleanLook, cleanGender, withRo } from '../shared/rules.js';
import { tree } from './places/tree.js';
import { lake } from './places/lake.js';
import { dock } from './places/dock.js';
import { shop } from './places/shop.js';
import { cabin, fireScare } from './places/cabin.js';
import { hill } from './places/hill.js';
import { sled } from './places/sled.js';
import { rink, skate } from './places/rink.js';
import { camp, campTick } from './places/camp.js';
import { fireworksTick } from './fireworks.js';
import { door, doorZone } from './places/door.js';
import { seat, seatById, nearSeat, rest, unrest, seatBusy, resendSeat, toggleSeat } from './places/seat.js';
import { mapHTML, bindMap } from './map.js';
import { KEY_ACTIONS, MOVES, RESERVED, actionOf, keyOf, keyLabel, moveLabel, setKey, resetKeys, isDefault, onKeysChange } from './keys.js';
import { openDex, dexOpen } from './dex.js';
import { openChat, resetChat, onChatMsg } from './chat.js';
import { openCloset, closetOpen } from './closet.js';

const PLACE_MODS = { tree, lake, dock, shop, cabin, hill, sled, rink, skate, camp, door, seat };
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
  const sm = new Snowman({ id: p.uid, color: p.color, hat: p.hat, look: p.look, gender: cleanGender(p.gender) });
  sm.pos.set(p.x, standY(p.x, p.z), p.z); sm.heading = p.r || 0; scene.add(sm.root);
  const peer = { sm, color: p.color, tx: p.x, tz: p.z, tr: p.r || 0, moving: false };
  G.peers.set(p.uid, peer);
  if (p.act) sm.setBubble(PLACES[p.act]?.icon);
  peer.seat = seatById(p.seat); if (peer.seat) { rest(sm, peer.seat, 0); sm.seatT = 1; sm.poseK = 1; } // 들어오기 전부터 쉬고 있던 사람
  camp.onAct(peer, p.act);
}
function removePeer(uid) { const p = G.peers.get(uid); if (p) { camp.gone(p.sm); p.sm.dispose(); G.peers.delete(uid); } }
function movePeer(uid, x, z, r, m) { const p = G.peers.get(uid); if (p) { p.tx = x; p.tz = z; p.tr = r; p.moving = !!m; p.last = performance.now(); } }
function setCount(n) { G.roomN = n; } // 방 인원 숫자는 화면에 보여 주지 않아요
on('peer', (m) => {
  switch (m.t) {
    case 'hi':
      for (const uid of [...G.peers.keys()]) removePeer(uid);
      m.peers.forEach(addPeer); setCount(m.n); resendSeat(); resetChat(m.chats); break;
    case 'join': addPeer(m.peer); setCount(m.n); break;
    case 'leave': removePeer(m.uid); setCount(m.n); break;
    case 'p': movePeer(m.uid, m.x, m.z, m.r, m.m); break;
    case 'ps': if (Array.isArray(m.a)) for (const e of m.a) movePeer(e[0], e[1], e[2], e[3], e[4]); break; // 서버가 0.2초마다 모아 보낸 위치
    case 'wave': { const p = G.peers.get(m.uid); if (p) { p.sm.wave(); } break; }
    case 'emote': { const p = G.peers.get(m.uid); if (p) { if (m.e === 'hop') p.sm.leap(m.n, !!m.a); else p.sm.emote(m.e); } break; }
    case 'sit': { if (m.uid === G.me.id) { seatBusy(); break; } const p = G.peers.get(m.uid); if (p) { p.seat = seatById(m.s); if (!p.seat && p.sm.seat) unrest(p.sm); } break; }
    case 'act': { const p = G.peers.get(m.uid); if (p) { p.sm.setBubble(m.place ? PLACES[m.place]?.icon : null); camp.onAct(p, m.place); if (!m.place && p.iceSled) { p.sm.root.remove(p.iceSled); p.iceSled = null; } } break; }
    case 'fx': { const p = G.peers.get(m.uid); if (!p) break; for (const mod of Object.values(PLACE_MODS)) mod.onFx?.(p, m.kind, m.d || {}); break; }
    case 'look': { const p = G.peers.get(m.uid); if (p) { p.color = m.color; p.sm.dressUp(m.look, m.color, cleanGender(m.gender)); p.sm.jump(0.2); } break; } // 옷장에서 갈아입음
    default: onChatMsg(m);
  }
});
on('status', (s, m) => {
  if (s === 'online') { refreshButton(); }
  if (s === 'offline') { setCount(G.peers.size + 1); refreshButton(); }
  if (s === 'allfull') toast('지금은 모든 방이 꽉 찼어요. 장소 행동은 할 수 있고, 자리가 나면 같은 방 친구들이 보여요', 4000);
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
for (const k of ['alt', 'alt2']) $('#act-' + k).addEventListener('click', () => {
  if (!here || G.busy || modalOpen() || !PLACE_MODS[here][k]) return;
  wake(); sfx.tap();
  PLACE_MODS[here][k]();
});

// ── 폭죽: 언덕에서 누가 쏘면 마을 어디서든 '올려다보기'를 눌러 하늘을 볼 수 있어요
let skyCallT = 0, indoorTipAt = -1e9;
const skyCall = $('#sky-call');
G.onFirework = (o) => {
  const now = performance.now();
  if (cam.peek) { cam.peek.at.copy(o.at); cam.peek.until = now + 5200; return; } // 이미 보고 있으면 새 폭죽 쪽으로
  if (!G.player) return;
  if (W.insideCabin(G.player.pos.x, G.player.pos.z)) { if (!G.busy && now - indoorTipAt > 30000) { indoorTipAt = now; toast('별빛 언덕에서 폭죽이 올라가요. 밖에서 볼 수 있어요', 2800); } return; }
  skyCallT = now + 7000; skyCall.at = o.at;
};
skyCall.addEventListener('click', () => {
  if (!skyCall.at || G.busy || !G.player) return;
  wake(); sfx.tap(); skyCallT = 0; G.autoPath = null;
  cam.peek = { at: skyCall.at.clone(), until: performance.now() + 5200 };
});
// 키보드: 기능마다 키 하나(설정 > 키 설정에서 바꿀 수 있어요). 걷기 키는 player.js가 맡아요
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input,textarea,select')) return; // ⌘ 단축키와 글쓰기는 그대로
  // 함께하는 동작이 펼쳐져 있으면 1~4로 고르기
  if (/^Digit[1-4]$/.test(e.code) && $('#emote').classList.contains('open') && !modalOpen()) { e.preventDefault(); document.querySelectorAll('.emote-item')[+e.code.slice(5) - 1]?.click(); return; }
  const a = actionOf(e.code); if (!a || MOVES.has(a)) return;
  if (modalOpen()) { // 같은 키로 지도·도감 닫기
    if (!e.repeat && ((a === 'map' && $('.map-sheet')) || (a === 'dex' && dexOpen()))) { e.preventDefault(); closeModal(); }
    return;
  }
  if ((e.code === 'Space' || e.code === 'Enter') && e.target.closest?.('button,a,[role=dialog]')) return; // 키보드로 고른 버튼은 스스로 눌려요
  if (!G.player || e.repeat && a !== 'jump') return;
  switch (a) {
    case 'jump': e.preventDefault(); if (!e.repeat) jump(); return; // 점프(앉아 있으면 일어나기)
    case 'act': e.preventDefault(); if (!G.busy) $('#act-btn').click(); return; // 상호작용: 행동 버튼(장소 밖이면 지도)
    case 'alt': case 'alt2': { const b = $('#act-' + a); if (!G.busy && !b.hidden && !b.disabled) { e.preventDefault(); b.click(); } return; }
    case 'chat': e.preventDefault(); openChat(); return;
    case 'emote': if (!G.busy) { e.preventDefault(); $('#emote-btn').click(); } return;
    case 'map': if (!G.busy) { e.preventDefault(); wake(); sfx.tap(); openMap(); } return;
    case 'dex': if (!G.busy) { e.preventDefault(); wake(); sfx.tap(); openDex(); } return;
  }
});
// 키 안내: 행동 버튼 왼쪽의 작은 키, 방향 패드 아래 걷기·점프, 동작 목록의 1~4
function syncKeyHints() {
  for (const [id, k] of [['act-btn', 'act'], ['act-alt', 'alt'], ['act-alt2', 'alt2']]) $(`#${id} .act-key`).textContent = keyLabel(keyOf(k));
  $('#hint-move').textContent = isDefault() || moveLabel() === 'WASD' ? '방향키 · WASD' : `방향키 · ${moveLabel()}`;
  $('#hint-jump').textContent = keyLabel(keyOf('jump'));
  $('#chat-btn').title = `채팅 (${keyLabel(keyOf('chat'))})`;
  $('#emote-btn').title = `함께하는 동작 (${keyLabel(keyOf('emote'))})`;
}
document.querySelectorAll('.emote-item').forEach((b, i) => { const k = document.createElement('kbd'); k.className = 'e-key'; k.textContent = i + 1; k.setAttribute('aria-hidden', 'true'); b.prepend(k); });
onKeysChange(syncKeyHints); syncKeyHints();
// 마우스로 누른 버튼에 초점이 남으면 스페이스가 점프 대신 그 버튼을 또 눌러서, 초점을 풀어 둬요(키보드로 고른 버튼은 그대로)
$('#hud').addEventListener('click', (e) => { if (e.detail > 0) document.activeElement?.blur?.(); });

// ── 붐빌 때: 가까운 눈사람부터 보여 줘요
// 눈사람 하나가 그릴 조각이 60개쯤이라, 휴대폰은 처음에 가까운 14명까지만. 화면이 버거우면(초당 38장 아래) 3명씩 줄이고, 넉넉하면 1명씩 늘려요
const crowd = { cap: matchMedia('(pointer:coarse)').matches ? 14 : 30, frames: 0, from: 0, sortAt: 0 };
function crowdTick(now) {
  crowd.frames++;
  if (!crowd.from) crowd.from = now;
  if (now - crowd.from >= 2000) {
    const fps = crowd.frames * 1000 / (now - crowd.from); crowd.frames = 0; crowd.from = now;
    if (!document.hidden && G.peers.size > crowd.cap - 2) { if (fps < 38 && crowd.cap > 6) crowd.cap -= 3; else if (fps > 55 && crowd.cap < ROOM_CAP) crowd.cap += 1; }
  }
  if (now - crowd.sortAt < 400) return; crowd.sortAt = now;
  const me = G.player.pos, list = [...G.peers.values()].map((p) => [p, Math.hypot(p.sm.pos.x - me.x, p.sm.pos.z - me.z)]).sort((a, b) => a[1] - b[1]);
  list.forEach(([p, d], i) => { const far = i >= crowd.cap || d > 45; if (far !== !!p.far) { p.far = far; p.sm.root.visible = !far; } });
}
G.crowd = crowd; // 점검용

// ── 옷장(오른쪽 아래)
$('#closet-btn').addEventListener('click', () => { if (!G.busy && !modalOpen()) openCloset(); });
// ── 점프와 확대·축소
// 공중에서 한 번 더 누르면 더블 점프. 내려앉자마자 바로 또 뛰면(0.35초 안) 이어지는 만큼 한 칸씩 더 높이 솟아요(0~3단계)
const combo = { n: 0, landAt: 0 };
function jump() {
  const P = G.player; if (!P || G.busy || G.rise || modalOpen()) return;
  if (G.seat) { toggleSeat(); return; } // 앉아 있을 때는 폴짝 일어나기
  wake();
  const now = performance.now(), live = P.air || now - combo.landAt < 350;
  const n = live ? combo.n + 1 : 0, lv = Math.min(3, n), air = P.air;
  const r = P.leap(lv, air); if (!r) return;
  combo.n = n; sfx.hop(lv, air);
  if (air) W.burst(P.pos.clone().setY(P.pos.y + P.jy + 0.05), { color: 0xffffff, n: 8 + lv * 3, speed: 1.1, up: -0.4, life: 0.45, size: 0.08, gravity: -3 }); // 발밑에 눈가루 퐁
  send({ t: 'emote', e: 'hop', n: lv, a: air ? 1 : 0 });
}
// 내려앉을 때: 높이 뛰었을수록 쿵 소리와 눈가루
Snowman.onLand = (sm, v) => {
  if (sm === G.player) { combo.landAt = performance.now(); if (v > 4.5) sfx.land(Math.min(1, (v - 4) / 4)); }
  if (v > 5.5 && !G.reduce) W.burst(sm.pos.clone().setY(sm.pos.y + 0.05), { color: 0xffffff, n: Math.round(6 + (v - 5) * 5), speed: 0.6 + (v - 5) * 0.3, up: 0.8, life: 0.55, size: 0.09, gravity: -5 });
};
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
const hasKeyboard = () => matchMedia('(any-pointer:fine)').matches || !matchMedia('(pointer:coarse)').matches;
function openSettings() {
  const seg = (cls) => `<div class="seg ${cls}" role="radiogroup" aria-label="성별">${GENDERS.map((g, i) => `<button type="button" class="seg-btn" role="radio" data-g="${i}" aria-checked="${G.me.gender === i}">${g}</button>`).join('')}</div>`;
  const s = openModal(`<h2>설정</h2><div class="set-me">
      <div class="set-row"><span>이름</span><b id="s-name">${G.me.id}</b><button type="button" class="set-mini" id="s-rename">바꾸기</button></div>
      <form class="set-rename" id="s-rename-form" hidden><input id="s-name-in" maxlength="10" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="한글, 영문, 숫자 2~10자" aria-label="새 이름"><button type="submit" class="btn btn-primary">바꾸기</button><button type="button" class="btn btn-ghost" id="s-rename-no">그만두기</button></form>
      <p class="entry-err" id="s-name-err" role="alert"></p>
      <div class="set-row"><span>성별</span>${seg('small')}</div>
    </div><div class="set-list">
    <button type="button" class="set-go" id="s-closet">옷장<span>모자, 옷, 색 갈아입기</span></button>
    <label>소리 <input type="checkbox" id="s-sound" ${isOn() ? 'checked' : ''}></label>
    <label>배경음악 <input type="checkbox" id="s-bgm" ${isBgmOn() ? 'checked' : ''}></label>
    <label>움직임 줄이기 <input type="checkbox" id="s-reduce" ${G.reduce ? 'checked' : ''}></label>
    <button type="button" class="set-go" id="s-dex">물고기 도감<span>낚은 물고기 모아 보기</span></button>
    ${hasKeyboard() ? '<button type="button" class="set-go" id="s-keys">키 설정<span>기능마다 쓸 키 바꾸기</span></button>' : ''}
    </div><p class="sub" style="margin-top:14px">${G.room ? `${G.room}번 방에 있어요. ` : ''}이 브라우저로 다시 오면 바로 들어와요.</p>`, { center: true });
  s.querySelector('#s-closet').addEventListener('click', () => { closeModal(); setTimeout(openCloset, 60); });
  // 이름 바꾸기: 하루 3번까지. 바꾸면 새 이름으로 방에 다시 들어가요
  const form = s.querySelector('#s-rename-form'), err = s.querySelector('#s-name-err'), inp = s.querySelector('#s-name-in');
  s.querySelector('#s-rename').addEventListener('click', () => { sfx.tap(); form.hidden = false; inp.value = G.me.id; inp.focus(); inp.select(); });
  s.querySelector('#s-rename-no').addEventListener('click', () => { sfx.tap(); form.hidden = true; err.textContent = ''; });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = inp.value.trim();
    if (name === G.me.id) { form.hidden = true; err.textContent = ''; return; }
    if (!ID_RE.test(name)) { err.textContent = '이름은 한글, 영문, 숫자로 2~10자예요'; return; }
    const r = await api('/rename', { name });
    if (!r.ok) { err.textContent = r.code === 'offline' ? '마을에 잠시 닿지 않아요. 조금 뒤에 다시 해 주세요' : r.msg; return; }
    G.me.id = r.id; localStorage.setItem('sobok:me', JSON.stringify(G.me));
    G.player.id = r.id; G.player.setLabel(r.id, G.me.color);
    s.querySelector('#s-name').textContent = r.id; form.hidden = true; err.textContent = '';
    sfx.sparkle(); toast(`이제 ${r.id} 님이에요${r.left > 0 ? ` · 오늘 ${r.left}번 더 바꿀 수 있어요` : ''}`, 2600);
    leaveRoom(); setTimeout(connect, 150); poll(); // 새 이름으로 방에 다시 들어가요
  });
  // 성별: 고르면 바로 저장하고 같은 방 사람들에게도 보여요
  s.querySelectorAll('.set-me .seg-btn').forEach((b) => b.addEventListener('click', async () => {
    const g = +b.dataset.g; if (g === G.me.gender) return;
    sfx.tap(); const r = await api('/gender', { gender: g });
    if (!r.ok) { err.textContent = r.msg || '저장하지 못했어요'; return; }
    G.me.gender = r.gender; localStorage.setItem('sobok:me', JSON.stringify(G.me));
    s.querySelectorAll('.set-me .seg-btn').forEach((x) => x.setAttribute('aria-checked', +x.dataset.g === r.gender));
    G.player.dressUp(G.me.look, G.me.color, r.gender); G.player.jump(0.2);
    send({ t: 'look', look: G.me.look, color: G.me.color, gender: r.gender });
  }));
  s.querySelector('#s-sound').addEventListener('change', (e) => { wake(); setOn(e.target.checked); syncSound(); });
  s.querySelector('#s-bgm').addEventListener('change', (e) => { wake(); setBgm(e.target.checked); });
  s.querySelector('#s-reduce').addEventListener('change', (e) => { G.reduce = e.target.checked; localStorage.setItem('sobok:reduce', G.reduce ? '1' : '0'); });
  s.querySelector('#s-dex').addEventListener('click', () => { sfx.tap(); openDex(); });
  s.querySelector('#s-keys')?.addEventListener('click', () => { sfx.tap(); openKeys(); });
}
$('#set-btn').addEventListener('click', openSettings);

// 키 설정: 기능을 누르고 쓸 키를 누르면 바뀌어요. 다른 기능이 쓰던 키면 서로 바꿔요
function openKeys() {
  const row = (a) => `<div class="key-row"><span>${a.name}</span><button type="button" class="key-btn" data-id="${a.id}" aria-label="${a.name} 키 바꾸기, 지금은 ${keyLabel(keyOf(a.id))}">${keyLabel(keyOf(a.id))}</button></div>`;
  const s = openModal(`<h2>키 설정</h2><p class="sub">바꿀 기능을 누른 다음 쓸 키를 눌러 주세요. 방향키는 언제나 걷기로 쓸 수 있어요.</p>
    <div class="key-list">${KEY_ACTIONS.map(row).join('')}</div>
    <p class="key-note" role="status"></p>
    <div class="key-btns"><button type="button" class="btn btn-ghost" id="k-reset">처음 설정으로</button><button type="button" class="btn btn-primary" id="k-done">다 했어요</button></div>`, { center: true, onClose: () => { stopWait(); removeEventListener('keyup', eat, true); } });
  s.classList.add('key-sheet');
  const note = s.querySelector('.key-note');
  let waiting = null, swallow = null;
  const eat = (e) => { if (e.code === swallow) { e.preventDefault(); e.stopImmediatePropagation(); swallow = null; } }; // 방금 고른 키를 뗄 때 버튼이 또 눌리지 않게
  addEventListener('keyup', eat, true);
  const draw = () => s.querySelectorAll('.key-btn').forEach((b) => { const id = b.dataset.id; b.textContent = keyLabel(keyOf(id)); b.classList.toggle('wait', b === waiting); b.setAttribute('aria-label', `${KEY_ACTIONS.find((a) => a.id === id).name} 키 바꾸기, 지금은 ${keyLabel(keyOf(id))}`); });
  const cap = (e) => { // 다른 모든 키 처리보다 먼저 받아요
    if (!waiting) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.repeat) return;
    if (e.code === 'Escape') { note.textContent = ''; stopWait(); return; }
    if (RESERVED.has(e.code) || !e.code) { note.textContent = `${keyLabel(e.code) || '그 키'}는 쓸 수 없어요. 다른 키를 눌러 주세요`; return; }
    const id = waiting.dataset.id, name = KEY_ACTIONS.find((a) => a.id === id).name;
    const swapped = setKey(id, e.code); swallow = e.code;
    const eun = (w) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return w + (c >= 0 && c < 11172 && c % 28 ? '은' : '는'); };
    note.textContent = swapped ? `${name}: ${keyLabel(e.code)} · ${eun(KEY_ACTIONS.find((a) => a.id === swapped).name)} ${withRo(keyLabel(keyOf(swapped)))} 바꿨어요` : `${name}: ${withRo(keyLabel(e.code))} 바꿨어요`;
    sfx.tap(); const b = waiting; stopWait(); b.classList.add('done'); setTimeout(() => b.classList.remove('done'), 700); b.focus({ preventScroll: true });
  };
  function stopWait() { waiting = null; removeEventListener('keydown', cap, true); draw(); }
  s.querySelector('.key-list').addEventListener('click', (e) => {
    const b = e.target.closest('.key-btn'); if (!b) return;
    sfx.tap();
    if (waiting === b) { stopWait(); note.textContent = ''; return; }
    waiting = b; addEventListener('keydown', cap, true); draw(); b.textContent = '키를 눌러요';
    note.textContent = `${KEY_ACTIONS.find((a) => a.id === b.dataset.id).name}에 쓸 키를 눌러 주세요 (그만두려면 Esc)`;
  });
  s.querySelector('#k-reset').addEventListener('click', () => { sfx.tap(); stopWait(); resetKeys(); draw(); note.textContent = '처음 설정으로 되돌렸어요'; });
  s.querySelector('#k-done').addEventListener('click', () => { sfx.tap(); closeModal(); });
}
if (localStorage.getItem('sobok:reduce') === '1') G.reduce = true;

// ── 입장: 아이디만 넣으면 내 색깔 눈사람이 생김
const device = localStorage.getItem('sobok:device') || (() => { const d = crypto.randomUUID?.() || String(Math.random()).slice(2); localStorage.setItem('sobok:device', d); return d; })();
let saved = null; try { saved = JSON.parse(localStorage.getItem('sobok:me') || 'null'); } catch {}
let preview = null;
const hello = api('/hello');

// ── 카카오 로그인: 켜져 있으면 카카오와 이어진 눈사람만 들어올 수 있어요
// 카카오에서 돌아오면 주소 끝에 5분짜리 입장권(#kakao=…)이 붙어 와요. 주소창에서는 바로 지워요
let kticket = null;
{
  const m = /^#kakao=([0-9a-f]{36}|fail|cancel)$/.exec(location.hash);
  if (m) {
    history.replaceState(null, '', location.pathname + location.search);
    if (m[1].length === 36) kticket = m[1];
    else setTimeout(() => toast(m[1] === 'cancel' ? '카카오 로그인을 그만두었어요' : '카카오 로그인을 마치지 못했어요. 다시 해 주세요', 3000), 600);
  }
}
const kakaoGo = () => { location.href = '/api/kakao/start'; };
function showAsk() {
  $('#entry-ask').hidden = !saved?.id;
  if (saved?.id) $('#entry-ask').textContent = `${saved.id} 님, 다시 만나서 반가워요.`;
}
function syncEntryButtons() {
  const k = G.kakao && !kticket && !saved?.kakao;
  $('#kakao-btn').hidden = !k; $('#enter-btn').hidden = k;
}
const kakaoReady = (async () => {
  const h = await hello; G.kakao = !!h.kakao;
  if (!G.kakao) return;
  $('#id-note').textContent = '카카오 계정으로 어느 기기에서든 다시 들어올 수 있어요.';
  if (kticket) {
    const r = await api('/kakao-enter', { kticket, uid: saved?.id, token: saved?.token });
    if (r.ok && r.user) { // 이어진 눈사람으로 들어와요
      saved = { ...(saved?.id === r.user.id ? saved : {}), ...r.user }; localStorage.setItem('sobok:me', JSON.stringify(saved));
      kticket = null; showAsk();
      if (r.linked) setTimeout(() => toast('카카오 계정과 눈사람을 이었어요', 2600), 600);
    } else if (r.ok && r.need === 'name') { // 새 눈사람: 이름부터 정해요
      if (saved) { localStorage.removeItem('sobok:me'); saved = null; showAsk(); }
    } else { kticket = null; toast(r.msg || '카카오 로그인을 마치지 못했어요. 다시 해 주세요', 3000); }
  }
  syncEntryButtons();
})();
$('#kakao-btn').addEventListener('click', () => { wake(); sfx.tap(); kakaoGo(); });

$('#enter-btn').addEventListener('click', async () => {
  wake(); sfx.tap();
  await kakaoReady;
  if (saved?.id && saved?.token) {
    const r = await api('/join', { id: saved.id, token: saved.token });
    if (r.code === 'kakao') { saved.kakao = false; localStorage.setItem('sobok:me', JSON.stringify(saved)); kakaoGo(); return; } // 카카오와 아직 안 이어진 눈사람
    if (r.ok) {
      saved = { ...saved, ...r, kakao: !!(saved.kakao || G.kakao) }; localStorage.setItem('sobok:me', JSON.stringify(saved)); // 카카오가 켜져 있을 때 들어왔다면 이미 이어진 눈사람이에요
      if (r.notice) setTimeout(() => toast(`내가 띄운 병을 ${r.notice.recv}명이 주워 읽었어요 · ♡ ${r.notice.hearts}`, 3600), r.gender < 0 ? 6000 : 1200);
      if (cleanGender(r.gender) < 0) { $('#entry-start').hidden = true; $('#entry').classList.add('step2'); showLook(); return; } // 성별을 아직 고르지 않았으면 한 번만
      enterVillage({ ...saved, welcomeBack: true }); return;
    }
    if (r.code === 'offline') { $('#id-err').textContent = ''; toast('마을에 잠시 닿지 않아요. 조금 뒤에 다시 와 주세요'); return; }
    localStorage.removeItem('sobok:me'); saved = null;
  }
  if (G.kakao && !kticket) { kakaoGo(); return; }
  $('#entry-start').hidden = true; $('#entry-id').hidden = false; $('#entry').classList.add('step2'); $('#id-input').focus(); // 이름 정하기부터는 소개글을 접어 카드가 짧아져요
});
$('#entry-id').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = $('#id-input').value.trim(), err = $('#id-err');
  if (!ID_RE.test(id)) { err.textContent = '이름은 한글, 영문, 숫자로 2~10자예요'; return; }
  err.textContent = '';
  const r = await api('/join', { id, device, kticket });
  if (!r.ok) {
    err.textContent = r.code === 'offline' ? '마을에 잠시 닿지 않아요. 조금 뒤에 다시 와 주세요' : r.msg;
    if (r.code === 'kakao') { kticket = null; setTimeout(kakaoGo, 1800); }
    return;
  }
  kticket = null;
  saved = { id: r.id, token: r.token, color: r.color, hat: r.hat, look: r.look, gender: cleanGender(r.gender), kakao: !!r.kakao };
  localStorage.setItem('sobok:me', JSON.stringify(saved));
  showLook();
});
// 눈사람 고르기: 남자·여자(옷과 색은 마을 안 옷장에서). 고른 대로 바로 미리 보여 줘요
let pickG = -1;
function showLook() {
  $('#entry-id').hidden = true; $('#entry-look').hidden = false;
  $('#look-id').textContent = saved.id;
  pickG = cleanGender(saved.gender);
  const look = cleanLook(saved.look, saved.color, saved.hat);
  if (!preview) { preview = new Snowman({ id: saved.id, color: saved.color, hat: saved.hat, look, gender: pickG }); scene.add(preview.root); }
  else preview.dressUp(look, saved.color, pickG);
  preview.pos.set(0, 0, 10); preview.heading = 0;
  syncGender();
}
function syncGender() {
  document.querySelectorAll('#gender-seg .seg-btn').forEach((b) => b.setAttribute('aria-checked', +b.dataset.g === pickG));
  $('#go-btn').disabled = pickG < 0;
}
document.querySelectorAll('#gender-seg .seg-btn').forEach((b) => b.addEventListener('click', () => {
  wake(); sfx.tap(); pickG = +b.dataset.g; syncGender(); $('#look-err').textContent = '';
  preview?.dressUp(cleanLook(saved.look, saved.color, saved.hat), saved.color, pickG); preview?.jump(0.3);
}));
$('#go-btn').addEventListener('click', async () => {
  if (pickG < 0) return;
  wake(); sfx.tap();
  if (pickG !== cleanGender(saved.gender)) {
    G.me = saved; const r = await api('/gender', { gender: pickG }); G.me = null;
    if (!r.ok) { $('#look-err').textContent = r.code === 'offline' ? '마을에 잠시 닿지 않아요. 조금 뒤에 다시 와 주세요' : r.msg; return; }
    saved.gender = r.gender; localStorage.setItem('sobok:me', JSON.stringify(saved));
  }
  enterVillage(saved);
});

async function enterVillage(me) {
  G.me = { id: me.id, token: me.token, color: me.color, hat: me.hat, look: cleanLook(me.look, me.color, me.hat), gender: cleanGender(me.gender), kakao: !!me.kakao };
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
showAsk();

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
    crowdTick(now);
    for (const p of G.peers.values()) {
      if (p.far) { if (!p.scripted && !p.seat) { p.sm.pos.x = p.tx; p.sm.pos.z = p.tz; p.sm.heading = p.tr; } continue; } // 붐벼서 잠시 감춘 먼 눈사람: 자리만 따라가요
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
    skyCall.hidden = !(performance.now() < skyCallT && !G.busy && !modalOpen() && !W.insideCabin(G.player.pos.x, G.player.pos.z));
    campTick(dt, t);
    fireScare(dt); // 불 바로 앞에 가면 깜짝 놀라 물러남
    // 벽난로 앞에 10초 넘게 서 있으면 땀방울이 맺히고 살짝 작아짐
    const fp = PLACES.cabin, nearFire = Math.hypot(G.player.pos.x - fp.x, G.player.pos.z - fp.z) < 2.6;
    sweatT = nearFire && !moving ? sweatT + dt : nearFire ? sweatT : 0;
    G.player.drop.visible = sweatT > 10;
    G.player.shrink = lerp(G.player.shrink, sweatT > 10 ? 0.92 : 1, dt * 2);
    fireLevel(Math.max(0, ...[[fp, 9], [PLACES.camp, 10]].map(([f, r]) => 1 - Math.hypot(G.player.pos.x - f.x, G.player.pos.z - f.z) / r))); // 벽난로와 모닥불
    updateCamera(camera, dt, moving);
    W.update(dt, t, G.player.pos, camera); fireworksTick(dt);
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
