// 키 설정: 기능마다 키 하나씩, 이 기기에만 저장해요. 방향키는 언제나 걷기로도 쓸 수 있어요.
// 글자(e.key)가 아니라 키 자리(e.code)로 알아봐요: 한글 입력 상태면 W가 'ㅈ'로 들어오거든요.
const STORE = 'sobok:keys';
export const KEY_ACTIONS = [
  { id: 'up', name: '앞으로 걷기', def: 'KeyW' },
  { id: 'left', name: '왼쪽으로 걷기', def: 'KeyA' },
  { id: 'down', name: '뒤로 걷기', def: 'KeyS' },
  { id: 'right', name: '오른쪽으로 걷기', def: 'KeyD' },
  { id: 'jump', name: '점프', def: 'Space' },
  { id: 'act', name: '상호작용', def: 'KeyF' },
  { id: 'alt', name: '옆 행동', def: 'KeyR' },
  { id: 'alt2', name: '두 번째 옆 행동', def: 'KeyG' },
  { id: 'chat', name: '채팅', def: 'Enter' },
  { id: 'emote', name: '함께하는 동작', def: 'KeyE' },
  { id: 'map', name: '지도', def: 'KeyM' },
  { id: 'dex', name: '물고기 도감', def: 'KeyB' },
];
export const MOVES = new Set(['up', 'left', 'down', 'right']);
const ARROWS = { ArrowUp: 'up', ArrowLeft: 'left', ArrowDown: 'down', ArrowRight: 'right' };
// 쓸 수 없는 키: 닫기(Esc), 초점 옮기기(Tab), 늘 걷기인 방향키, 단축키에 쓰는 키
export const RESERVED = new Set(['Escape', 'Tab', 'CapsLock', 'MetaLeft', 'MetaRight', 'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight', 'ContextMenu', 'Fn', ...Object.keys(ARROWS)]);

let map = load();
function load() {
  let s = {}; try { s = JSON.parse(localStorage.getItem(STORE) || '{}') || {}; } catch {}
  const m = {};
  for (const a of KEY_ACTIONS) m[a.id] = typeof s[a.id] === 'string' && !RESERVED.has(s[a.id]) ? s[a.id] : a.def;
  return m;
}
const subs = new Set();
function save() { try { localStorage.setItem(STORE, JSON.stringify(map)); } catch {} subs.forEach((f) => f()); }
export const onKeysChange = (fn) => subs.add(fn);
export const keyOf = (id) => map[id];
export function actionOf(code) {
  for (const a of KEY_ACTIONS) if (map[a.id] === code) return a.id;
  return ARROWS[code] || null;
}
// 다른 기능이 이미 쓰는 키면 두 기능의 키를 서로 바꿔요. 바뀐 기능의 id를 돌려줘요.
export function setKey(id, code) {
  const other = KEY_ACTIONS.find((a) => a.id !== id && map[a.id] === code);
  if (other) map[other.id] = map[id];
  map[id] = code; save();
  return other?.id || null;
}
export function resetKeys() { map = Object.fromEntries(KEY_ACTIONS.map((a) => [a.id, a.def])); save(); }
export const isDefault = () => KEY_ACTIONS.every((a) => map[a.id] === a.def);

const NAMES = {
  Space: '스페이스', Enter: 'Enter', Backspace: '←Back', ShiftLeft: '왼쪽 Shift', ShiftRight: '오른쪽 Shift', Delete: 'Del', Insert: 'Ins', Home: 'Home', End: 'End', PageUp: 'PgUp', PageDown: 'PgDn',
  Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', Backquote: '`', IntlBackslash: '\\',
  NumpadEnter: '숫자판 Enter', NumpadAdd: '숫자판 +', NumpadSubtract: '숫자판 -', NumpadMultiply: '숫자판 *', NumpadDivide: '숫자판 /', NumpadDecimal: '숫자판 .',
  Lang1: '한/영', Lang2: '한자', HangulMode: '한/영', HanjaMode: '한자',
};
export function keyLabel(code) {
  if (!code) return '';
  if (NAMES[code]) return NAMES[code];
  let m;
  if ((m = /^Key([A-Z])$/.exec(code))) return m[1];
  if ((m = /^Digit(\d)$/.exec(code))) return m[1];
  if ((m = /^Numpad(\d)$/.exec(code))) return '숫자판 ' + m[1];
  return code;
}
// 걷기 키 네 개를 짧게: 기본이면 'WASD'
export function moveLabel() {
  const ks = ['up', 'left', 'down', 'right'].map((k) => keyLabel(map[k]));
  return ks.every((k) => k.length === 1) ? ks.join('') : ks.join(' ');
}
