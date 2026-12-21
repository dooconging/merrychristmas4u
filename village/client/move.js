// 주소 옮기기: 옛 주소(workers.dev, www)로 들어오면 새 주소 sobokvillage.com으로 보내요.
// 브라우저에 저장된 내 정보(눈사람 이름과 열쇠, 설정)는 주소마다 따로라서,
// 서버에 1분짜리 일회용 열쇠로 맡겼다가 새 주소에서 한 번만 꺼내 와요.
// main.js가 저장된 정보를 읽기 전에 끝나야 해서, main.js 맨 처음에 불러와요.

// 실제: 옛 주소 → https://sobokvillage.com. 로컬 시험(--dev): localhost:8787 → 127.0.0.1:8787
const FROM = MOVE_FROM.split(','); // build.mjs가 채워 넣어요
const TO = MOVE_TO;

const mine = () => Object.keys(localStorage).filter((k) => /^sobok[:\-]/.test(k));
const post = (path, body) => fetch('/api' + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  .then((r) => r.json()).catch(() => ({ ok: false }));

async function leave() {
  const where = TO + location.pathname + location.search;
  const keys = mine();
  if (!keys.length) { location.replace(where); return true; }
  const data = {}; for (const k of keys) data[k] = localStorage.getItem(k);
  const r = await post('/move/start', { data });
  if (!r.ok) return false; // 맡기지 못하면 옛 주소에서 그대로 놀아요. 다음에 들어올 때 다시 해 봐요
  location.replace(where + '#move=' + r.code);
  return true;
}

async function arrive(code) {
  history.replaceState(null, '', location.pathname + location.search); // 열쇠는 주소창에서 바로 지워요
  const r = await post('/move/claim', { code });
  if (!r.ok || !r.data) return;
  // 새 주소에 이미 있는 정보는 덮어쓰지 않아요
  for (const [k, v] of Object.entries(r.data)) if (localStorage.getItem(k) === null) localStorage.setItem(k, v);
}

if (FROM.includes(location.host)) {
  if (await leave()) await new Promise(() => {}); // 새 주소로 넘어가는 동안 마을을 그리지 않아요
} else {
  const m = /^#move=([0-9a-f]{36})$/.exec(location.hash);
  if (m) await arrive(m[1]);
}
