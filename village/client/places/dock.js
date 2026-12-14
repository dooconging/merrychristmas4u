// 🍾 3. 바닷가 부두 · 유리병 띄우기(하루 1번)와 유리병 줍기(하루 3번)
// 띄운 병은 부두 앞바다를 떠다니고, 다른 사람이 주워서 읽을 수 있어요.
import * as THREE from 'three';
import { G, tween, wait, fmtDate, esc, linear, easeOut, easeInOut } from '../game.js';
import { api, applyState, send } from '../net.js';
import { openModal, closeModal, textField, toast, holdButton, colorDot, sfx } from '../ui.js';
import { PLACES, COLORS, BOTTLE_PICKS } from '../../shared/rules.js';
import { begin, finish, V, serverDown } from './common.js';
import { DOCK } from '../world.js';

const end = PLACES.dock;
let held = null; // 주워서 손에 든 병

const mineB = () => G.mine?.bottle || { sent: null, picks: 0, picksLeft: BOTTLE_PICKS, last: null };
const colorHex = (c = G.me.color) => COLORS[c]?.hex || '#c9b48a';
// 부두 끝을 옆에서 보는 카메라(등대가 있는 동쪽을 피해 서쪽에서)
const sideCam = () => ({ pos: V(end.x - 3.6, DOCK.y + 1.7, end.z - 1.6), look: V(end.x + 0.8, DOCK.y + 0.6, end.z + 3) });

export const dock = {
  key: 'dock',
  button() {
    if (serverDown()) return null;
    const b = mineB(), canThrow = !b.sent, canPick = b.picksLeft > 0;
    const pickAlt = { icon: '🫙', label: `유리병 줍기 ${b.picksLeft}/${BOTTLE_PICKS}` };
    if (canThrow) return { label: '유리병 띄우기', alt: canPick ? pickAlt : null, sub: canPick ? '' : '줍기는 내일 또 할 수 있어요' };
    if (canPick) return { icon: '🫙', label: `유리병 줍기 ${b.picksLeft}/${BOTTLE_PICKS}`, sub: '오늘 병을 띄웠어요 · 내 병은 바다를 떠다녀요' };
    if (b.last) return { label: '주운 병 다시 보기', sub: '오늘은 여기까지예요 · 마음이 향할 때 또 찾아와요' };
    return { label: '유리병 띄우기', state: 'gray', sub: '오늘은 여기까지예요 · 마음이 향할 때 또 찾아와요' };
  },

  async start() {
    const b = mineB();
    await begin('dock', { x: end.x, z: end.z, face: 0, camera: sideCam() });
    if (!b.sent) { writeNote(''); return; }
    if (b.picksLeft > 0) { pickFlow(); return; }
    if (b.last) { showLetter(b.last); return; }
    finish();
  },

  async alt() { // 옆 버튼: 유리병 줍기
    await begin('dock', { x: end.x, z: end.z, face: 0, camera: sideCam() });
    pickFlow();
  },

  onFx(peer, kind, d) {
    if (kind === 'bottle') {
      peer.sm.throw();
      const from = peer.sm.pos.clone().add(V(0, 1, 0));
      const to = V(from.x + Math.sin(peer.sm.heading) * (4 + (d.p || 0.5) * 6), -0.4, from.z + Math.cos(peer.sm.heading) * (4 + (d.p || 0.5) * 6));
      flyBottle(from, to, peer.color).then((m) => setTimeout(() => G.scene.remove(m), 1500));
    }
    if (kind === 'pick') { peer.sm.jump(); const m = G.W.bottleMesh(d.id); if (m) fadeAway(m); }
  },
};

// ── 띄우기
function writeNote(text, err = '') {
  const s = openModal(`<h2>유리병 쪽지</h2>
    <p class="hint">바다를 떠다니다 누군가 주워서 읽게 돼요. 이름이나 연락처는 쓰지 마세요</p>
    <div class="note" style="--who:${colorHex()}"><div id="f" data-ph="바다 건너 누군가에게 보내는 한마디" data-label="쪽지"></div></div>
    <p class="err">${esc(err)}</p>
    <div class="row"><button class="btn btn-primary" type="button" id="put">병에 넣기</button></div>`, { onClose: finish });
  const f = textField(s, '#f', 'bottle');
  if (text) f.value = text;
  s.querySelector('#put').addEventListener('click', async () => {
    const t = (await f.final()).trim();
    if (!t) { s.querySelector('.err').textContent = '쪽지를 적어 주세요'; return; }
    sfx.rustle(); await wait(250); sfx.pop(); // 쪽지가 돌돌 말려 병에 들어가고 코르크가 퐁
    throwStep(t);
  });
}

function throwStep(text) {
  const s = openModal(`<h2>병을 던져요</h2><p class="sub">버튼을 길게 눌렀다가 떼면 병이 날아가요. 오래 누를수록 멀리 날아가요.</p>
    <div class="row center"><button class="btn btn-primary btn-lg hold" type="button" id="hold"><i></i>길게 눌러 던지기</button></div>`, { onClose: finish });
  const b = s.querySelector('#hold');
  let power = 0, t0 = 0, sent = false;
  const P = G.player;
  holdButton(b, 1500, { onProgress: (k) => { power = k; if (k > 0 && !t0) t0 = 1; P.armR.rotation.z = -1.05 - k * 1.2; } });
  const release = async () => {
    if (sent || !t0) return;
    sent = true;
    const res = await api('/bottle', { text });
    if (!res.ok) { writeNote(text, res.code === 'offline' ? '보내지 못했어요. 다시 보낼까요?' : res.msg); return; } // 실패하면 병은 날아가지 않고 쪽지 화면으로
    closeModal(true);
    await throwAnimation(power, res);
  };
  b.addEventListener('pointerup', release); b.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') release(); });
}

function bottleObj(colorIdx) {
  return G.W.makeBottle(colorIdx >= 0 ? colorHex(colorIdx) : '#d8c7a0', Math.floor(Math.random() * 4));
}

async function flyBottle(from, to, colorIdx = -1) {
  const W = G.W;
  const m = bottleObj(colorIdx); m.position.copy(from); G.scene.add(m);
  await tween(900, (k) => { m.position.lerpVectors(from, to, k); m.position.y = from.y + (to.y - from.y) * k + Math.sin(Math.PI * k) * 2.4; m.rotation.x = k * 9; }, linear);
  W.burst(to.clone().setY(-0.3), { color: 0xcfefff, n: 34, speed: 1.6, up: 2.4, size: 0.15 }); sfx.splash();
  m.rotation.set(0, 0, Math.PI / 2 - 0.25);
  return m;
}

async function throwAnimation(power, res) {
  const P = G.player;
  P.throw(); sfx.whoosh();
  const from = P.pos.clone().add(V(0, 1.1, 0.2)), to = V(end.x + (Math.random() - 0.5) * 2, -0.4, end.z + 4 + power * 6);
  send({ t: 'fx', kind: 'bottle', d: { p: +power.toFixed(2) } });
  G.cam.override = { pos: V(end.x + 4, 3, end.z - 2), look: V(end.x, 0, end.z + 6) };
  const m = await flyBottle(from, to, G.me.color);
  // 떨어진 병이 물결을 타고 바다 위 제자리로 흘러감 → 다른 병들 사이에 '내 병'으로 남음
  const home = G.W.bottleHome(res.sent);
  const dest = V(home.x, -0.36, home.z);
  G.cam.override = { pos: V(end.x - 2, 4.2, end.z - 3), look: to.clone(), update() { this.look.lerp(m.position, 0.06); } };
  await tween(G.reduce ? 300 : 2600, (k) => { m.position.lerpVectors(to, dest, k); m.position.y = -0.36 + Math.sin(k * 14) * 0.06; }, easeInOut);
  G.scene.remove(m);
  applyState({ ok: true, world: res.world, me: res.me });
  toast('내 병이 바다를 떠다녀요 · 누가 주우면 알려 드릴게요', 3000); sfx.chime();
  await wait(700);
  const left = mineB().picksLeft;
  const s = openModal(`<p class="big-msg">병이 바다로 떠나갔어요</p><p class="sub center">바다에는 다른 사람들이 띄운 병도 떠다녀요</p>
    <div class="row center">${left > 0 ? `<button class="btn btn-primary" type="button" id="pick" autofocus>🫙 다른 병 줍기 ${left}/${BOTTLE_PICKS}</button>` : ''}<button class="btn" type="button" id="ok">닫기</button></div>`, { center: true, onClose: finish });
  s.querySelector('#ok').addEventListener('click', () => closeModal());
  s.querySelector('#pick')?.addEventListener('click', () => { closeModal(true); G.cam.override = sideCam(); pickFlow(); });
}

// ── 줍기: 떠다니는 병 하나가 부두로 흘러와 눈사람이 건져 올림
async function pickFlow() {
  const res = await api('/bottle/pick', {});
  if (!res.ok) {
    const s = openModal(`<p class="big-msg">${esc(res.code === 'offline' ? '병을 줍지 못했어요' : res.msg)}</p><div class="row center">${res.code === 'offline' ? '<button class="btn btn-primary" type="button" id="again">다시 해 보기</button>' : ''}<button class="btn" type="button" id="ok">닫기</button></div>`, { center: true, onClose: finish });
    s.querySelector('#ok').addEventListener('click', () => closeModal());
    s.querySelector('#again')?.addEventListener('click', () => { closeModal(true); pickFlow(); });
    return;
  }
  const b = res.got, P = G.player;
  send({ t: 'fx', kind: 'pick', d: { id: b.id } });
  // 바다의 그 병(없으면 비슷한 병)이 부두 끝으로 흘러옴
  let m = G.W.bottleMesh(b.id);
  const start = m ? m.position.clone() : V(end.x + 3, -0.36, end.z + 7);
  if (m) { m.userData.held = true; m.parent.remove(m); } else m = bottleObj(b.admin ? -1 : b.color);
  G.scene.add(m); held = m;
  const near = V(end.x + 0.6, -0.36, end.z + 1.6);
  G.cam.override = { pos: V(end.x - 2.4, DOCK.y + 2.4, end.z - 1.2), look: start.clone(), update() { this.look.lerp(m.position, 0.08); } };
  sfx.splash();
  await tween(G.reduce ? 300 : 2200, (k) => { m.position.lerpVectors(start, near, k); m.position.y = -0.36 + Math.sin(k * 16) * 0.07; m.rotation.set(0, k * 2, Math.PI / 2 - 0.25); }, easeOut);
  // 눈사람이 팔을 뻗어 건져 올림
  P.throw(); sfx.plop();
  const hand = V(end.x + 0.25, DOCK.y + 0.95, end.z + 0.25);
  await tween(600, (k) => { m.position.lerpVectors(near, hand, k); m.position.y += Math.sin(Math.PI * k) * 0.5; m.rotation.z = (Math.PI / 2 - 0.25) * (1 - k); }, easeOut);
  P.setExpr('wow', 1200); sfx.pop();
  await wait(300);
  clearHeld();
  applyState({ ok: true, world: res.world, me: res.me });
  showLetter(b, true);
}
function clearHeld() { if (held) { G.scene.remove(held); held = null; } }
function fadeAway(m) { m.userData.held = true; tween(800, (k) => { m.position.y = -0.36 - k * 0.5; }, linear).then(() => m.parent?.remove(m)); }

// 쪽지: 글, 보낸 사람 아이디와 색, 띄운 날짜. '잘 받았어요 ♡'(한 번), '신고', '하나 더', '닫기'
function showLetter(b, fresh = false) {
  if (!b) { finish(); return; }
  const left = mineB().picksLeft;
  const who = b.admin ? `<div class="read-who"><i class="dot" style="background:#c9b48a"></i><span>소복소복 마을</span></div>` : `<div class="read-who">${colorDot(b.color)}<span>${esc(b.uid)}</span></div>`;
  const s = openModal(`${fresh ? '<p class="sub center" style="margin:0 0 10px">병을 주웠어요! 쪽지를 펼쳐 볼게요</p>' : ''}<div class="note" style="--who:${b.admin ? '#c9b48a' : colorHex(b.color)}">${who}<p class="read-text">${esc(b.text)}</p><p class="read-meta">${fmtDate(b.created)}에 띄운 병</p></div>
    <div class="row">${b.admin ? '' : '<button class="btn btn-ghost" type="button" id="rep">신고</button>'}<button class="btn" type="button" id="heart" ${b.hearted ? 'disabled' : ''}>${b.hearted ? '잘 받았어요 ♥' : '잘 받았어요 ♡'}</button>
    ${left > 0 ? `<button class="btn" type="button" id="more">🫙 하나 더 ${left}/${BOTTLE_PICKS}</button>` : ''}<button class="btn btn-primary" type="button" id="ok">닫기</button></div>`, { center: true, onClose: finish });
  s.querySelector('#ok').addEventListener('click', () => closeModal());
  s.querySelector('#more')?.addEventListener('click', () => { closeModal(true); G.cam.override = sideCam(); pickFlow(); });
  s.querySelector('#heart').addEventListener('click', async (e) => {
    e.target.disabled = true; e.target.textContent = '잘 받았어요 ♥'; sfx.ding();
    const r = await api('/bottle/heart', { id: b.id });
    if (r.ok) { b.hearted = true; if (G.mine?.bottle?.last?.id === b.id) G.mine.bottle.last.hearted = true; }
  });
  s.querySelector('#rep')?.addEventListener('click', async () => {
    const r = await api('/report', { kind: 'bottle', id: b.id });
    if (!r.ok) { toast(r.msg || '신고하지 못했어요'); return; }
    if (r.me) applyState({ ok: true, me: r.me });
    toast('신고했어요. 이 병은 줍기 횟수에서 빼 드릴게요', 2800);
    closeModal(true); G.cam.override = sideCam();
    if (mineB().picksLeft > 0) pickFlow(); else finish();
  });
}
