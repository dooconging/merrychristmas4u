// 운영자 화면: 최근 글, 신고 목록, 숨기기·다시 보이기·지우기, 아이디 막기, 금지어, 유리병 속 편지와 포춘쿠키 문구(하나씩 추가·수정·삭제)
import { LIMITS, countChars } from '../shared/rules.js';
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const KIND = { wish: '트리 소원', bottle: '유리병', lantern: '풍등', chat: '채팅' };
let key = sessionStorage.getItem('sobok:admin') || '';

async function call(path, body) {
  const r = await fetch('/api/admin' + path, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', 'x-admin-key': key }, body: body ? JSON.stringify(body) : undefined });
  return r.json().catch(() => ({ ok: false, msg: '서버 답을 읽지 못했어요' }));
}
const act = async (body) => { const r = await call('/action', body); if (!r.ok) alert(r.msg); await load(); };

function rows(list) {
  if (!list.length) return '<p style="color:#565c7f">없어요</p>';
  return `<table><tr><th>종류</th><th>아이디</th><th>글</th><th>신고</th><th></th></tr>${list.map((x) => `
    <tr class="${x.hidden ? 'hid' : ''}"><td><span class="tagk">${KIND[x.kind]}</span></td><td>${esc(x.uid)}</td><td class="t">${esc(x.text)}</td>
    <td>${x.reports}${x.hidden === 1 ? ' · 신고로 숨김' : x.hidden === 2 ? ' · 운영자가 숨김' : ''}</td>
    <td class="inline">${x.hidden ? `<button class="btn sm" data-op="show" data-k="${x.kind}" data-id="${x.id}">다시 보이기</button>` : `<button class="btn sm" data-op="hide" data-k="${x.kind}" data-id="${x.id}">숨기기</button>`}
    <button class="btn sm" data-op="delete" data-k="${x.kind}" data-id="${x.id}">지우기</button><button class="btn sm btn-ghost" data-op="ban" data-uid="${esc(x.uid)}">아이디 막기</button></td></tr>`).join('')}</table>`;
}

// ── 문구 목록: 유리병 속 편지, 포춘쿠키
const LINES = {
  letter: { title: '유리병 속 편지', name: '편지', max: LIMITS.bottle[0], rows: 3, hint: '마을에서 띄우는 편지예요. 주울 병이 없을 때 도착하고, 여러 사람이 받아도 바다에 남아 있어요.', empty: '편지가 없어요. 이대로 두면 다른 사람이 띄운 병만 주울 수 있어요.' },
  fortune: { title: '포춘쿠키 문구', name: '문구', max: LIMITS.fortune[0], rows: 2, hint: '쿠키를 열면 이 가운데 하나가 나와요. 이미 마을에 들어와 있는 사람에게는 다시 들어올 때부터 보여요.', empty: '문구가 없어요. 이대로 두면 처음에 있던 기본 문구 100개가 나와요.' },
};
const lists = {};
const editing = {}; // 종류별로 고치는 중인 문구 번호
const splitLines = (t) => t.split('\n').map((x) => x.trim()).filter(Boolean);

function mountLines(kind) {
  const L = LINES[kind], box = document.createElement('section');
  box.className = 'lines'; box.id = 'lines-' + kind;
  box.innerHTML = `<h2>${L.title} <span class="ln-n"></span></h2>
    <div class="card"><p class="ln-hint">${L.hint}</p>
      <form class="ln-add"><textarea rows="2" aria-label="새 ${L.name}" placeholder="새 ${L.name}를 적어 주세요 (${L.max}자 이내)"></textarea>
        <div class="ln-foot"><span class="ln-count"></span><button class="btn btn-primary sm" type="submit">추가하기</button></div></form>
      <p class="ln-msg" role="status" aria-live="polite"></p>
      <ol class="ln-list"></ol></div>`;
  $('#app-lines').append(box);
  const add = box.querySelector('.ln-add'), ta = add.querySelector('textarea'), cnt = add.querySelector('.ln-count');
  const count = () => {
    const a = splitLines(ta.value), over = a.filter((t) => countChars(t) > L.max).length;
    cnt.textContent = a.length > 1 ? `${a.length}개를 한꺼번에 추가해요${over ? ` · ${L.max}자를 넘는 줄 ${over}개` : ''}` : a.length ? `${countChars(a[0])}/${L.max}자` : '여러 줄을 붙여 넣으면 한 줄이 하나가 돼요';
    cnt.classList.toggle('over', over > 0);
  };
  ta.addEventListener('input', count); count();
  add.addEventListener('submit', async (e) => {
    e.preventDefault();
    const before = new Set(lists[kind].map((x) => x.id));
    if (!await saveLine(kind, { op: 'line-add', text: ta.value })) return;
    ta.value = ''; count();
    const fresh = lists[kind].filter((x) => !before.has(x.id));
    say(kind, `${L.name} ${fresh.length}개를 추가했어요.`);
    flash(kind, fresh.map((x) => x.id));
  });
  ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && !e.isComposing) { e.preventDefault(); add.requestSubmit(); } });
  drawLines(kind);
}

function drawLines(kind) {
  const L = LINES[kind], box = $('#lines-' + kind), ol = box.querySelector('.ln-list'), top = ol.scrollTop;
  const open = ol.querySelector('.ln-edit'), draft = open && +open.closest('li').dataset.id === editing[kind] ? open.querySelector('textarea').value : null; // 고치던 글 지키기
  box.querySelector('.ln-n').textContent = `${lists[kind].length}개`;
  ol.innerHTML = lists[kind].map((x, i) => `<li data-id="${x.id}"><span class="ln-i">${i + 1}</span>${editing[kind] === x.id
    ? `<form class="ln-edit"><textarea rows="${L.rows}" aria-label="${i + 1}번 ${L.name} 수정">${esc(x.text)}</textarea><div class="ln-foot"><span class="ln-count"></span><button class="btn sm" type="button" data-do="cancel">취소</button><button class="btn btn-primary sm" type="submit">저장</button></div></form>`
    : `<p class="ln-t">${esc(x.text)}</p><span class="ln-btns"><button class="btn sm" type="button" data-do="edit" aria-label="${i + 1}번 수정">수정</button><button class="btn sm ln-del" type="button" data-do="del" aria-label="${i + 1}번 삭제">삭제</button></span>`}</li>`).join('') || `<li class="ln-empty">${L.empty}</li>`;
  ol.scrollTop = top;
  ol.querySelectorAll('[data-do]').forEach((b) => b.addEventListener('click', async () => {
    const id = +b.closest('li').dataset.id;
    if (b.dataset.do === 'edit') { editing[kind] = id; say(kind, ''); drawLines(kind); }
    if (b.dataset.do === 'cancel') { editing[kind] = null; say(kind, ''); drawLines(kind); }
    if (b.dataset.do === 'del') {
      const { text } = lists[kind].find((x) => x.id === id);
      b.disabled = true;
      if (!await saveLine(kind, { op: 'line-delete', id })) { b.disabled = false; return; }
      say(kind, `${L.name}를 삭제했어요.`, async () => {
        const before = new Set(lists[kind].map((x) => x.id));
        if (await saveLine(kind, { op: 'line-add', text: text.replace(/\n/g, ' ') })) { say(kind, '되돌렸어요. 목록 맨 아래에 있어요.'); flash(kind, lists[kind].filter((x) => !before.has(x.id)).map((x) => x.id)); }
      });
    }
  }));
  const f = ol.querySelector('.ln-edit'); if (!f) return;
  const ta = f.querySelector('textarea'), cnt = f.querySelector('.ln-count');
  if (draft !== null) ta.value = draft;
  const count = () => { const n = countChars(ta.value.trim()); cnt.textContent = `${n}/${L.max}자`; cnt.classList.toggle('over', n > L.max); };
  ta.addEventListener('input', count); count();
  ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
  ta.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); f.requestSubmit(); }
    if (e.key === 'Escape') f.querySelector('[data-do="cancel"]').click();
  });
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = editing[kind];
    if (!await saveLine(kind, { op: 'line-edit', id, text: ta.value }, () => { editing[kind] = null; })) return;
    say(kind, `${L.name}를 수정했어요.`); flash(kind, [id]);
  });
}

async function saveLine(kind, body, onOk) {
  const r = await call('/action', { ...body, kind }).catch(() => ({ ok: false, msg: '서버에 닿지 못했어요. 잠시 뒤에 다시 해 주세요' }));
  if (!r.ok) { say(kind, r.msg, null, true); return false; }
  onOk?.();
  lists[kind] = r.list; drawLines(kind);
  return true;
}
function say(kind, msg, undo, bad) {
  const p = $('#lines-' + kind + ' .ln-msg');
  p.textContent = msg; p.classList.toggle('bad', !!bad);
  if (!undo) return;
  const b = document.createElement('button'); b.type = 'button'; b.className = 'btn sm'; b.textContent = '되돌리기';
  b.addEventListener('click', () => { b.disabled = true; undo(); }); p.append(' ', b);
}
function flash(kind, ids) {
  const li = ids.map((id) => $(`#lines-${kind} li[data-id="${id}"]`)).filter(Boolean);
  const ol = $(`#lines-${kind} .ln-list`);
  if (li[0]) ol.scrollTop = li[0].offsetTop - ol.offsetTop - 12;
  li.forEach((x) => x.classList.add('new'));
}

async function load() {
  const d = await call('/overview');
  if (!d.ok) { $('#lerr').textContent = d.msg; $('#app').hidden = true; $('#login').hidden = false; return; }
  $('#login').hidden = true; $('#app').hidden = false;
  const c = d.counts;
  $('#app-main').innerHTML = `
    <h2>오늘 사용량 (${d.day})</h2>
    <div class="card"><b>무료 한도의 약 ${d.usage}%</b> <span style="color:#565c7f">· 80%를 넘으면 새로 오는 사람은 구경 모드로 들어와요</span><div class="meter"><i style="width:${Math.min(100, d.usage)}%;background:${d.usage >= 80 ? '#d94b4f' : '#2f9e5c'}"></i></div></div>
    <div class="stats" style="margin-top:10px">
      <div class="stat"><span>아이디</span><b>${c.users}</b></div><div class="stat"><span>트리 소원</span><b>${c.wishes}</b></div>
      <div class="stat"><span>유리병</span><b>${c.bottles}</b></div><div class="stat"><span>풍등</span><b>${c.lanterns}</b></div>
      <div class="stat"><span>동전(팻말)</span><b>${c.coins}</b></div><div class="stat"><span>오늘 탄 걱정</span><b>${c.burned}</b></div>
    </div>
    <h2>신고 목록</h2><div class="card">${rows(d.reported)}</div>
    <h2>최근 글</h2><div class="card">${rows(d.recent)}</div>
    <h2>막은 아이디</h2><div class="card"><div class="inline"><input id="ban-id" placeholder="막을 아이디"><button class="btn" id="ban-go">막기</button></div>
      <div class="chips">${d.banned.map((u) => `<button data-op="unban" data-uid="${esc(u)}" title="막기 풀기">${esc(u)} ✕</button>`).join('') || '<span style="color:#565c7f">없어요</span>'}</div></div>
    <h2>금지어 더하기</h2><div class="card"><p style="margin:0 0 8px;color:#565c7f;font-size:.88rem">처음부터 들어 있는 기본 금지어는 서버 코드(server/banned.js)에 있어요. 여기서 더한 말은 바로 적용돼요.</p>
      <div class="inline"><input id="word" placeholder="금지어"><button class="btn" id="word-go">더하기</button></div>
      <div class="chips">${d.words.map((w) => `<button data-op="unword" data-w="${esc(w)}" title="빼기">${esc(w)} ✕</button>`).join('')}</div></div>`;
  $('#app-main').querySelectorAll('[data-op]').forEach((b) => b.addEventListener('click', () => {
    const op = b.dataset.op;
    if (op === 'delete' && !confirm('이 글을 지울까요? 되돌릴 수 없어요.')) return;
    if (op === 'ban' && !confirm(`${b.dataset.uid} 아이디를 막을까요? 이 사람의 글도 모두 숨겨져요.`)) return;
    if (op === 'ban' || op === 'unban') act({ op, id: b.dataset.uid });
    else if (op === 'unword') act({ op, word: b.dataset.w });
    else act({ op, kind: b.dataset.k, id: +b.dataset.id });
  }));
  $('#ban-go').addEventListener('click', () => { const v = $('#ban-id').value.trim(); if (v && confirm(`${v} 아이디를 막을까요?`)) act({ op: 'ban', id: v }); });
  $('#word-go').addEventListener('click', () => { const v = $('#word').value.trim(); if (v) act({ op: 'word', word: v }); });
  if (!Object.keys(lists).length) for (const k of Object.keys(LINES)) { lists[k] = d.lines[k]; mountLines(k); } // 처음 한 번만: 다른 일을 해도 쓰던 글이 사라지지 않게
}

$('#login').addEventListener('submit', (e) => { e.preventDefault(); key = $('#key').value; sessionStorage.setItem('sobok:admin', key); load(); });
if (key) load();
