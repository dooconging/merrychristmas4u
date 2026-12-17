// ⭐ 1. 트리 광장 · 소원 달기
import * as THREE from 'three';
import { G, tween, wait, fmtDate, esc, hideLocal } from '../game.js';
import { api, applyState, poll } from '../net.js';
import { openModal, closeModal, textField, toast, whoLine, sfx } from '../ui.js';
import { COLORS, LIGHTS, ORN_SHAPES, kstDay } from '../../shared/rules.js';
import { begin, finish, V, serverDown } from './common.js';
import { cam } from '../player.js';
import { send } from '../net.js';

const SHAPES = ORN_SHAPES;
const isMine = (w) => w.id === G.mine?.wish?.id; // 소원에는 쓴 사람의 아이디가 없어서 내 소원 번호로 알아봐요
const svg = (i, c) => [
  `<svg viewBox="-12 -12 24 24"><path d="M0-10 2.9-3.9 9.5-3.1 4.6 1.5 5.9 8.1 0 4.8-5.9 8.1-4.6 1.5-9.5-3.1-2.9-3.9Z" fill="${c}" stroke="rgba(0,0,0,.12)" stroke-width=".6" stroke-linejoin="round"/></svg>`,
  `<svg viewBox="-12 -12 24 24"><rect x="-2" y="-11" width="4" height="3" rx="1" fill="#d9b25a"/><circle r="8.5" cy="1.5" fill="${c}"/><circle r="2" cx="-3" cy="-2" fill="#fff" opacity=".7"/></svg>`,
  `<svg viewBox="-12 -12 24 24"><path d="M-8 6c0-2 1.5-3 1.5-7a6.5 6.5 0 0 1 13 0c0 4 1.5 5 1.5 7Z" fill="${c}"/><circle cy="8" r="2.2" fill="#d9b25a"/><circle cy="-9" r="1.5" fill="#d9b25a"/></svg>`,
  `<svg viewBox="-12 -12 24 24"><path d="M0 9C-3-1-10-2-10-6.3c0-3 2.4-5 5-5 2.3 0 4 1.4 5 3.3 1-1.9 2.7-3.3 5-3.3 2.6 0 5 2 5 5C10-2 3-1 0 9Z" fill="${c}"/><circle r="1.8" cx="-4.6" cy="-6" fill="#fff" opacity=".6"/></svg>`,
  `<svg viewBox="-12 -12 24 24"><g stroke="${c}" stroke-width="2.2" stroke-linecap="round" fill="none">${[0, 60, 120].map((r) => `<path transform="rotate(${r})" d="M0-10V10M0-6.5-2.8-9.3M0-6.5 2.8-9.3M0 6.5-2.8 9.3M0 6.5 2.8 9.3"/>`).join('')}</g><circle r="2.4" fill="${c}"/></svg>`,
][i];

export const tree = {
  key: 'tree',
  button() {
    const alt = { icon: '💌', label: '모두의 소원 보기' }; // 공개로 단 소원을 한 장씩 넘겨 읽어요
    if (serverDown()) return null;
    const w = G.mine?.wish;
    if (!w) return { label: '소원 달기', alt };
    if (w.editsLeft <= 0) return { label: '내 소원 고치기', state: 'gray', sub: '내일 또 고칠 수 있어요', alt };
    return { label: '내 소원 고치기', sub: `오늘 ${w.editsLeft}번 고칠 수 있어요`, alt };
  },

  alt() { browse(); },

  async start() {
    const W = G.W, P = G.player;
    const a = Math.atan2(P.pos.x, P.pos.z), H = 9 + 3 * W.tiers;
    const r = 3.3 + 0.22 * (W.tiers - 1) + 1.6;
    // 카메라가 뒤로 물러나 트리 전체가 보임, 눈사람은 트리 앞 2m로
    await begin('tree', { x: Math.sin(a) * r, z: Math.cos(a) * r, face: a + Math.PI, camera: { pos: V(Math.sin(a) * (H * 1.25 + 6), H * 0.42 + 2, Math.cos(a) * (H * 1.25 + 6)), look: V(0, H * 0.45, 0) } });
    const mine = G.mine?.wish;
    let shape = mine ? mine.shape : 0, pub = mine ? !!mine.public : true;
    let color = mine?.color ?? G.me.color, light = mine?.light ?? 0;
    const me = () => COLORS[color].hex;

    // 1단계: 오너먼트 꾸미기(모양, 색, 불빛)
    const pick = () => {
      const s = openModal(`<h2>${mine ? '내 소원 고치기' : '오너먼트 꾸미기'}</h2><p class="sub">소원나무에 걸 오너먼트의 모양과 색, 불빛을 골라요.</p>
        <div class="orn-stage" id="orn-stage"></div>
        <div class="orn-row"><span class="orn-k">모양</span><div class="shapes">${SHAPES.map((n, i) => `<button class="shape" type="button" aria-pressed="${i === shape}" data-i="${i}">${svg(i, me())}<span>${n}</span></button>`).join('')}</div></div>
        <div class="orn-row"><span class="orn-k">색</span><div class="dots" id="dot-color">${COLORS.map((c, i) => `<button type="button" class="dot" style="--c:${c.hex}" aria-label="${c.name}" title="${c.name}" aria-pressed="${i === color}" data-i="${i}"></button>`).join('')}</div></div>
        <div class="orn-row"><span class="orn-k">불빛</span><div class="dots lights" id="dot-light">${LIGHTS.map((c, i) => `<button type="button" class="dot glow" style="--c:${c.hex}" aria-label="${c.name}" title="${c.name}" aria-pressed="${i === light}" data-i="${i}"></button>`).join('')}</div></div>
        <div class="row"><button class="btn btn-primary" type="button" id="next">다음<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button></div>`, { onClose: finish });
      const stage = s.querySelector('#orn-stage');
      const draw = () => {
        stage.style.setProperty('--glow', LIGHTS[light].hex);
        stage.innerHTML = `${svg(shape, me())}<span>${COLORS[color].name} ${SHAPES[shape]} · ${LIGHTS[light].name}</span>`;
        s.querySelectorAll('.shape').forEach((b) => { b.querySelector('svg').outerHTML = svg(+b.dataset.i, me()); });
      };
      s.querySelectorAll('.shape').forEach((b) => b.addEventListener('click', () => {
        shape = +b.dataset.i; s.querySelectorAll('.shape').forEach((x) => x.setAttribute('aria-pressed', x === b)); sfx.bell(); draw();
      }));
      const dots = (id, set) => s.querySelectorAll(`#${id} .dot`).forEach((b) => b.addEventListener('click', () => {
        set(+b.dataset.i); s.querySelectorAll(`#${id} .dot`).forEach((x) => x.setAttribute('aria-pressed', x === b)); sfx.tap(); draw();
      }));
      dots('dot-color', (i) => { color = i; });
      dots('dot-light', (i) => { light = i; });
      draw();
      s.querySelector('#next').addEventListener('click', write);
    };
    // 2단계: 소원 카드(40자, 3줄), 공개/비밀
    const pubNote = () => (pub ? '모두가 소원을 읽을 수 있어요. 아이디는 보이지 않아요' : '오너먼트만 보이고 글은 나만 볼 수 있어요');
    const write = () => {
      const s = openModal(`<h2>소원 카드</h2>
        <div class="card" style="--me:${me()}"><div class="card-top"><span>나의 소원</span><span>${fmtDate(Date.now())}</span></div><div id="f" data-ph="당신의 작은 바람을 들려주세요" data-label="소원"></div></div>
        <div class="seg" role="group" aria-label="공개 범위"><button type="button" data-p="1" aria-pressed="${pub}">공개</button><button type="button" data-p="0" aria-pressed="${!pub}">비밀</button></div>
        <p class="sub" id="pub-note" style="margin:8px 2px 0">${pubNote()}</p>
        <p class="err"></p>
        <div class="row between"><button class="btn btn-ghost" type="button" id="back"><svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>모양 바꾸기</button><button class="btn btn-primary" type="button" id="hang">소원나무에 달기</button></div>`, { onClose: finish });
      const f = textField(s, '#f', 'wish');
      if (mine) f.value = mine.text;
      s.querySelectorAll('.seg button').forEach((b) => b.addEventListener('click', () => {
        pub = b.dataset.p === '1'; s.querySelectorAll('.seg button').forEach((x) => x.setAttribute('aria-pressed', x === b));
        s.querySelector('#pub-note').textContent = pubNote();
      }));
      s.querySelector('#back').addEventListener('click', pick);
      const hang = s.querySelector('#hang');
      hang.addEventListener('click', async () => {
        hang.disabled = true;
        const text = (await f.final()).trim();
        if (!text) { s.querySelector('.err').textContent = '소원을 적어 주세요'; hang.disabled = false; return; }
        const res = await api('/wish', { shape, text, public: pub, color, light });
        if (!res.ok) { // 저장이 안 되면 카드를 닫지 않고 다시 보내기
          s.querySelector('.err').textContent = res.code === 'offline' ? '보내지 못했어요. 다시 보낼까요?' : res.msg;
          hang.textContent = res.code === 'offline' ? '다시 보내기' : '소원나무에 달기'; hang.disabled = false; return;
        }
        closeModal(true);
        await hangAnimation(res, shape, color, light);
        finish();
      });
    };
    pick();
  },

  onFx(peer, kind, d) {
    if (kind === 'wish') { peer.sm.jump(); setTimeout(async () => { await poll(); const p = G.W.slotPos(d.tree, d.slot); G.W.burst(p, { n: 18, up: 0.8, speed: 1 }); }, 900); }
    if (kind === 'grow') setTimeout(poll, 300);
  },

  // 오너먼트를 눌러 읽기(트리에서 12m 안)
  read(w) {
    const mineW = isMine(w);
    const text = mineW ? G.mine.wish.text : w.text;
    const body = !w.public && !mineW
      ? `<p class="lock">🔒 비밀 소원이에요</p>`
      : `<p class="read-text">${esc(text)}</p>${!w.public ? '<p class="read-meta">🔒 비밀 소원 · 나에게만 보여요</p>' : ''}`;
    const s = openModal(`${mineW ? whoLine(G.me.id, w.color) : ''}${body}<p class="read-meta">${fmtDate(w.updated)}에 단 소원</p>
      <div class="row">${mineW ? '' : '<button class="btn btn-ghost" type="button" id="rep">신고</button>'}<button class="btn" type="button" id="ok">닫기</button></div>`, { center: true });
    s.querySelector('#ok').addEventListener('click', () => closeModal());
    s.querySelector('#rep')?.addEventListener('click', async () => {
      hideLocal('wish:' + w.id); closeModal();
      G.W.setWishes({ ...G.world, wishes: G.world.wishes.filter((x) => !G.hidden.has('wish:' + x.id)) });
      toast('신고했어요. 내 화면에서 숨겼어요');
      await api('/report', { kind: 'wish', id: w.id });
    });
  },
};

async function hangAnimation(res, shape, color, light) {
  const W = G.W, P = G.player;
  if (res.edited) {
    applyState({ ok: true, world: res.world, me: res.me });
    const w = G.mine.wish; const p = W.slotPos(w.tree, w.slot);
    W.burst(p, { n: 30 }); sfx.sparkle(); toast('소원을 다시 적었어요.'); P.setExpr('smile', 1500);
    await wait(900);
    return;
  }
  // 카드가 접히며 오너먼트로 바뀌고, 눈사람이 깡충 뛰면 오너먼트가 내 자리까지 날아가 걸림(3초)
  const growing = res.grew;
  const from = W.tiers, to = res.world.tiers;
  const target = W.slotPos(res.tree, res.slot, growing ? to : W.tiers);
  const m = W.makeOrnament(shape, COLORS[color].hex, LIGHTS[light].hex);
  const start = P.pos.clone().add(V(0, 1.1, 0)); m.position.copy(start); G.scene.add(m);
  P.jump(); sfx.whoosh();
  send({ t: 'fx', kind: 'wish', d: { tree: res.tree, slot: res.slot, shape, color, light } });
  await wait(300);
  if (growing) {
    send({ t: 'fx', kind: 'grow', d: {} });
    await W.growTree(from, to, tween);
  }
  const mid = start.clone().lerp(target, 0.5).add(V(0, 2.5, 0));
  await tween(1400, (k) => { const a = start.clone().lerp(mid, k), b = mid.clone().lerp(target, k); m.position.copy(a.lerp(b, k)); m.rotation.y = k * 8; });
  G.scene.remove(m);
  applyState({ ok: true, world: res.world, me: res.me });
  W.burst(target, { n: 34 }); sfx.ding(); sfx.sparkle();
  toast('당신의 바람이 좋은 곳에 닿기를.', 2800); P.setExpr('smile', 1600);
  await wait(900);
}
export const today = kstDay;

// 모두의 소원 보기: '공개'로 단 소원만, 한 장씩 넘겨 읽어요.
//   넘길 때마다 카메라가 트리를 돌아 그 오너먼트 앞으로 날아가고, 오너먼트가 반짝여요. 비밀 소원은 나오지 않아요.
function browse() {
  const W = G.W;
  const list = (G.world?.wishes || []).filter((w) => w.public && w.text && !isMine(w) && !G.hidden.has('wish:' + w.id));
  for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } // 매번 다른 순서로
  G.busy = true; G.acting = 'tree-read'; G.autoPath = null; document.body.classList.add('acting');
  const fly = (w) => {
    const p = W.slotPos(w.tree, w.slot), c = W.treeCenter(w.tree);
    let dx = p.x - c.x, dz = p.z - c.z; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
    const d = w.tree === 0 ? 6.5 : 4.5; // 오너먼트 앞 몇 m에서, 살짝 위에서 내려다보게
    cam.override = { pos: V(p.x + dx * d, p.y + 1.2, p.z + dz * d), look: V(p.x, p.y - 1.1, p.z) }; // 카드에 가리지 않게 오너먼트가 화면 위쪽에 오도록
    setTimeout(() => { if (G.acting === 'tree-read') { W.burst(p, { n: 22, up: 0.6, speed: 0.7, size: 0.09, life: 1.1 }); sfx.bell(); } }, 520);
  };
  if (!list.length) {
    const s = openModal(`<h2>💌 모두의 소원</h2><p class="sub">아직 공개로 걸린 소원이 없어요.<br>내 소원을 공개로 달면 여기에서 모두가 함께 읽을 수 있어요.</p>
      <div class="row"><button class="btn" type="button" id="ok">닫기</button></div>`, { onClose: finish });
    s.querySelector('#ok').addEventListener('click', () => closeModal());
    return;
  }
  let i = 0;
  const s = openModal(`<div class="wish-head"><h2>💌 모두의 소원</h2><span class="wish-count" aria-live="polite"></span></div>
    <div class="wish-card" id="wc"></div>
    <div class="wish-nav">
      <button class="btn btn-ghost wish-arrow" type="button" id="prev" aria-label="이전 소원"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>
      <button class="btn btn-ghost wish-rep" type="button" id="rep">신고</button>
      <button class="btn btn-primary wish-arrow" type="button" id="next" aria-label="다음 소원"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>
    </div>`, { onClose: finish });
  s.classList.add('wish-sheet');
  const card = s.querySelector('#wc');
  const show = (dir = 0) => {
    const w = list[i];
    s.querySelector('.wish-count').textContent = `${i + 1} / ${list.length}`;
    card.classList.remove('in-l', 'in-r'); void card.offsetWidth; if (dir) card.classList.add(dir > 0 ? 'in-r' : 'in-l');
    card.innerHTML = `<p class="read-text">${esc(w.text)}</p><p class="read-meta">${fmtDate(w.updated)}에 단 소원</p>`;
    s.querySelector('#prev').disabled = list.length < 2; s.querySelector('#next').disabled = list.length < 2;
    fly(w);
  };
  const go = (d) => { i = (i + d + list.length) % list.length; sfx.tap(); show(d); };
  s.querySelector('#prev').addEventListener('click', () => go(-1));
  s.querySelector('#next').addEventListener('click', () => go(1));
  // 화면을 옆으로 쓸어 넘겨도 돼요
  let sx = null; card.addEventListener('pointerdown', (e) => { sx = e.clientX; });
  card.addEventListener('pointerup', (e) => { if (sx !== null && Math.abs(e.clientX - sx) > 40) go(e.clientX < sx ? 1 : -1); sx = null; });
  s.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); });
  s.querySelector('#rep').addEventListener('click', async () => {
    const w = list[i]; hideLocal('wish:' + w.id);
    G.W.setWishes({ ...G.world, wishes: G.world.wishes.filter((x) => !G.hidden.has('wish:' + x.id)) });
    api('/report', { kind: 'wish', id: w.id }); toast('신고했어요. 내 화면에서 숨겼어요');
    list.splice(i, 1); if (!list.length) { closeModal(); return; } i %= list.length; show(1);
  });
  show();
}
