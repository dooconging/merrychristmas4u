// 운영자 화면: 최근 글, 신고 목록, 숨기기·다시 보이기·지우기, 아이디 막기, 금지어, 유리병 30개, 포춘쿠키 100개
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const KIND = { wish: '트리 소원', bottle: '유리병', lantern: '풍등' };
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

async function load() {
  const d = await call('/overview');
  if (!d.ok) { $('#lerr').textContent = d.msg; $('#app').hidden = true; $('#login').hidden = false; return; }
  $('#login').hidden = true; $('#app').hidden = false;
  const c = d.counts;
  $('#app').innerHTML = `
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
      <div class="chips">${d.words.map((w) => `<button data-op="unword" data-w="${esc(w)}" title="빼기">${esc(w)} ✕</button>`).join('')}</div></div>
    <h2>운영자 유리병 (${d.adminBottles.length}개)</h2><div class="card"><p style="margin:0 0 8px;color:#565c7f;font-size:.88rem">한 줄에 하나, 60자 이내. 받을 병이 없을 때 도착하고, 몇 명이 받아도 바다에 남아요. 저장하면 지금 목록을 바꿔요.</p>
      <textarea class="big" id="bottles">${esc(d.adminBottles.join('\n'))}</textarea><div class="row"><button class="btn btn-primary" id="bottles-go">유리병 저장</button></div></div>
    <h2>포춘쿠키 문구 (${d.fortunes.length}개${d.fortunes.length ? '' : ' · 지금은 임시 문구 10개'})</h2><div class="card"><p style="margin:0 0 8px;color:#565c7f;font-size:.88rem">한 줄에 하나, 40자 이내. 쿠키는 아이디와 날짜로 정해져서, 문구를 바꾸면 오늘 쪽지도 바뀔 수 있어요.</p>
      <textarea class="big" id="fortunes">${esc(d.fortunes.join('\n'))}</textarea><div class="row"><button class="btn btn-primary" id="fortunes-go">문구 저장</button></div></div>`;
  $('#app').querySelectorAll('[data-op]').forEach((b) => b.addEventListener('click', () => {
    const op = b.dataset.op;
    if (op === 'delete' && !confirm('이 글을 지울까요? 되돌릴 수 없어요.')) return;
    if (op === 'ban' && !confirm(`${b.dataset.uid} 아이디를 막을까요? 이 사람의 글도 모두 숨겨져요.`)) return;
    if (op === 'ban' || op === 'unban') act({ op, id: b.dataset.uid });
    else if (op === 'unword') act({ op, word: b.dataset.w });
    else act({ op, kind: b.dataset.k, id: +b.dataset.id });
  }));
  $('#ban-go').addEventListener('click', () => { const v = $('#ban-id').value.trim(); if (v && confirm(`${v} 아이디를 막을까요?`)) act({ op: 'ban', id: v }); });
  $('#word-go').addEventListener('click', () => { const v = $('#word').value.trim(); if (v) act({ op: 'word', word: v }); });
  $('#bottles-go').addEventListener('click', () => act({ op: 'bottles', text: $('#bottles').value }));
  $('#fortunes-go').addEventListener('click', () => act({ op: 'fortunes', text: $('#fortunes').value }));
}

$('#login').addEventListener('submit', (e) => { e.preventDefault(); key = $('#key').value; sessionStorage.setItem('sobok:admin', key); load(); });
if (key) load();
