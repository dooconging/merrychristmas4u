// 💬 채팅: 같은 방 사람들과 짧은 말 나누기.
// 쓸 수 없는 말은 서버가 #으로 바꿔서 모두에게 보내요. 내 말은 지울 수 있고, 다른 사람 말은 신고할 수 있어요.
// 신고한 말은 내 화면에서 바로 가려지고, 서로 다른 세 사람이 신고하면 모두의 화면에서 가려져요.
import { G, esc } from './game.js';
import { send } from './net.js';
import { $, toast } from './ui.js';
import { sfx } from './sound.js';
import { COLORS, LIMITS, clip, contactKind, CONTACT_MSG } from '../shared/rules.js';

const MAX = 50, FADE_MS = 12000;
const log = $('#chat-log'), form = $('#chat-form'), input = $('#chat-input'), box = $('#chat'), btn = $('#chat-btn');
const msgs = new Map(); // id → { uid, el }
const reported = new Set(JSON.parse(sessionStorage.getItem('sobok:reported-chat') || '[]'));
let lastSend = 0;

export const chatOpen = () => box.classList.contains('open');
export function openChat() {
  if (!G.player) return;
  box.classList.add('open'); form.hidden = false; btn.setAttribute('aria-pressed', 'true'); btn.setAttribute('aria-label', '채팅 닫기');
  log.scrollTop = log.scrollHeight;
  input.focus({ preventScroll: true }); // 연 키(Enter)는 main.js에서 기본 동작을 막아 둬서 바로 옮겨도 돼요
}
export function closeChat() {
  box.classList.remove('open'); form.hidden = true; btn.setAttribute('aria-pressed', 'false'); btn.setAttribute('aria-label', '채팅 열기');
  closeMenus(); input.blur();
}
btn.addEventListener('click', () => { sfx.tap(); chatOpen() ? closeChat() : openChat(); });

function doSend() {
  const text = clip(input.value, LIMITS.chat).replace(/\s+/g, ' ').trim();
  if (!text) { closeChat(); return; }
  if (!G.online) { toast('마을에 다시 연결되면 보낼 수 있어요', 2200); return; }
  if (contactKind(text)) { toast(CONTACT_MSG, 3200); input.classList.remove('nope'); void input.offsetWidth; input.classList.add('nope'); return; } // 보내지 않고 글은 그대로 두어 고칠 수 있게
  const now = performance.now();
  if (now - lastSend < 1000) { toast('조금 천천히 말해 주세요', 1600); return; }
  lastSend = now;
  send({ t: 'chat', text });
  input.value = '';
  if (matchMedia('(pointer:fine)').matches) closeChat(); // 키보드로 쓰면 보내고 바로 걷기로
}
form.addEventListener('submit', (e) => { e.preventDefault(); doSend(); });
input.addEventListener('input', () => input.classList.remove('nope'));
input.addEventListener('keydown', (e) => {
  e.stopPropagation(); // 쓰는 동안에는 걷기·점프 같은 키가 움직이지 않게
  if (e.key === 'Escape') { e.preventDefault(); closeChat(); return; }
  // 한글을 조합하는 중에 누른 Enter는 글자를 마무리하는 데 쓰여요
  if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); doSend(); }
});
input.addEventListener('input', () => { const c = clip(input.value, LIMITS.chat); if (c !== input.value) input.value = c; });

// ── 받은 말
function line(m) {
  const li = document.createElement('li'); li.dataset.id = m.id;
  const mine = m.uid === G.me?.id;
  li.className = mine ? 'mine' : '';
  li.innerHTML = `<button type="button" class="cl-body"><i class="dot" style="background:${COLORS[m.color]?.hex || '#bbb'}"></i><b>${esc(m.uid)}</b><span class="cl-text">${esc(m.text)}</span></button>
    <span class="cl-menu" hidden>${mine ? '<button type="button" data-do="del">지우기</button>' : '<button type="button" data-do="report">신고하기</button>'}</span>`;
  return li;
}
export function addChat(m, { quiet = false } = {}) {
  if (!m || !m.id || msgs.has(m.id)) return;
  if (reported.has(m.id)) return;
  const li = line(m);
  msgs.set(m.id, { uid: m.uid, el: li });
  log.appendChild(li);
  while (log.children.length > MAX) { const old = log.firstElementChild; msgs.delete(+old.dataset.id); old.remove(); }
  if (!quiet) {
    li.classList.add('fresh');
    setTimeout(() => li.classList.add('old'), FADE_MS);
    const near = log.scrollHeight - log.scrollTop - log.clientHeight < 80;
    if (near || !chatOpen()) log.scrollTop = log.scrollHeight;
    // 머리 위 말풍선
    const sm = m.uid === G.me?.id ? G.player : G.peers.get(m.uid)?.sm;
    sm?.say?.(m.text, m.id);
    if (m.uid !== G.me?.id) sfx.tap?.();
  } else li.classList.add('old');
}
export function removeChat(id, uid, note) {
  const it = msgs.get(id); if (!it || (uid && it.uid !== uid)) return;
  const sm = it.uid === G.me?.id ? G.player : G.peers.get(it.uid)?.sm;
  sm?.unsay?.(id);
  if (note) { it.el.className = 'gone'; it.el.innerHTML = `<span class="cl-gone">${note}</span>`; setTimeout(() => it.el.classList.add('old'), 4000); }
  else { it.el.remove(); msgs.delete(id); }
}
export function resetChat(list = []) {
  for (const id of [...msgs.keys()]) { msgs.get(id).el.remove(); msgs.delete(id); }
  list.forEach((m) => addChat(m, { quiet: true }));
}

// ── 말 눌러서 지우기·신고하기
function closeMenus(except) { log.querySelectorAll('.cl-menu:not([hidden])').forEach((m) => { if (m !== except) { m.hidden = true; m.closest('li')?.classList.remove('picked'); } }); }
log.addEventListener('click', (e) => {
  if (!chatOpen()) return;
  const li = e.target.closest('li'); if (!li || li.classList.contains('gone')) return;
  const id = +li.dataset.id, it = msgs.get(id); if (!it) return;
  const menu = li.querySelector('.cl-menu');
  const act = e.target.closest('[data-do]')?.dataset.do;
  if (!act) { closeMenus(menu); menu.hidden = !menu.hidden; li.classList.toggle('picked', !menu.hidden); if (!menu.hidden) menu.querySelector('button')?.focus({ preventScroll: true }); return; }
  sfx.tap();
  if (act === 'del') { send({ t: 'chat-del', id }); removeChat(id, G.me.id); return; }
  if (act === 'report') { menu.innerHTML = '<span>이 말을 신고할까요?</span><button type="button" data-do="report-yes">신고</button><button type="button" data-do="cancel">취소</button>'; menu.querySelector('[data-do=report-yes]').focus({ preventScroll: true }); return; }
  if (act === 'cancel') { menu.hidden = true; li.classList.remove('picked'); menu.innerHTML = '<button type="button" data-do="report">신고하기</button>'; return; }
  if (act === 'report-yes') {
    send({ t: 'chat-report', id });
    reported.add(id); try { sessionStorage.setItem('sobok:reported-chat', JSON.stringify([...reported].slice(-200))); } catch {}
    removeChat(id, null, '신고한 말은 가렸어요');
    toast('신고했어요. 살펴볼게요', 2000);
  }
});
addEventListener('pointerdown', (e) => { if (!e.target.closest?.('#chat')) closeMenus(); });

// 서버 메시지
export function onChatMsg(m) {
  switch (m.t) {
    case 'chat': addChat(m); return true;
    case 'chat-del': removeChat(m.id, m.uid); return true;
    case 'chat-hide': removeChat(m.id, null, '여러 사람이 신고해서 가린 말이에요'); return true;
    case 'chat-slow': toast('조금 천천히 말해 주세요', 1600); return true;
    case 'chat-private': toast(CONTACT_MSG, 3200); return true;
    case 'chat-muted': toast(`연락처를 여러 번 보내려 해서 ${Math.max(1, Math.ceil((m.left || 0) / 60000))}분 동안 채팅을 쉬어요`, 3200); return true;
  }
  return false;
}
