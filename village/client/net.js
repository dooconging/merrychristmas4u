// 서버와 주고받기: 마을 기록은 HTTP(/api), 같은 방 실시간은 WebSocket(/ws)
import { G } from './game.js';
import { MAX_ROOMS, POLL } from '../shared/rules.js';

export async function api(path, body, { timeout = 8000 } = {}) {
  if (body !== undefined) quiet = 0; // 내가 뭔가 하면 다시 자주 살펴봐요
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeout);
  try {
    const r = await fetch('/api' + path, {
      method: body === undefined ? 'GET' : 'POST', signal: ctl.signal,
      headers: { 'content-type': 'application/json', ...(G.me ? { 'x-uid': encodeURIComponent(G.me.id), 'x-token': G.me.token } : {}) },
      body: body === undefined ? undefined : JSON.stringify(G.me ? { uid: G.me.id, token: G.me.token, ...body } : body),
    });
    const j = await r.json().catch(() => ({ ok: false, code: 'bad', msg: '서버 답을 읽지 못했어요' }));
    return j;
  } catch {
    return { ok: false, code: 'offline', msg: '보내지 못했어요. 다시 보낼까요?' };
  } finally { clearTimeout(timer); }
}

// 다른 방 사람이 한 일은 12초마다 받아옵니다.
const listeners = { world: [], mine: [], peer: [], status: [] };
export const on = (k, fn) => listeners[k].push(fn);
const emit = (k, ...a) => listeners[k].forEach((f) => f(...a));

export function applyState(j) {
  if (!j || !j.ok) return;
  if (j.world) { const old = G.world; G.world = j.world; emit('world', j.world, old); }
  if (j.me) { G.mine = j.me; emit('mine', j.me); }
  if (j.usage !== undefined) G.usage = j.usage;
}
// 마을에 바뀐 게 없으면 12초 → 18 → 24 → 30초로 천천히, 바뀌거나 내가 뭔가 하면 다시 12초. 다른 탭에 가 있으면 쉬어요(무료 요청 한도를 아껴요)
let pollTimer, quiet = 0;
export async function poll() {
  clearTimeout(pollTimer);
  const j = await api('/state?v=' + (G.world?.v || 0));
  const ok = j.ok || j.code !== 'offline';
  if (ok !== G.apiOk) { G.apiOk = ok; G.refreshButton?.(); }
  quiet = j.world ? 0 : Math.min(quiet + 1, 3);
  applyState(j);
  clearTimeout(pollTimer);
  if (!document.hidden) pollTimer = setTimeout(poll, POLL * (1 + quiet * 0.5));
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && G.me) poll(); });

// 방
let ws, room = 1, fullTries = 0, retry = 0, closedByMe = false, lastSent = 0, pending = null, pingTimer;
export function connect() {
  if (G.watch) { emit('status', 'watch'); return; }
  closedByMe = false;
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  const u = `${proto}//${location.host}/ws?room=room-${room}&uid=${encodeURIComponent(G.me.id)}&token=${encodeURIComponent(G.me.token)}&b=1`;
  let sock;
  try { sock = new WebSocket(u); } catch { return reconnect(); }
  ws = sock;
  sock.onmessage = (e) => {
    let m; try { m = JSON.parse(e.data); } catch { return; }
    if (m.t === 'full') { // 꽉 찬 방이면 다음 방으로. 모든 방이 다 찼으면 끝없이 두드리지 않고 30초 뒤에 다시 봐요
      closedByMe = true; sock.close(); room = room % MAX_ROOMS + 1;
      if (++fullTries >= MAX_ROOMS) { fullTries = 0; emit('status', 'allfull'); setTimeout(connect, 30000); } else setTimeout(connect, 50);
      return;
    }
    if (m.t === 'auth') { closedByMe = true; emit('status', 'auth'); return; }
    if (m.t === 'hi') { retry = 0; fullTries = 0; G.online = true; G.room = room; emit('status', 'online', m); }
    emit('peer', m);
  };
  sock.onclose = (e) => {
    if (ws !== sock) return;
    G.online = false;
    clearInterval(pingTimer);
    if (closedByMe || e.code === 4001) return;
    if (e.code === 4002) { emit('status', 'again'); return; } // 다른 창에서 같은 아이디로 들어옴
    emit('status', 'offline');
    reconnect();
  };
  sock.onopen = () => { clearInterval(pingTimer); pingTimer = setInterval(() => send({ t: 'ping' }), 50000); };
}
function reconnect() {
  retry++;
  setTimeout(connect, Math.min(15000, 800 * 2 ** Math.min(retry, 4)) + Math.random() * 500);
}
export function send(m) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); }

// 위치는 움직이는 동안 1초에 5번까지만 보냅니다. 멈추면 마지막 위치를 한 번 보냅니다.
export function sendPos(x, z, r, moving) {
  const now = performance.now();
  const m = { t: 'p', x: +x.toFixed(2), z: +z.toFixed(2), r: +r.toFixed(2), m: moving ? 1 : 0 };
  if (!moving) { if (pending !== 'stopped') { send(m); pending = 'stopped'; } return; }
  pending = null;
  if (now - lastSent >= 200) { lastSent = now; send(m); }
}
export function leaveRoom() { closedByMe = true; try { ws?.close(); } catch {} }
