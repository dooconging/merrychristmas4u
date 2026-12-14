// 여러 파일이 함께 쓰는 마을 상태와 작은 도구들
export const G = {
  me: null,        // { id, token, color, hat, rerolled }
  world: null,     // 서버에서 받은 마을 모습
  mine: null,      // 서버에서 받은 내 오늘 기록
  peers: new Map(),// 같은 방 눈사람들
  online: false,   // 방 연결 여부
  watch: false,    // 구경 모드(하루 한도 80% 넘음)
  busy: false,     // 행동 중이면 걷지 않음
  reduce: matchMedia('(prefers-reduced-motion: reduce)').matches,
  fortunes: [],
  hidden: new Set(JSON.parse(localStorage.getItem('sobok:hidden') || '[]')), // 내가 신고해서 내 화면에서 숨긴 글
};
export const hideLocal = (key) => { G.hidden.add(key); localStorage.setItem('sobok:hidden', JSON.stringify([...G.hidden].slice(-500))); };

// 애니메이션: 매 프레임 tick()이 불립니다.
const jobs = new Set();
export function tween(ms, fn, ease = easeInOut) {
  return new Promise((resolve) => {
    if (ms <= 0) { fn(1); resolve(); return; }
    const job = { t0: performance.now(), ms, fn, ease, resolve };
    jobs.add(job);
  });
}
export function tick(now) {
  for (const j of jobs) {
    const k = Math.min(1, (now - j.t0) / j.ms);
    j.fn(j.ease(k));
    if (k >= 1) { jobs.delete(j); j.resolve(); }
  }
}
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
export const easeOut = (t) => 1 - (1 - t) ** 3;
export const linear = (t) => t;
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
// 같은 값이면 늘 같은 0~1 난수(아이디, 글 번호로 위치를 정할 때)
export function rand(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const fmtDate = (t) => { const d = new Date(t + 9 * 3600e3); return `${d.getUTCFullYear()}.${d.getUTCMonth() + 1}.${d.getUTCDate()}`; };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
