// 👕 옷장: 오른쪽 아래 버튼을 누르면 내 눈사람 앞으로 카메라가 와서, 모자·얼굴·목·옷·손과 색을 몇 번이든 갈아입혀요.
// 고르는 대로 바로 입어 보고, 닫을 때 저장해서 같은 방 사람들에게도 새 모습이 보여요.
import * as THREE from 'three';
import { G, esc } from './game.js';
import { api, send } from './net.js';
import { cam } from './player.js';
import { toast } from './ui.js';
import { sfx, wake } from './sound.js';
import { OUTFIT, SLOTS, WEAR, COLORS, cleanLook } from '../shared/rules.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
let st = null; // 열려 있는 동안의 상태
export const closetOpen = () => !!st;

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const swatch = (hex, on, label, data) => `<button type="button" class="wr-sw${on ? ' on' : ''}" style="--c:${hex}" aria-label="${label}" aria-pressed="${on}" ${data}></button>`;

export function openCloset() {
  if (st || !G.player || G.busy || !G.me) return;
  wake(); sfx.tap();
  const P = G.player;
  const start = { look: cleanLook(G.me.look, G.me.color, G.me.hat), color: G.me.color };
  // 눈사람이 지금 카메라 쪽으로 돌아서요. 그래야 카메라가 몸을 뚫고 지나가지 않고 앞으로 다가갔다 물러나요
  const face = cam.yaw + cam.dragYaw + Math.PI;
  st = { look: structuredClone(start.look), color: start.color, tab: 'hat', start, heading: P.heading, face };
  P.heading = face;
  G.busy = true; document.body.classList.add('dressing');
  G.autoPath = null;
  // 카메라: 눈사람 얼굴 앞에서. 넓은 화면은 오른쪽에 옷장이 있으니 눈사람을 왼쪽에, 휴대폰은 아래 옷장 위쪽에 보이게
  const place = () => {
    const h = st.face, f = V(Math.sin(h), 0, Math.cos(h)), r = V(f.z, 0, -f.x), wide = innerWidth > 720;
    const pos = P.pos.clone().addScaledVector(f, wide ? 2.35 : 2.9).add(V(0, 0.95, 0)), look = P.pos.clone().add(V(0, 0.55, 0));
    if (wide) { pos.addScaledVector(r, 0.62); look.addScaledVector(r, 0.62); } else { look.y -= 0.62; pos.y += 0.05; }
    cam.override = { pos, look, fast: true };
  };
  place(); addEventListener('resize', place); st.place = place;
  // 화면을 끌면 눈사람이 빙글 돌아요
  G.skyDrag = (dx) => { P.heading -= dx * 0.012; };

  const el = document.createElement('div'); el.className = 'closet'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '옷장');
  el.innerHTML = `<div class="wr-head"><h2>옷장</h2><p>마음에 드는 걸 골라 입어 봐요</p><button type="button" class="wr-x" aria-label="옷장 닫기">✕</button></div>
    <div class="wr-tabs" role="tablist">${SLOTS.map((k) => `<button type="button" role="tab" data-tab="${k}">${OUTFIT[k].name}</button>`).join('')}<button type="button" role="tab" data-tab="color">내 색</button></div>
    <div class="wr-body"></div>
    <div class="wr-foot"><button type="button" class="btn btn-ghost" data-do="reset">처음대로</button><button type="button" class="btn btn-primary" data-do="done">다 입었어요</button></div>`;
  document.body.appendChild(el); st.el = el;
  requestAnimationFrame(() => el.classList.add('in'));

  const draw = () => {
    el.querySelectorAll('.wr-tabs button').forEach((b) => { const on = b.dataset.tab === st.tab; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
    const body = el.querySelector('.wr-body');
    if (st.tab === 'color') {
      body.innerHTML = `<p class="wr-cap">이름 옆 점, 지도, 소원 오너먼트에 쓰는 내 색이에요</p>
        <div class="wr-sws big">${COLORS.map((c, i) => swatch(c.hex, i === st.color, c.name, `data-me="${i}"`)).join('')}</div>`;
      return;
    }
    const [item, color] = st.look[st.tab], O = OUTFIT[st.tab];
    const plain = st.tab === 'hand' ? false : item === 0; // 없음이면 색 고르기는 숨겨요
    body.innerHTML = `<div class="wr-items">${O.items.map((n, i) => `<button type="button" class="wr-it${i === item ? ' on' : ''}" data-it="${i}" aria-pressed="${i === item}">${esc(n)}</button>`).join('')}</div>
      ${plain || (st.tab === 'hand' && item === 0) ? '' : `<p class="wr-cap">${esc(O.items[item])} 색</p><div class="wr-sws">${WEAR.map((c, i) => swatch(c.hex, i === color, c.name, `data-c="${i}"`)).join('')}</div>`}`;
  };
  const apply = (hop = true) => {
    P.dressUp(st.look, st.color, G.me.gender);
    if (hop && !G.reduce) P.jump(0.14);
    document.documentElement.style.setProperty('--me', COLORS[st.color].hex);
  };
  el.addEventListener('click', (e) => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.tab) { sfx.tap(); st.tab = t.dataset.tab; draw(); return; }
    if (t.dataset.it !== undefined) { sfx.tap(); st.look[st.tab] = [+t.dataset.it, st.look[st.tab][1]]; draw(); apply(); return; }
    if (t.dataset.c !== undefined) { sfx.tap(); st.look[st.tab] = [st.look[st.tab][0], +t.dataset.c]; draw(); apply(); return; }
    if (t.dataset.me !== undefined) { sfx.tap(); const old = st.color, c = +t.dataset.me; st.color = c; for (const k of SLOTS) if (st.look[k][1] === old) st.look[k] = [st.look[k][0], c]; draw(); apply(); return; } // 내 색으로 입던 것들도 함께 바꿔요
    if (t.dataset.do === 'reset') { sfx.tap(); st.look = structuredClone(st.start.look); st.color = st.start.color; draw(); apply(); return; }
    if (t.dataset.do === 'done' || t.classList.contains('wr-x')) closeCloset();
  });
  st.key = (e) => { if (e.key === 'Escape' && !e.target.closest?.('input,textarea')) { e.preventDefault(); closeCloset(); } };
  addEventListener('keydown', st.key);
  draw();
  el.querySelector('.wr-tabs button')?.focus({ preventScroll: true });
}

export async function closeCloset() {
  if (!st) return;
  const s = st; st = null;
  removeEventListener('keydown', s.key); removeEventListener('resize', s.place);
  s.el.classList.remove('in'); setTimeout(() => s.el.remove(), 260);
  G.skyDrag = null; cam.override = null; G.busy = false; document.body.classList.remove('dressing');
  if (G.player) G.player.heading = s.heading; // 원래 보던 쪽으로
  G.refreshButton?.();
  if (same(s.look, s.start.look) && s.color === s.start.color) return;
  const r = await api('/look', { look: s.look, color: s.color });
  if (!r.ok) { // 저장하지 못하면 원래대로
    G.player?.dressUp(s.start.look, s.start.color, G.me.gender); document.documentElement.style.setProperty('--me', COLORS[s.start.color].hex);
    toast(r.code === 'offline' ? '마을에 닿지 않아 옷을 저장하지 못했어요. 조금 뒤에 다시 입어 봐요' : r.msg || '옷을 저장하지 못했어요', 3000); return;
  }
  G.me.look = r.look; G.me.color = r.color; localStorage.setItem('sobok:me', JSON.stringify(G.me));
  send({ t: 'look', look: r.look, color: r.color, gender: G.me.gender });
  sfx.sparkle(); toast('새 옷이 잘 어울려요', 1800);
}
