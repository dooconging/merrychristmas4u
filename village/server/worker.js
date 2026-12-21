// 소복소복 마을 서버(Cloudflare Workers).
// - Village: 마을 전체 기록(트리, 동전, 유리병, 풍등, 벽난로 숫자)을 SQLite에 저장하는 Durable Object 하나
// - Room: 방 하나(30명)의 실시간 위치와 연출을 주고받는 Durable Object. 방마다 하나씩
import { DurableObject } from 'cloudflare:workers';
import {
  ROOM_CAP, MAX_ROOMS, COOLDOWN, LIMITS, SKY_LANTERNS, ICE_COINS, TREE_SLOTS, TREE_MAX_TIERS,
  COIN_DAILY_COUNT, BOTTLE_MAX_RECV, BOTTLE_PICKS, HOLES, ID_RE, COLORS, ORN_SHAPES, LIGHTS, FORTUNES_DEFAULT, FORTUNES_ADDED, kstDay, looksOf, clip, makeMasker, countChars,
  cleanLook, cleanGender, contactKind,
} from '../shared/rules.js';
import { BANNED_DEFAULT, RESERVED_IDS } from './banned.js';

const FREE_DAILY_REQUESTS = 2000000; // 하루 요청 안전선(유료 요금제 기준). 80%를 넘으면 붐빔 모드로 바꿔 요금이 갑자기 늘지 않게 해요
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const fail = (code, msg, status = 400) => json({ ok: false, code, msg }, status);

// 음악 파일을 요청한 구간만 잘라 보내요(206). 정적 파일 응답은 Range를 따르지 않아서 여기서 맡아요
async function audioRange(req, env) {
  const h = new Headers(req.headers); h.delete('range');
  const res = await env.ASSETS.fetch(new Request(req.url, { method: 'GET', headers: h }));
  if (!res.ok) return res;
  const buf = await res.arrayBuffer(), size = buf.byteLength;
  const out = new Headers(res.headers); out.set('accept-ranges', 'bytes'); out.delete('content-encoding');
  if (!out.get('cache-control')) out.set('cache-control', 'public, max-age=86400');
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range') || '');
  if (!m || (m[1] === '' && m[2] === '')) { out.set('content-length', String(size)); return new Response(req.method === 'HEAD' ? null : buf, { status: 200, headers: out }); }
  let start = m[1] === '' ? Math.max(0, size - +m[2]) : +m[1];
  let end = m[1] === '' ? size - 1 : (m[2] === '' ? size - 1 : Math.min(+m[2], size - 1));
  if (start >= size || start > end) { out.set('content-range', `bytes */${size}`); return new Response(null, { status: 416, headers: out }); }
  out.set('content-range', `bytes ${start}-${end}/${size}`); out.set('content-length', String(end - start + 1));
  return new Response(req.method === 'HEAD' ? null : buf.slice(start, end + 1), { status: 206, headers: out });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname.startsWith('/api/')) {
      const v = env.VILLAGE.get(env.VILLAGE.idFromName('main'));
      if (url.pathname.startsWith('/api/kakao/')) return kakao(req, env, url, v);
      const inner = new URL('https://village' + url.pathname.slice(4) + url.search);
      if (inner.pathname.startsWith('/internal/')) return fail('nope', '없는 주소예요', 404); // 방과 마을끼리만 쓰는 길은 밖에서 못 들어와요
      return v.fetch(new Request(inner, req));
    }
    if (url.pathname === '/ws') {
      const room = url.searchParams.get('room') || '';
      if (!/^room-(\d{1,2})$/.test(room) || +room.slice(5) < 1 || +room.slice(5) > MAX_ROOMS) return new Response('bad room', { status: 400 });
      if (req.headers.get('Upgrade') !== 'websocket') return new Response('websocket only', { status: 426 });
      return env.ROOM.get(env.ROOM.idFromName(room)).fetch(req);
    }
    if (url.pathname.startsWith('/audio/')) return audioRange(req, env); // 배경음악: 아이폰 사파리는 나눠 받기(Range)가 되어야 재생해요
    return env.ASSETS.fetch(req);
  },
};

// ── 카카오 로그인
// /api/kakao/start → 카카오 → /api/kakao/callback → 마을이 5분짜리 일회용 입장권을 만들어 /#kakao=입장권 으로 돌려보내요.
// 카카오에서 받는 건 회원번호뿐이고, 그것도 그대로 두지 않고 바꿔(sha) 저장해요.
// 로컬 시험(KAKAO_FAKE=1, 127.0.0.1·localhost에서만)에서는 진짜 카카오 대신 가짜 카카오 화면을 써요.
const kakaoFake = (env, url) => env.KAKAO_FAKE === '1' && (url.hostname === '127.0.0.1' || url.hostname === 'localhost');
export const kakaoOn = (env) => !!(env.KAKAO_KEY || env.KAKAO_FAKE === '1');
async function kakao(req, env, url, village) {
  const back = (hash) => new Response(null, { status: 302, headers: { location: '/#kakao=' + hash, 'set-cookie': `kst=; Path=/api/kakao; Max-Age=0; HttpOnly; SameSite=Lax${url.protocol === 'https:' ? '; Secure' : ''}`, 'cache-control': 'no-store' } });
  const redirect = url.origin + '/api/kakao/callback';
  const fake = kakaoFake(env, url);
  if (url.pathname === '/api/kakao/start') {
    if (!env.KAKAO_KEY && !fake) return back('fail');
    const state = randToken();
    const to = fake ? `/api/kakao/fake?state=${state}`
      : 'https://kauth.kakao.com/oauth/authorize?' + new URLSearchParams({ client_id: env.KAKAO_KEY, redirect_uri: redirect, response_type: 'code', state });
    return new Response(null, { status: 302, headers: { location: to, 'cache-control': 'no-store', 'set-cookie': `kst=${state}; Path=/api/kakao; Max-Age=600; HttpOnly; SameSite=Lax${url.protocol === 'https:' ? '; Secure' : ''}` } });
  }
  if (url.pathname === '/api/kakao/fake' && fake) {
    const st = encodeURIComponent(url.searchParams.get('state') || '');
    const a = (n) => `<p><a href="/api/kakao/callback?code=fake-${n}&state=${st}">가짜 카카오 회원 ${n}로 로그인</a></p>`;
    return new Response(`<!doctype html><meta charset="utf-8"><title>가짜 카카오</title><h1>로컬 시험용 가짜 카카오</h1>${a(1)}${a(2)}${a(3)}<p><a href="/api/kakao/callback?error=access_denied&state=${st}">취소</a></p>`, { headers: { 'content-type': 'text/html; charset=utf-8' } });
  }
  if (url.pathname === '/api/kakao/callback') {
    const cookie = /(?:^|;\s*)kst=([0-9a-f]+)/.exec(req.headers.get('cookie') || '')?.[1];
    if (!cookie || cookie !== url.searchParams.get('state')) return back('fail');
    if (url.searchParams.get('error')) return back('cancel');
    const code = url.searchParams.get('code') || '';
    let kid = null;
    try {
      if (fake) kid = /^fake-\d$/.test(code) ? code : null;
      else {
        const body = new URLSearchParams({ grant_type: 'authorization_code', client_id: env.KAKAO_KEY, redirect_uri: redirect, code });
        if (env.KAKAO_SECRET) body.set('client_secret', env.KAKAO_SECRET);
        const t = await (await fetch('https://kauth.kakao.com/oauth/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded;charset=utf-8' }, body })).json();
        if (!t.access_token) return back('fail');
        const me = await (await fetch('https://kapi.kakao.com/v2/user/me', { headers: { authorization: 'Bearer ' + t.access_token } })).json();
        if (me.id) kid = String(me.id);
      }
    } catch { kid = null; }
    if (!kid) return back('fail');
    const r = await (await village.fetch('https://village/internal/kakao-ticket', { method: 'POST', body: JSON.stringify({ kid: await sha('kakao:' + kid) }) })).json();
    return back(r.ok ? r.ticket : 'fail');
  }
  return fail('nope', '없는 주소예요', 404);
}

async function sha(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
const randToken = () => [...crypto.getRandomValues(new Uint8Array(18))].map((x) => x.toString(16).padStart(2, '0')).join('');

// 바다에 늘 떠 있는 소복소복 편지. 처음 한 번만 넣고, 그다음부터는 운영자 화면에서 고쳐요.
const LETTERS_FIRST = [
  '어릴 땐 엄마가 빨리 집에 오면 좋겠다고 생각했어요. 요즘은 엄마가 오래오래 건강했으면 좋겠어요.',
  '취업했어요! 여기저기 떨어질 때마다 괜찮다고 해준 친구들한테 이제 밥 한번 사려고요.',
  '오늘 아빠랑 사진을 찍었어요. 생각해 보니 둘이 찍은 사진이 거의 없더라고요.',
  '요즘 마음이 복잡해서 잠이 잘 안 와요. 오늘은 아무 꿈도 꾸지 않고 푹 자고 싶어요.',
  '제 소원은 제가 좋아하는 사람들이 각자의 삶에서 행복하게 지내는 거예요. 자주 만나지 못하더라도요.',
];
// 예전에 임시로 넣어 두었던 편지(LETTERS_FIRST를 넣을 때 지워요)
const LETTERS_OLD = [
  '이 병을 주운 당신, 올겨울은 따뜻할 거예요.',
  '소복소복 마을에 온 걸 환영해요. 좋은 소원 빌어요!',
  '오늘 하루도 수고 많았어요.',
  '먼 바다에서 안부를 전해요. 잘 지내죠?',
  '내년에는 하고 싶은 일을 꼭 해 봐요.',
];

export class Village extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.last = new Map(); // 아이디별 마지막 동전·태우기 시각(5초 제한)
    ctx.blockConcurrencyWhile(async () => this.init());
  }

  init() {
    const s = this.sql;
    s.exec(`CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY, v TEXT);
      CREATE TABLE IF NOT EXISTS moves(code TEXT PRIMARY KEY, data TEXT, exp INT);
      CREATE TABLE IF NOT EXISTS kakao_tickets(code TEXT PRIMARY KEY, kid TEXT, exp INT);
      CREATE TABLE IF NOT EXISTS tokens(uid TEXT, token TEXT, created INT, PRIMARY KEY(uid, token));
      CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, token TEXT, color INT, hat INT, rerolled INT DEFAULT 0, banned INT DEFAULT 0, created INT, seen_recv INT DEFAULT 0, seen_hearts INT DEFAULT 0);
      CREATE TABLE IF NOT EXISTS devices(device TEXT, day TEXT, n INT, PRIMARY KEY(device, day));
      CREATE TABLE IF NOT EXISTS wishes(id INTEGER PRIMARY KEY AUTOINCREMENT, uid TEXT UNIQUE, shape INT, text TEXT, public INT, tree INT, slot INT, created INT, updated INT, edit_day TEXT, edits INT DEFAULT 0, reports INT DEFAULT 0, hidden INT DEFAULT 0);
      CREATE UNIQUE INDEX IF NOT EXISTS wish_slot ON wishes(tree, slot);
      CREATE TABLE IF NOT EXISTS coins(id INTEGER PRIMARY KEY AUTOINCREMENT, uid TEXT, x REAL, z REAL, hole INT, created INT);
      CREATE TABLE IF NOT EXISTS coin_daily(uid TEXT, day TEXT, n INT, PRIMARY KEY(uid, day));
      CREATE TABLE IF NOT EXISTS bottles(id INTEGER PRIMARY KEY AUTOINCREMENT, uid TEXT, text TEXT, created INT, recv INT DEFAULT 0, hearts INT DEFAULT 0, reports INT DEFAULT 0, hidden INT DEFAULT 0, admin INT DEFAULT 0);
      CREATE TABLE IF NOT EXISTS bottle_recv(uid TEXT, bottle INT, day TEXT, hearted INT DEFAULT 0, PRIMARY KEY(uid, bottle));
      CREATE TABLE IF NOT EXISTS bottle_daily(uid TEXT, day TEXT, sent INT, got INT, PRIMARY KEY(uid, day));
      CREATE TABLE IF NOT EXISTS lanterns(id INTEGER PRIMARY KEY AUTOINCREMENT, uid TEXT, text TEXT, created INT, reports INT DEFAULT 0, hidden INT DEFAULT 0);
      CREATE TABLE IF NOT EXISTS lantern_daily(uid TEXT, day TEXT, PRIMARY KEY(uid, day));
      CREATE TABLE IF NOT EXISTS burned(day TEXT PRIMARY KEY, n INT);
      CREATE TABLE IF NOT EXISTS reports(kind TEXT, item INT, uid TEXT, created INT, PRIMARY KEY(kind, item, uid));
      CREATE TABLE IF NOT EXISTS banned_words(w TEXT PRIMARY KEY);
      CREATE TABLE IF NOT EXISTS fortunes(i INTEGER PRIMARY KEY, text TEXT);
      CREATE TABLE IF NOT EXISTS chats(id INTEGER PRIMARY KEY, uid TEXT, text TEXT, created INT, reports INT DEFAULT 0, hidden INT DEFAULT 0);`);
    try { s.exec('ALTER TABLE bottle_recv ADD COLUMN reported INT DEFAULT 0'); } catch {} // 신고한 병은 하루 줍기 횟수에서 빼 줌
    try { s.exec('ALTER TABLE wishes ADD COLUMN color INT DEFAULT -1'); } catch {} // 오너먼트 색(-1이면 눈사람 색)
    try { s.exec('ALTER TABLE wishes ADD COLUMN light INT DEFAULT 0'); } catch {} // 오너먼트 불빛 색
    try { s.exec('ALTER TABLE users ADD COLUMN look TEXT'); } catch {} // 옷장에서 고른 모습(JSON)
    try { s.exec('ALTER TABLE users ADD COLUMN gender INT DEFAULT -1'); } catch {} // 0 남자, 1 여자, -1 아직
    try { s.exec('ALTER TABLE users ADD COLUMN renames TEXT'); } catch {} // 이름 바꾼 날과 횟수 'YYYY-MM-DD:n'
    try { s.exec('ALTER TABLE users ADD COLUMN kakao TEXT'); } catch {} // 이어진 카카오 계정(회원번호를 바꾼 값)
    s.exec('CREATE UNIQUE INDEX IF NOT EXISTS users_kakao ON users(kakao) WHERE kakao IS NOT NULL');
    this.ver = +(this.meta('ver') || 1);
    this.seedLines();
    this.loadWords();
  }

  meta(k, v) {
    if (v === undefined) return this.sql.exec('SELECT v FROM meta WHERE k=?', k).toArray()[0]?.v;
    this.sql.exec('INSERT INTO meta(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v', k, String(v));
  }
  bump() { this.ver++; this.meta('ver', this.ver); this.cache = null; }
  loadWords() {
    this.extraWords = this.sql.exec('SELECT w FROM banned_words').toArray().map((r) => r.w);
    this.mask = makeMasker([...BANNED_DEFAULT, ...this.extraWords]);
  }
  use(n = 1) { const k = 'use:' + kstDay(); this.meta(k, (+(this.meta(k) || 0)) + n); }
  usage() { return Math.round((+(this.meta('use:' + kstDay()) || 0)) / FREE_DAILY_REQUESTS * 1000) / 10; }

  async fetch(req) {
    const url = new URL(req.url);
    const p = url.pathname;
    let body = {};
    if (req.method === 'POST') { try { body = await req.json(); } catch { return fail('bad', '잘못된 요청이에요'); } }
    if (p.startsWith('/internal/')) return this.internal(p, body);
    this.use();
    try {
      if (p.startsWith('/admin/')) return await this.admin(req, p, body);
      switch (p) {
        case '/hello': return json({ ok: true, usage: this.usage(), watch: this.usage() >= 80, fortunes: this.fortunes(), kakao: kakaoOn(this.env) });
        case '/kakao-enter': return await this.kakaoEnter(body);
        case '/join': return await this.join(body);
        case '/look': return await this.withUser(body, (u) => this.setLook(u, body));
        case '/gender': return await this.withUser(body, (u) => this.setGender(u, body));
        case '/rename': return await this.withUser(body, (u) => this.rename(u, body));
        case '/mask': return json({ ok: true, text: this.cleanText(body.text, body.kind) });
        case '/state': return await this.state(url, req);
        case '/wish': return await this.withUser(body, (u) => this.wish(u, body));
        case '/coin': return await this.withUser(body, (u) => this.coin(u, body));
        case '/bottle': return await this.withUser(body, (u) => this.bottle(u, body));
        case '/bottle/pick': return await this.withUser(body, (u) => this.pick(u));
        case '/bottle/heart': return await this.withUser(body, (u) => this.heart(u, body));
        case '/lantern': return await this.withUser(body, (u) => this.lantern(u, body));
        case '/burn': return await this.withUser(body, (u) => this.burn(u));
        case '/report': return await this.withUser(body, (u) => this.report(u, body));
        case '/move/start': return this.moveStart(body);
        case '/move/claim': return this.moveClaim(body);
      }
      return fail('nope', '없는 주소예요', 404);
    } catch (e) {
      return fail('error', '마을에 잠시 문제가 생겼어요. 조금 뒤에 다시 와 주세요', 500);
    }
  }

  // 주소 옮기기: 옛 주소 브라우저에 저장된 내 정보(sobok…)를 1분짜리 일회용 열쇠로 맡겼다가 새 주소에서 한 번만 꺼내 가요
  moveStart({ data }) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) return fail('bad', '잘못된 요청이에요');
    const keep = {};
    for (const [k, v] of Object.entries(data)) if (/^sobok[:\-][\w:\-가-힣]{0,80}$/.test(k) && typeof v === 'string') keep[k] = v;
    const text = JSON.stringify(keep);
    if (text.length > 32000) return fail('big', '옮길 정보가 너무 커요');
    this.sql.exec('DELETE FROM moves WHERE exp<?', Date.now());
    const code = randToken();
    this.sql.exec('INSERT INTO moves(code,data,exp) VALUES(?,?,?)', code, text, Date.now() + 60000);
    return json({ ok: true, code });
  }
  moveClaim({ code }) {
    if (typeof code !== 'string' || !/^[0-9a-f]{36}$/.test(code)) return fail('bad', '잘못된 요청이에요');
    const r = this.sql.exec('SELECT data, exp FROM moves WHERE code=?', code).toArray()[0];
    this.sql.exec('DELETE FROM moves WHERE code=?', code);
    if (!r || r.exp < Date.now()) return fail('expired', '시간이 지났어요');
    return json({ ok: true, data: JSON.parse(r.data) });
  }

  cleanText(text, kind) {
    const lim = LIMITS[kind] || LIMITS.wish;
    return this.mask(clip(text, lim));
  }
  fortunes() { return this.lines('fortune').map((r) => r.text); }

  // 운영자가 하나씩 고치는 문구: letter(유리병 속 편지)와 fortune(포춘쿠키)
  lines(kind) {
    return this.sql.exec(kind === 'letter' ? 'SELECT id, text FROM bottles WHERE admin=1 ORDER BY id' : 'SELECT i AS id, text FROM fortunes ORDER BY i').toArray();
  }
  addLine(kind, text) {
    if (kind === 'letter') this.sql.exec('INSERT INTO bottles(uid,text,created,admin) VALUES(?,?,?,1)', '소복소복', text, Date.now());
    else this.sql.exec('INSERT INTO fortunes(i,text) VALUES((SELECT COALESCE(MAX(i),-1)+1 FROM fortunes),?)', text);
  }
  // 첫 문구 넣기: 딱 한 번만. 나중에 운영자가 지운 문구가 되살아나지 않게 기록을 남겨요.
  seedLines() {
    if (this.meta('seed:lines')) return;
    for (const t of LETTERS_OLD) this.sql.exec('DELETE FROM bottles WHERE admin=1 AND text=?', t);
    const fill = (kind, texts) => { const have = new Set(this.lines(kind).map((r) => r.text)); for (const t of texts) if (!have.has(t)) this.addLine(kind, t); };
    fill('letter', LETTERS_FIRST);
    const custom = this.lines('fortune').length > 0; // 운영자가 이미 넣은 목록이 있으면 기본 100개는 섞지 않아요
    fill('fortune', [...FORTUNES_ADDED.map(([, t]) => t), ...(custom ? [] : FORTUNES_DEFAULT)]);
    this.meta('seed:lines', 1);
    this.bump();
  }
  editLines({ op, kind, id, text }) {
    const limit = { letter: LIMITS.bottle, fortune: LIMITS.fortune }[kind], cap = { letter: 100, fortune: 300 }[kind];
    if (!limit) return fail('bad', '모르는 문구예요');
    const s = this.sql, list = this.lines(kind);
    if (op === 'line-delete') {
      s.exec(kind === 'letter' ? 'DELETE FROM bottles WHERE id=? AND admin=1' : 'DELETE FROM fortunes WHERE i=?', +id);
    } else {
      const tidy = (t) => clip(String(t).replace(/[ \t]+/g, ' ').trim(), [1000, limit[1]]);
      const texts = (op === 'line-add' ? String(text || '').split('\n') : [kind === 'fortune' ? String(text || '').replace(/\n/g, ' ') : text || '']).map(tidy).filter(Boolean);
      if (!texts.length) return fail('empty', '문구를 적어 주세요');
      const long = texts.find((t) => countChars(t) > limit[0]);
      if (long) return fail('long', `${limit[0]}자 이내로 적어 주세요 (지금 ${countChars(long)}자)`);
      if (op === 'line-edit') {
        if (!list.some((r) => r.id === +id)) return fail('nope', '이미 지워진 문구예요');
        if (list.some((r) => r.id !== +id && r.text === texts[0])) return fail('same', '이미 있는 문구예요');
        s.exec(kind === 'letter' ? 'UPDATE bottles SET text=? WHERE id=? AND admin=1' : 'UPDATE fortunes SET text=? WHERE i=?', texts[0], +id);
      } else {
        const have = new Set(list.map((r) => r.text));
        const fresh = [...new Set(texts)].filter((t) => !have.has(t));
        if (!fresh.length) return fail('same', '이미 있는 문구예요');
        if (list.length + fresh.length > cap) return fail('full', `${cap}개까지 넣을 수 있어요`);
        for (const t of fresh) this.addLine(kind, t);
      }
    }
    this.bump();
    return json({ ok: true, list: this.lines(kind) });
  }

  async auth(uid, token) {
    if (typeof uid !== 'string' || typeof token !== 'string') return null;
    const u = this.sql.exec('SELECT * FROM users WHERE id=?', uid).toArray()[0];
    if (!u || u.banned) return null;
    const h = await sha(token);
    if (u.token !== h && !this.sql.exec('SELECT 1 FROM tokens WHERE uid=? AND token=?', uid, h).toArray().length) return null;
    return u;
  }
  async withUser(body, fn) {
    const u = await this.auth(body.uid, body.token);
    if (!u) return fail('auth', '다시 들어와 주세요', 401);
    return fn(u);
  }

  async join({ id, token, device, kticket }) {
    id = String(id || '').trim();
    const needKakao = kakaoOn(this.env);
    if (token) {
      const u = this.sql.exec('SELECT * FROM users WHERE id=?', id).toArray()[0];
      if (u && u.banned) return fail('banned', '이 이름은 쓸 수 없어요');
      if (u && await this.auth(id, token)) {
        if (needKakao && !u.kakao) return fail('kakao', '카카오로 로그인하고 들어와 주세요');
        return json({ ok: true, ...this.profile(u), notice: this.bottleNotice(u) });
      }
      if (u) return fail('taken', '이미 다른 사람이 쓰고 있는 이름이에요');
    }
    let kid = null;
    if (needKakao) {
      kid = this.ticket(kticket);
      if (!kid) return fail('kakao', '카카오 로그인 시간이 지났어요. 다시 로그인해 주세요');
      if (this.sql.exec('SELECT 1 FROM users WHERE kakao=?', kid).toArray().length) return fail('kakao', '이미 눈사람이 있는 카카오 계정이에요. 다시 로그인해 주세요');
    }
    if (!ID_RE.test(id)) return fail('format', '이름은 한글, 영문, 숫자로 2~10자예요');
    const low = id.toLowerCase();
    if (this.mask(id) !== id || RESERVED_IDS.some((w) => low.includes(w))) return fail('banned', '이 이름은 쓸 수 없어요');
    if (this.sql.exec('SELECT 1 FROM users WHERE id=? COLLATE NOCASE', id).toArray().length) return fail('taken', '이미 다른 사람이 쓰고 있는 이름이에요');
    const day = kstDay();
    const dev = String(device || '').slice(0, 40);
    if (dev) {
      const n = this.sql.exec('SELECT n FROM devices WHERE device=? AND day=?', dev, day).toArray()[0]?.n || 0;
      if (n >= 3) return fail('device', '오늘은 이 기기에서 새 이름을 더 만들 수 없어요');
      this.sql.exec('INSERT INTO devices(device,day,n) VALUES(?,?,1) ON CONFLICT(device,day) DO UPDATE SET n=n+1', dev, day);
    }
    const t = randToken();
    const { color, hat } = looksOf(id);
    this.sql.exec('INSERT INTO users(id,token,color,hat,created) VALUES(?,?,?,?,?)', id, await sha(t), color, hat, Date.now());
    if (kid) { this.sql.exec('UPDATE users SET kakao=? WHERE id=?', kid, id); this.sql.exec('DELETE FROM kakao_tickets WHERE code=?', kticket); }
    const u = this.sql.exec('SELECT * FROM users WHERE id=?', id).toArray()[0];
    return json({ ok: true, token: t, created: true, kakao: !!kid, ...this.profile(u) });
  }
  profile(u) { return { id: u.id, color: u.color, hat: u.hat, look: cleanLook(u.look, u.color, u.hat), gender: cleanGender(u.gender) }; }

  // 카카오 입장권: 5분 동안, 한 번만 써요
  ticket(code) {
    if (typeof code !== 'string' || !/^[0-9a-f]{36}$/.test(code)) return null;
    const r = this.sql.exec('SELECT kid, exp FROM kakao_tickets WHERE code=?', code).toArray()[0];
    return r && r.exp > Date.now() ? r.kid : null;
  }
  // 카카오로 들어오기: 이어진 눈사람이 있으면 그 눈사람으로, 이 브라우저 눈사람이 아직 안 이어졌으면 이어 주고, 둘 다 아니면 새 이름을 정해요
  async kakaoEnter({ kticket, uid, token }) {
    const kid = this.ticket(kticket);
    if (!kid) return fail('kakao', '카카오 로그인 시간이 지났어요. 다시 로그인해 주세요');
    const done = () => this.sql.exec('DELETE FROM kakao_tickets WHERE code=?', kticket);
    const k = this.sql.exec('SELECT * FROM users WHERE kakao=?', kid).toArray()[0];
    if (k) {
      if (k.banned) { done(); return fail('banned', '이 이름은 쓸 수 없어요'); }
      const mine = await this.auth(uid, token);
      let t = token;
      if (!mine || mine.id !== k.id) { // 다른 기기: 이 기기용 열쇠를 하나 더 만들어요(최근 10개까지)
        t = randToken();
        this.sql.exec('INSERT INTO tokens(uid,token,created) VALUES(?,?,?)', k.id, await sha(t), Date.now());
        this.sql.exec('DELETE FROM tokens WHERE uid=? AND token NOT IN (SELECT token FROM tokens WHERE uid=? ORDER BY created DESC LIMIT 10)', k.id, k.id);
      }
      done();
      return json({ ok: true, user: { ...this.profile(k), token: t, kakao: true } });
    }
    const v = await this.auth(uid, token);
    if (v && !v.kakao) {
      this.sql.exec('UPDATE users SET kakao=? WHERE id=?', kid, v.id);
      done();
      return json({ ok: true, linked: true, user: { ...this.profile(v), token, kakao: true } });
    }
    return json({ ok: true, need: 'name' }); // 입장권은 이름을 정할 때 써요
  }

  // 옷장: 모습과 내 색은 몇 번이든 바꿀 수 있어요. 내 색이 바뀌면 트리 오너먼트 색도 따라가서 마을 기록을 새로 내보내요
  setLook(u, { look, color }) {
    const c = Number.isInteger(color) && color >= 0 && color < COLORS.length ? color : u.color;
    const l = cleanLook(look, c, u.hat);
    this.sql.exec('UPDATE users SET look=?, color=? WHERE id=?', JSON.stringify(l), c, u.id);
    if (c !== u.color) this.bump();
    return json({ ok: true, look: l, color: c });
  }
  setGender(u, { gender }) {
    const g = cleanGender(gender); if (g < 0) return fail('bad', '남자나 여자 중에서 골라 주세요');
    this.sql.exec('UPDATE users SET gender=? WHERE id=?', g, u.id);
    return json({ ok: true, gender: g });
  }
  // 이름 바꾸기: 처음 이름 정할 때와 같은 규칙, 하루 3번까지. 내가 남긴 소원·동전·병·풍등도 새 이름으로 옮겨요(토큰은 그대로)
  rename(u, { name }) {
    const id = String(name || '').trim();
    if (id === u.id) return fail('same', '지금 쓰고 있는 이름이에요');
    if (!ID_RE.test(id)) return fail('format', '이름은 한글, 영문, 숫자로 2~10자예요');
    const low = id.toLowerCase();
    if (this.mask(id) !== id || RESERVED_IDS.some((w) => low.includes(w))) return fail('banned', '이 이름은 쓸 수 없어요');
    if (this.sql.exec('SELECT 1 FROM users WHERE id=? COLLATE NOCASE AND id!=?', id, u.id).toArray().length) return fail('taken', '이미 다른 사람이 쓰고 있는 이름이에요');
    const day = kstDay(), [d0, n0] = String(u.renames || '').split(':'), n = d0 === day ? +n0 || 0 : 0;
    if (n >= 3) return fail('limit', '이름은 하루에 3번까지 바꿀 수 있어요. 내일 다시 바꿔 주세요');
    const s = this.sql, old = u.id;
    this.ctx.storage.transactionSync(() => {
      s.exec('UPDATE users SET id=?, renames=? WHERE id=?', id, `${day}:${n + 1}`, old);
      for (const t of ['wishes', 'coins', 'coin_daily', 'bottles', 'bottle_recv', 'bottle_daily', 'lanterns', 'lantern_daily', 'reports', 'chats', 'tokens']) s.exec(`UPDATE ${t} SET uid=? WHERE uid=?`, id, old);
    });
    this.bump();
    return json({ ok: true, id, left: 2 - n });
  }

  // 내가 띄운 병을 누가 받았는지, 들어올 때 한 번 알려줍니다.
  bottleNotice(u) {
    const r = this.sql.exec('SELECT COALESCE(SUM(recv),0) AS recv, COALESCE(SUM(hearts),0) AS hearts FROM bottles WHERE uid=? AND admin=0', u.id).toArray()[0];
    if (r.recv <= u.seen_recv && r.hearts <= u.seen_hearts) return null;
    this.sql.exec('UPDATE users SET seen_recv=?, seen_hearts=? WHERE id=?', r.recv, r.hearts, u.id);
    return { recv: r.recv, hearts: r.hearts };
  }

  // 마을 전체 모습. 바뀐 게 없으면 world를 빼고 보냅니다.
  world() {
    if (this.cache) return this.cache;
    const s = this.sql;
    // 소원을 쓴 사람의 아이디는 보내지 않아요(내 소원은 me.wish.id로 알아봐요)
    const wishes = s.exec(`SELECT w.id, CASE WHEN w.color>=0 THEN w.color ELSE u.color END AS color, COALESCE(w.light,0) AS light, w.shape, CASE WHEN w.public=1 THEN w.text ELSE NULL END AS text, w.public, w.tree, w.slot, w.updated
      FROM wishes w JOIN users u ON u.id=w.uid WHERE w.hidden=0 AND u.banned=0 ORDER BY w.id`).toArray();
    const main = s.exec('SELECT COUNT(*) AS n FROM wishes WHERE tree=0').one().n;
    const smalls = s.exec('SELECT COALESCE(MAX(tree),0) AS n FROM wishes').one().n;
    const tc = (k) => +(this.meta('coins:' + k) || 0);
    const coins = s.exec(`SELECT c.id, c.uid, u.color, c.x, c.z, c.hole FROM coins c JOIN users u ON u.id=c.uid ORDER BY c.id DESC LIMIT ?`, ICE_COINS).toArray();
    let bottles = s.exec(`SELECT b.id, b.uid, COALESCE(u.color,-1) AS color FROM bottles b LEFT JOIN users u ON u.id=b.uid
      WHERE b.hidden=0 AND b.admin=0 AND b.recv<? AND COALESCE(u.banned,0)=0 ORDER BY b.id DESC LIMIT 24`, BOTTLE_MAX_RECV).toArray();
    if (bottles.length < 8) bottles = bottles.concat(s.exec("SELECT id, '' AS uid, -1 AS color FROM bottles WHERE admin=1 AND hidden=0 LIMIT ?", 8 - bottles.length).toArray());
    const lanterns = s.exec(`SELECT l.id, l.uid, u.color, l.text, l.created FROM lanterns l JOIN users u ON u.id=l.uid
      WHERE l.hidden=0 AND u.banned=0 ORDER BY l.id DESC LIMIT ?`, SKY_LANTERNS).toArray();
    const allL = s.exec('SELECT COUNT(*) AS n FROM lanterns WHERE hidden=0').one().n;
    this.cache = {
      v: this.ver,
      tiers: Math.min(TREE_MAX_TIERS, 1 + Math.floor(main / TREE_SLOTS)), smallTrees: smalls,
      wishes,
      coins: { total: tc('total'), holes: [tc('h0'), tc('h1'), tc('h2')], recent: coins },
      bottles,
      lanterns, stars: Math.max(0, allL - SKY_LANTERNS),
      burned: s.exec('SELECT n FROM burned WHERE day=?', kstDay()).toArray()[0]?.n || 0,
    };
    return this.cache;
  }

  me(u) {
    const s = this.sql, day = kstDay();
    const w = s.exec('SELECT id, shape, text, public, color, light, tree, slot, edit_day, edits, created FROM wishes WHERE uid=?', u.id).toArray()[0];
    const bd = s.exec('SELECT sent, got FROM bottle_daily WHERE uid=? AND day=?', u.id, day).toArray()[0];
    return {
      day,
      wish: w ? { id: w.id, shape: w.shape, text: w.text, public: w.public, color: w.color >= 0 ? w.color : u.color, light: w.light || 0, tree: w.tree, slot: w.slot, editsLeft: 3 - (w.edit_day === day ? w.edits : 0), created: w.created } : null,
      coinCounted: s.exec('SELECT n FROM coin_daily WHERE uid=? AND day=?', u.id, day).toArray()[0]?.n || 0,
      bottle: this.bottleMine(u.id, day, bd),
      lantern: !!s.exec('SELECT 1 FROM lantern_daily WHERE uid=? AND day=?', u.id, day).toArray().length,
    };
  }

  async state(url, req) {
    const v = +url.searchParams.get('v') || 0;
    let hid = req.headers.get('x-uid'); try { hid = hid && decodeURIComponent(hid); } catch {}
    const u = await this.auth(hid, req.headers.get('x-token'));
    const out = { ok: true, v: this.ver, usage: this.usage() };
    if (v !== this.ver) out.world = this.world();
    if (u) out.me = this.me(u);
    return json(out);
  }

  // ⭐ 트리 광장: 1인 1장, 고치기 하루 3번
  wish(u, { shape, text, public: pub, color, light }) {
    shape = Number.isInteger(shape) && shape >= 0 && shape < ORN_SHAPES.length ? shape : 0;
    color = Number.isInteger(color) && color >= 0 && color < COLORS.length ? color : u.color;
    light = Number.isInteger(light) && light >= 0 && light < LIGHTS.length ? light : 0;
    pub = pub ? 1 : 0;
    const t = this.cleanText(text, 'wish').trim();
    if (!t) return fail('empty', '작은 바람을 한 줄 적어 주세요');
    const s = this.sql, day = kstDay(), now = Date.now();
    const w = s.exec('SELECT * FROM wishes WHERE uid=?', u.id).toArray()[0];
    if (w) {
      const used = w.edit_day === day ? w.edits : 0;
      if (used >= 3) return fail('limit', '내일 또 고칠 수 있어요');
      const oldColor = w.color >= 0 ? w.color : u.color;
      if (w.text === t && w.shape === shape && w.public === pub && oldColor === color && (w.light || 0) === light) return fail('same', '바뀐 내용이 없어요');
      s.exec('UPDATE wishes SET shape=?, text=?, public=?, color=?, light=?, updated=?, edit_day=?, edits=? WHERE id=?', shape, t, pub, color, light, now, day, used + 1, w.id);
      this.bump();
      return json({ ok: true, edited: true, text: t, me: this.me(u), world: this.world() });
    }
    // 빈 자리 중에서 무작위로. 큰 트리가 10층(1,000자리)까지 차면 작은 트리로 넘어갑니다.
    const place = this.freeSlot();
    s.exec('INSERT INTO wishes(uid,shape,text,public,color,light,tree,slot,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)', u.id, shape, t, pub, color, light, place.tree, place.slot, now, now);
    const n0 = s.exec('SELECT COUNT(*) AS n FROM wishes WHERE tree=0').one().n;
    const grew = place.tree === 0 && n0 % TREE_SLOTS === 0 && n0 < TREE_MAX_TIERS * TREE_SLOTS; // 100개가 다 차면 한 층 자람
    this.bump();
    return json({ ok: true, text: t, tree: place.tree, slot: place.slot, grew, me: this.me(u), world: this.world() });
  }
  freeSlot() {
    const s = this.sql;
    for (let tree = 0; tree < 1000; tree++) {
      const n = s.exec('SELECT COUNT(*) AS n FROM wishes WHERE tree=?', tree).one().n;
      const cap = tree === 0 ? Math.min(TREE_MAX_TIERS, 1 + Math.floor(n / TREE_SLOTS)) * TREE_SLOTS : TREE_SLOTS;
      if (n >= cap && (tree > 0 || n >= TREE_MAX_TIERS * TREE_SLOTS)) continue;
      const used = new Set(s.exec('SELECT slot FROM wishes WHERE tree=?', tree).toArray().map((r) => r.slot));
      const free = [];
      for (let i = 0; i < cap; i++) if (!used.has(i)) free.push(i);
      if (free.length) return { tree, slot: free[Math.floor(Math.random() * free.length)] };
    }
    return { tree: 999, slot: Math.floor(Math.random() * 1e6) };
  }

  cool(u, kind) {
    const k = kind + ':' + u.id, now = Date.now();
    if (now - (this.last.get(k) || 0) < COOLDOWN - 300) return false;
    this.last.set(k, now);
    return true;
  }

  // ⛲ 소원 분수: 던지기는 5초에 1번, 팻말에는 하루 10개까지
  coin(u, { x, z, hole }) {
    if (!this.cool(u, 'coin')) return fail('cool', '조금 뒤에 다시 던질 수 있어요');
    x = Math.max(-40, Math.min(40, +x || 0)); z = Math.max(-40, Math.min(40, +z || 0));
    hole = [0, 1, 2].includes(hole) ? hole : -1;
    const s = this.sql, day = kstDay();
    s.exec('INSERT INTO coins(uid,x,z,hole,created) VALUES(?,?,?,?,?)', u.id, x, z, hole, Date.now());
    s.exec('DELETE FROM coins WHERE id <= (SELECT id FROM coins ORDER BY id DESC LIMIT 1 OFFSET ?)', ICE_COINS + 50);
    const n = s.exec('SELECT n FROM coin_daily WHERE uid=? AND day=?', u.id, day).toArray()[0]?.n || 0;
    let counted = false;
    if (n < COIN_DAILY_COUNT) {
      counted = true;
      s.exec('INSERT INTO coin_daily(uid,day,n) VALUES(?,?,1) ON CONFLICT(uid,day) DO UPDATE SET n=n+1', u.id, day);
      this.meta('coins:total', (+(this.meta('coins:total') || 0)) + 1);
      if (hole >= 0) this.meta('coins:h' + hole, (+(this.meta('coins:h' + hole) || 0)) + 1);
    }
    this.bump();
    const w = this.world();
    return json({ ok: true, counted, countedToday: n + (counted ? 1 : 0), coins: w.coins, v: w.v });
  }

  bottleView(id, viewer) {
    const b = this.sql.exec('SELECT b.id, b.uid, b.text, b.created, b.admin, COALESCE(u.color,-1) AS color FROM bottles b LEFT JOIN users u ON u.id=b.uid WHERE b.id=?', id).toArray()[0];
    if (!b) return null;
    const r = this.sql.exec('SELECT hearted FROM bottle_recv WHERE uid=? AND bottle=?', viewer, id).toArray()[0];
    return { ...b, admin: !!b.admin, hearted: !!r?.hearted };
  }
  pickBottle(uid) {
    const s = this.sql;
    // 바다에 떠 있는 남의 병 가운데 아직 안 읽은 것. 덜 읽힌 병이 먼저 걸리기 쉬움
    let b = s.exec(`SELECT b.id FROM bottles b LEFT JOIN users u ON u.id=b.uid WHERE b.uid!=? AND b.admin=0 AND b.hidden=0 AND b.recv<? AND COALESCE(u.banned,0)=0
      AND b.id NOT IN (SELECT bottle FROM bottle_recv WHERE uid=?) ORDER BY b.recv * 3 + ABS(RANDOM() % 4) ASC LIMIT 1`, uid, BOTTLE_MAX_RECV, uid).toArray()[0];
    if (!b) b = s.exec('SELECT id FROM bottles WHERE admin=1 AND hidden=0 AND id NOT IN (SELECT bottle FROM bottle_recv WHERE uid=?) ORDER BY RANDOM() LIMIT 1', uid).toArray()[0];
    if (!b) return null;
    s.exec('INSERT OR IGNORE INTO bottle_recv(uid,bottle,day) VALUES(?,?,?)', uid, b.id, kstDay());
    s.exec('UPDATE bottles SET recv=recv+1 WHERE id=? AND admin=0', b.id);
    return b.id;
  }

  // 🍾 바닷가 부두: 띄우기는 하루 1번(띄운 병은 바다를 떠다님), 줍기는 하루 BOTTLE_PICKS번
  bottleMine(uid, day, bd) {
    const s = this.sql;
    const picked = s.exec('SELECT bottle FROM bottle_recv WHERE uid=? AND day=? AND COALESCE(reported,0)=0 ORDER BY rowid', uid, day).toArray().map((r) => r.bottle);
    return { sent: bd?.sent || null, picks: picked.length, picksLeft: Math.max(0, BOTTLE_PICKS - picked.length), last: picked.map((id) => this.bottleView(id, uid)).filter(Boolean).pop() || null };
  }
  bottle(u, { text }) {
    const s = this.sql, day = kstDay();
    if (s.exec('SELECT 1 FROM bottle_daily WHERE uid=? AND day=? AND sent IS NOT NULL', u.id, day).toArray().length) return fail('limit', '오늘은 이미 병을 띄웠어요');
    const t = this.cleanText(text, 'bottle').trim();
    if (!t) return fail('empty', '쪽지를 적어 주세요');
    const prev = s.exec('SELECT text FROM bottles WHERE uid=? ORDER BY id DESC LIMIT 1', u.id).toArray()[0];
    if (prev && prev.text === t) return fail('same', '지난번과 같은 글이에요');
    s.exec('INSERT INTO bottles(uid,text,created) VALUES(?,?,?)', u.id, t, Date.now());
    const sent = s.exec('SELECT last_insert_rowid() AS id').one().id;
    s.exec('INSERT INTO bottle_daily(uid,day,sent,got) VALUES(?,?,?,NULL) ON CONFLICT(uid,day) DO UPDATE SET sent=excluded.sent', u.id, day, sent);
    this.bump();
    return json({ ok: true, sent, me: this.me(u), world: this.world() });
  }
  pick(u) {
    const day = kstDay();
    if (this.bottleMine(u.id, day).picksLeft <= 0) return fail('limit', '오늘은 병을 다 주웠어요 · 마음이 향할 때 또 찾아와요');
    const id = this.pickBottle(u.id);
    if (!id) return fail('empty', '지금은 바다에 주울 병이 없어요');
    this.bump();
    return json({ ok: true, got: this.bottleView(id, u.id), me: this.me(u), world: this.world() });
  }
  heart(u, { id }) {
    const r = this.sql.exec('SELECT hearted FROM bottle_recv WHERE uid=? AND bottle=?', u.id, id).toArray()[0];
    if (!r) return fail('nope', '받은 병이 아니에요');
    if (r.hearted) return json({ ok: true, already: true });
    this.sql.exec('UPDATE bottle_recv SET hearted=1 WHERE uid=? AND bottle=?', u.id, id);
    this.sql.exec('UPDATE bottles SET hearts=hearts+1 WHERE id=?', id);
    return json({ ok: true });
  }

  // 🏮 별빛 언덕: 하루 1번
  lantern(u, { text }) {
    const s = this.sql, day = kstDay();
    if (s.exec('SELECT 1 FROM lantern_daily WHERE uid=? AND day=?', u.id, day).toArray().length) return fail('limit', '오늘 풍등을 날렸어요 · 마음이 향할 때 또 찾아와요');
    const t = this.cleanText(text, 'lantern').trim();
    if (!t) return fail('empty', '작은 바람을 한 줄 적어 주세요');
    const prev = s.exec('SELECT text FROM lanterns WHERE uid=? ORDER BY id DESC LIMIT 1', u.id).toArray()[0];
    if (prev && prev.text === t) return fail('same', '지난번과 같은 글이에요');
    s.exec('INSERT INTO lanterns(uid,text,created) VALUES(?,?,?)', u.id, t, Date.now());
    const id = s.exec('SELECT last_insert_rowid() AS id').one().id;
    s.exec('INSERT INTO lantern_daily(uid,day) VALUES(?,?)', u.id, day);
    this.bump();
    return json({ ok: true, id, text: t, me: this.me(u), world: this.world() });
  }

  // 🔥 벽난로: 글은 받지 않고 숫자만 올립니다.
  burn(u) {
    if (!this.cool(u, 'burn')) return fail('cool', '조금 뒤에 다시 태울 수 있어요');
    this.sql.exec('INSERT INTO burned(day,n) VALUES(?,1) ON CONFLICT(day) DO UPDATE SET n=n+1', kstDay());
    this.bump();
    return json({ ok: true, burned: this.world().burned });
  }

  // 신고: 서로 다른 3명이 신고하면 모두에게서 숨깁니다.
  report(u, { kind, id }) {
    const table = { wish: 'wishes', bottle: 'bottles', lantern: 'lanterns' }[kind];
    if (!table || !Number.isInteger(id)) return fail('bad', '잘못된 신고예요');
    const s = this.sql;
    const item = s.exec(`SELECT * FROM ${table} WHERE id=?`, id).toArray()[0];
    if (!item) return fail('nope', '이미 없어진 글이에요');
    if (item.uid === u.id) return fail('mine', '내 글은 신고할 수 없어요');
    s.exec('INSERT OR IGNORE INTO reports(kind,item,uid,created) VALUES(?,?,?,?)', kind, id, u.id, Date.now());
    const n = s.exec('SELECT COUNT(*) AS n FROM reports WHERE kind=? AND item=?', kind, id).one().n;
    s.exec(`UPDATE ${table} SET reports=? WHERE id=?`, n, id);
    if (n >= 3 && !item.hidden) { s.exec(`UPDATE ${table} SET hidden=1 WHERE id=?`, id); this.bump(); }
    const out = { ok: true };
    // 주운 병을 신고하면 그 병은 줍기 횟수에서 빠집니다(한 번 더 주울 수 있음).
    if (kind === 'bottle') {
      const r = s.exec('UPDATE bottle_recv SET reported=1 WHERE uid=? AND bottle=? AND day=?', u.id, id, kstDay());
      out.me = this.me(u);
    }
    return json(out);
  }

  // 방(Room)이 부르는 내부 주소. 바깥에서는 /api/ 아래만 들어오므로 닿지 않습니다.
  async internal(p, body) {
    if (p === '/internal/verify') {
      const u = await this.auth(body.uid, body.token);
      return u ? json({ ok: true, color: u.color, hat: u.hat, look: cleanLook(u.look, u.color, u.hat), gender: cleanGender(u.gender), watch: this.usage() >= 80 }) : fail('auth', 'no', 401);
    }
    if (p === '/internal/kakao-ticket') {
      if (typeof body.kid !== 'string' || !/^[0-9a-f]{64}$/.test(body.kid)) return fail('bad', 'no');
      this.sql.exec('DELETE FROM kakao_tickets WHERE exp<?', Date.now());
      const code = randToken();
      this.sql.exec('INSERT INTO kakao_tickets(code,kid,exp) VALUES(?,?,?)', code, body.kid, Date.now() + 5 * 60000);
      return json({ ok: true, ticket: code });
    }
    if (p === '/internal/usage') { this.use(Math.max(0, Math.min(100000, +body.n || 0))); return json({ ok: true }); }
    if (p === '/internal/words') return json({ ok: true, words: this.extraWords });
    if (p === '/internal/chat-report') { // 방에서 신고된 채팅: 운영자 화면에서 볼 수 있게 남겨요. 서로 다른 3명이면 가림
      const { id, uid, text, at, by } = body;
      if (!Number.isInteger(id) || typeof uid !== 'string' || typeof by !== 'string' || uid === by) return fail('bad', 'no');
      const s = this.sql;
      s.exec('INSERT OR IGNORE INTO chats(id,uid,text,created) VALUES(?,?,?,?)', id, uid, String(text || '').slice(0, 200), +at || Date.now());
      s.exec('INSERT OR IGNORE INTO reports(kind,item,uid,created) VALUES(?,?,?,?)', 'chat', id, by, Date.now());
      const n = s.exec("SELECT COUNT(*) AS n FROM reports WHERE kind='chat' AND item=?", id).one().n;
      s.exec('UPDATE chats SET reports=? WHERE id=?', n, id);
      const hide = n >= 3; if (hide) s.exec('UPDATE chats SET hidden=1 WHERE id=? AND hidden=0', id);
      return json({ ok: true, n, hide });
    }
    return fail('nope', 'no', 404);
  }

  // 운영자 화면
  async admin(req, p, body) {
    const key = this.env.ADMIN_KEY;
    if (!key || req.headers.get('x-admin-key') !== key) return fail('auth', '운영자 열쇠가 맞지 않아요', 401);
    const s = this.sql;
    if (p === '/admin/overview') {
      const q = (sql, ...a) => s.exec(sql, ...a).toArray();
      const items = (table, kind) => q(`SELECT '${kind}' AS kind, id, uid, text, created, reports, hidden FROM ${table} ${table === 'bottles' ? 'WHERE admin=0' : ''} ORDER BY id DESC LIMIT 60`);
      return json({
        ok: true, usage: this.usage(), day: kstDay(),
        counts: { users: q('SELECT COUNT(*) AS n FROM users')[0].n, wishes: q('SELECT COUNT(*) AS n FROM wishes')[0].n, bottles: q('SELECT COUNT(*) AS n FROM bottles WHERE admin=0')[0].n, lanterns: q('SELECT COUNT(*) AS n FROM lanterns')[0].n, coins: +(this.meta('coins:total') || 0), burned: this.world().burned },
        recent: [...items('wishes', 'wish'), ...items('bottles', 'bottle'), ...items('lanterns', 'lantern')].sort((a, b) => b.created - a.created).slice(0, 80),
        reported: [...q("SELECT 'wish' AS kind, id, uid, text, created, reports, hidden FROM wishes WHERE reports>0"), ...q("SELECT 'bottle' AS kind, id, uid, text, created, reports, hidden FROM bottles WHERE reports>0"), ...q("SELECT 'lantern' AS kind, id, uid, text, created, reports, hidden FROM lanterns WHERE reports>0"), ...q("SELECT 'chat' AS kind, id, uid, text, created, reports, hidden FROM chats WHERE reports>0")].sort((a, b) => b.reports - a.reports),
        banned: q('SELECT id FROM users WHERE banned=1').map((r) => r.id),
        words: this.extraWords,
        lines: { letter: this.lines('letter'), fortune: this.lines('fortune') },
      });
    }
    if (p === '/admin/action') {
      const table = { wish: 'wishes', bottle: 'bottles', lantern: 'lanterns', chat: 'chats' }[body.kind];
      switch (body.op) {
        case 'line-add': case 'line-edit': case 'line-delete': return this.editLines(body);
        case 'hide': if (!table) break; s.exec(`UPDATE ${table} SET hidden=2 WHERE id=?`, body.id); break;
        case 'show': if (!table) break; s.exec(`UPDATE ${table} SET hidden=0, reports=0 WHERE id=?`, body.id); s.exec('DELETE FROM reports WHERE kind=? AND item=?', body.kind, body.id); break;
        case 'delete': if (!table) break; s.exec(`DELETE FROM ${table} WHERE id=?`, body.id); s.exec('DELETE FROM reports WHERE kind=? AND item=?', body.kind, body.id); break;
        case 'ban': s.exec('UPDATE users SET banned=1 WHERE id=?', String(body.id)); for (const t of ['wishes', 'bottles', 'lanterns', 'chats']) s.exec(`UPDATE ${t} SET hidden=2 WHERE uid=?`, String(body.id)); break;
        case 'unban': s.exec('UPDATE users SET banned=0 WHERE id=?', String(body.id)); break;
        case 'word': { const w = String(body.word || '').trim().toLowerCase(); if (w && countChars(w) <= 20) s.exec('INSERT OR IGNORE INTO banned_words(w) VALUES(?)', w); this.loadWords(); break; }
        case 'unword': s.exec('DELETE FROM banned_words WHERE w=?', String(body.word)); this.loadWords(); break;
        default: return fail('bad', '모르는 일이에요');
      }
      this.bump();
      return json({ ok: true });
    }
    return fail('nope', '없는 주소예요', 404);
  }
}

// 방 하나. 위치는 움직이는 동안에만 오고, 서버는 같은 방 사람들에게 그대로 전해 줍니다.
// 아무도 움직이지 않으면 잠들어서(Hibernation) 시간 요금이 붙지 않습니다.
export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.msgs = 0;
    this.flushAt = Date.now();
    this.moves = new Map(); this.moveT = null; // 위치는 0.2초마다 모아서 한 번에 보냅니다
    this.sql = ctx.storage.sql; // 방의 최근 채팅(신고·늦게 온 사람에게 보여 주기용). 60개만 남겨요
    this.sql.exec('CREATE TABLE IF NOT EXISTS chat(id INTEGER PRIMARY KEY, uid TEXT, color INT, text TEXT, at INT, hidden INT DEFAULT 0)');
    this.seq = 0; this.mask = null; this.maskAt = 0;
  }

  // 금지어는 마을(Village)이 갖고 있어서 5분마다 받아 와요
  async masker() {
    if (!this.mask || Date.now() - this.maskAt > 300000) {
      this.maskAt = Date.now();
      try { const r = await this.village().fetch('https://village/internal/words', { method: 'POST', body: '{}' }); const j = await r.json(); this.mask = makeMasker([...BANNED_DEFAULT, ...(j.words || [])]); }
      catch { if (!this.mask) this.mask = makeMasker(BANNED_DEFAULT); }
    }
    return this.mask;
  }
  recentChats() { return this.sql.exec('SELECT id, uid, color, text, at FROM chat WHERE hidden=0 AND at>? ORDER BY id DESC LIMIT 20', Date.now() - 30 * 60000).toArray().reverse(); }

  village() { return this.env.VILLAGE.get(this.env.VILLAGE.idFromName('main')); }

  async fetch(req) {
    const url = new URL(req.url);
    const uid = url.searchParams.get('uid') || '', token = url.searchParams.get('token') || '';
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    const r = await this.village().fetch('https://village/internal/verify', { method: 'POST', body: JSON.stringify({ uid, token }) });
    const v = await r.json();
    this.ctx.acceptWebSocket(server);
    if (!v.ok) { server.send(JSON.stringify({ t: 'auth' })); server.close(4001, 'auth'); return new Response(null, { status: 101, webSocket: client }); }
    // 같은 아이디로 다시 들어오면 예전 연결을 닫습니다.
    for (const ws of this.ctx.getWebSockets()) {
      if (ws !== server && ws.deserializeAttachment()?.uid === uid) { try { ws.close(4002, 'again'); } catch {} }
    }
    const others = this.ctx.getWebSockets().filter((ws) => ws !== server && ws.deserializeAttachment()?.uid && ws.readyState === 1);
    if (others.length >= ROOM_CAP) { server.send(JSON.stringify({ t: 'full' })); server.close(4003, 'full'); return new Response(null, { status: 101, webSocket: client }); }
    const me = { uid, b: url.searchParams.get('b') === '1' ? 1 : 0, color: v.color, hat: v.hat, look: v.look, gender: v.gender, x: (Math.random() - 0.5) * 6, z: 9 + Math.random() * 2, r: Math.PI, act: null };
    server.serializeAttachment(me);
    server.send(JSON.stringify({ t: 'hi', you: me, peers: others.map((ws) => { const { ct, ...a } = ws.deserializeAttachment(); return a; }), n: others.length + 1, cap: ROOM_CAP, chats: this.recentChats() }));
    this.broadcast({ t: 'join', peer: me, n: others.length + 1 }, server);
    this.count(2);
    return new Response(null, { status: 101, webSocket: client });
  }

  broadcast(msg, except) {
    const s = JSON.stringify(msg);
    for (const ws of this.ctx.getWebSockets()) if (ws !== except && ws.deserializeAttachment()?.uid) { try { ws.send(s); } catch {} }
  }
  // 모아 둔 위치를 한 번에 보냅니다. 새 화면(b)은 묶음 하나, 예전 화면은 한 사람씩 받아요.
  flushMoves() {
    this.moveT = null;
    if (!this.moves.size) return;
    const all = [...this.moves.values()]; this.moves.clear();
    const batch = JSON.stringify({ t: 'ps', a: all });
    let one = null;
    for (const ws of this.ctx.getWebSockets()) {
      const a = ws.deserializeAttachment();
      if (!a?.uid) continue;
      try {
        if (a.b) { if (all.length > 1 || all[0][0] !== a.uid) ws.send(batch); continue; }
        one ||= all.map((e) => [e[0], JSON.stringify({ t: 'p', uid: e[0], x: e[1], z: e[2], r: e[3], m: e[4] })]);
        for (const [uid, txt] of one) if (uid !== a.uid) ws.send(txt);
      } catch {}
    }
  }
  people() { return this.ctx.getWebSockets().filter((ws) => ws.deserializeAttachment()?.uid && ws.readyState === 1).length; }

  // 받은 메시지 20개를 요청 1번으로 셉니다(사용량 어림).
  count(n) {
    this.msgs += n;
    if (Date.now() - this.flushAt > 60000 && this.msgs >= 1) {
      const req = Math.ceil(this.msgs / 20);
      this.msgs = 0; this.flushAt = Date.now();
      this.ctx.waitUntil(this.village().fetch('https://village/internal/usage', { method: 'POST', body: JSON.stringify({ n: req }) }).catch(() => {}));
    }
  }

  async webSocketMessage(ws, raw) {
    this.count(1);
    if (typeof raw !== 'string' || raw.length > 400) return;
    let m; try { m = JSON.parse(raw); } catch { return; }
    const me = ws.deserializeAttachment();
    if (!me?.uid) return;
    const num = (v, lo, hi) => Math.max(lo, Math.min(hi, Number.isFinite(+v) ? +v : 0));
    switch (m.t) {
      case 'p': // 위치
        me.x = num(m.x, -70, 70); me.z = num(m.z, -70, 70); me.r = num(m.r, -10, 10);
        ws.serializeAttachment(me);
        this.moves.set(me.uid, [me.uid, me.x, me.z, me.r, m.m ? 1 : 0]);
        if (!this.moveT) this.moveT = setTimeout(() => this.flushMoves(), 200);
        break;
      case 'wave':
        this.broadcast({ t: 'wave', uid: me.uid }, ws);
        break;
      case 'emote': // 함께하는 동작(하트, 깡충, 빙글)과 점프(hop): 정해진 종류만 전해요
        if (!['heart', 'jump', 'spin', 'hop'].includes(m.e)) return;
        this.broadcast(m.e === 'hop' ? { t: 'emote', uid: me.uid, e: 'hop', n: num(Math.round(m.n), 0, 3), a: m.a ? 1 : 0 } : { t: 'emote', uid: me.uid, e: m.e }, ws); // hop: 이어 뛴 단계(n)와 공중 점프(a)
        break;
      case 'sit': { // 오두막 의자(1~4)와 침대(5, 6), 모닥불 통나무(7~14). 0이면 일어남. 한 자리에는 한 사람만
        const s = Number.isInteger(m.s) && m.s >= 1 && m.s <= 14 ? m.s : 0;
        if (s && this.ctx.getWebSockets().some((o) => { const a = o !== ws && o.readyState === 1 && o.deserializeAttachment(); return a && a.uid && a.uid !== me.uid && a.seat === s; })) {
          try { ws.send(JSON.stringify({ t: 'sit', uid: me.uid, s: 0 })); } catch {} break;
        }
        me.seat = s; ws.serializeAttachment(me);
        this.broadcast({ t: 'sit', uid: me.uid, s }, ws);
        break;
      }
      case 'act': { // 행동 시작/끝: 머리 위 말풍선
        const place = ['tree', 'lake', 'dock', 'shop', 'cabin', 'hill', 'sled', 'rink', 'skate', 'camp'].includes(m.place) ? m.place : null;
        me.act = place; ws.serializeAttachment(me);
        this.broadcast({ t: 'act', uid: me.uid, place }, ws);
        break;
      }
      case 'fx': { // 결과 연출. 글은 보내지 않고 숫자와 종류만 전합니다.
        const kinds = ['wish', 'coin', 'bottle', 'pick', 'burn', 'lantern', 'cookie', 'grow', 'scare', 'sled', 'fish', 'icesled', 'bump', 'firework', 'roast'];
        if (!kinds.includes(m.kind)) return;
        const d = {};
        for (const k of ['x', 'z', 'p', 'hole', 'tree', 'slot', 'shape', 'color', 'light', 'id', 'sx', 'sz']) if (m.d && m.d[k] !== undefined) d[k] = num(m.d[k], -1e6, 1e6);
        this.broadcast({ t: 'fx', uid: me.uid, kind: m.kind, d }, ws);
        break;
      }
      case 'chat': { // 채팅: 쓸 수 없는 말은 #으로 바꿔서 보낸 사람까지 모두에게
        const now = Date.now(), times = (me.ct || []).filter((t) => now - t < 15000);
        if (times.length >= 6 || now - (times[times.length - 1] || 0) < 800) { try { ws.send('{"t":"chat-slow"}'); } catch {} break; }
        if (me.muteTo > now) { try { ws.send(JSON.stringify({ t: 'chat-muted', left: me.muteTo - now })); } catch {} break; }
        let text = clip(String(m.text ?? ''), LIMITS.chat).replace(/\s+/g, ' ').trim();
        if (!text) break;
        // 연락처·SNS 아이디·사는 곳은 보내지 않아요. 10분 안에 3번 시도하면 5분 동안 채팅을 쉬게 해요
        if (contactKind(text)) {
          const tries = (me.pt || []).filter((t) => now - t < 600000); tries.push(now); me.pt = tries;
          if (tries.length >= 3) { me.muteTo = now + 300000; me.pt = []; }
          ws.serializeAttachment(me);
          try { ws.send(JSON.stringify(me.muteTo > now ? { t: 'chat-muted', left: me.muteTo - now } : { t: 'chat-private' })); } catch {}
          break;
        }
        times.push(now); me.ct = times; ws.serializeAttachment(me);
        text = (await this.masker())(text);
        const cur = ws.deserializeAttachment(); if (!cur?.uid) break;
        const id = now * 100 + (this.seq = (this.seq + 1) % 100);
        this.sql.exec('INSERT INTO chat(id,uid,color,text,at) VALUES(?,?,?,?,?)', id, cur.uid, cur.color, text, now);
        this.sql.exec('DELETE FROM chat WHERE id NOT IN (SELECT id FROM chat ORDER BY id DESC LIMIT 60)');
        this.broadcast({ t: 'chat', id, uid: cur.uid, color: cur.color, text, at: now });
        break;
      }
      case 'chat-del': { // 내 말 지우기: 받은 쪽에서도 같은 사람이 쓴 말일 때만 지워요
        if (!Number.isInteger(m.id)) break;
        this.sql.exec('DELETE FROM chat WHERE id=? AND uid=?', m.id, me.uid);
        this.broadcast({ t: 'chat-del', id: m.id, uid: me.uid }, ws);
        break;
      }
      case 'chat-report': { // 다른 사람 말 신고: 마을 기록에 남기고, 서로 다른 3명이면 모두의 화면에서 가려요
        if (!Number.isInteger(m.id)) break;
        const row = this.sql.exec('SELECT id, uid, text, at, hidden FROM chat WHERE id=?', m.id).toArray()[0];
        if (!row || row.uid === me.uid) break;
        try {
          const r = await this.village().fetch('https://village/internal/chat-report', { method: 'POST', body: JSON.stringify({ id: row.id, uid: row.uid, text: row.text, at: row.at, by: me.uid }) });
          const j = await r.json();
          if (j.hide && !row.hidden) { this.sql.exec('UPDATE chat SET hidden=1 WHERE id=?', row.id); this.broadcast({ t: 'chat-hide', id: row.id }); }
        } catch {}
        break;
      }
      case 'look': { // 옷장에서 갈아입음(저장은 마을이 하고, 방은 같은 방 사람들에게 전해요)
        me.color = Number.isInteger(m.color) && m.color >= 0 && m.color < COLORS.length ? m.color : me.color;
        me.look = cleanLook(m.look, me.color, me.hat); me.gender = cleanGender(m.gender);
        ws.serializeAttachment(me);
        this.broadcast({ t: 'look', uid: me.uid, color: me.color, look: me.look, gender: me.gender }, ws);
        break;
      }
      case 'ping': try { ws.send('{"t":"pong"}'); } catch {} break;
    }
  }

  webSocketClose(ws) { this.leave(ws); }
  webSocketError(ws) { this.leave(ws); }
  leave(ws) {
    const me = ws.deserializeAttachment();
    if (!me?.uid) return;
    ws.serializeAttachment(null);
    const still = this.ctx.getWebSockets().some((o) => o !== ws && o.deserializeAttachment()?.uid === me.uid);
    if (!still) this.broadcast({ t: 'leave', uid: me.uid, n: this.people() }, ws);
  }
}
