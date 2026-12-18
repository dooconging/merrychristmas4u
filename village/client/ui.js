// 화면 위의 것들: 행동 버튼, 알림, 행동 화면(모달), 글 입력칸
import { G, esc } from './game.js';
import { COLORS, LIMITS, chars, countChars, clip, maskPatterns } from '../shared/rules.js';
import { api } from './net.js';
import { sfx } from './sound.js';

const $ = (s, r = document) => r.querySelector(s);
export { $ };

let toastTimer;
export function toast(msg, ms = 2200) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), ms);
}
let arriveTimer;
export function arrive(msg, sub = '') {
  const a = $('#arrive'); a.textContent = ''; a.classList.toggle('two', !!sub);
  const t = document.createElement('span'); t.className = 'arrive-t'; t.textContent = msg; a.append(t);
  if (sub) { const s = document.createElement('span'); s.className = 'arrive-s'; s.textContent = sub; a.append(s); }
  a.classList.add('on');
  clearTimeout(arriveTimer); arriveTimer = setTimeout(() => a.classList.remove('on'), sub ? 2800 : 1800);
}

// 행동 버튼: 지도 열기(마음이 가는 곳으로 떠나요) / 켜짐 / 진행 중(숨김) / 오늘 다 씀 / 기다리는 중 / 연결 끊김 / 붐빔
const btn = () => $('#act-btn');
let lastKey = '';
// 행동 버튼 글자 앞 이모지. 지금은 빼 두었어요. 다시 보이게 하려면 true로
const BTN_ICON = false;
export function setAction({ key = '', icon = '', label = '마음이 가는 곳으로 떠나요', state = 'browse', sub = '', cool = 0, alt = null, alt2 = null }) {
  const b = btn();
  // 옆 버튼(예: 부두의 '유리병 줍기')
  for (const [a, alt_] of [[$('#act-alt'), alt], [$('#act-alt2'), alt2]]) {
    a.hidden = !alt_ || state === 'progress';
    if (!alt_ || state === 'progress') continue;
    a.querySelector('.act-icon').textContent = alt_.icon || ''; a.querySelector('.act-icon').hidden = !BTN_ICON || !alt_.icon;
    a.querySelector('.act-label').textContent = alt_.label;
    const off = alt_.state === 'gray'; a.classList.toggle('gray', off); a.disabled = off; a.setAttribute('aria-disabled', off);
  }
  b.hidden = state === 'progress';
  $('#act-sub').textContent = state === 'progress' ? '' : sub;
  if (state === 'progress') return;
  b.className = 'act ' + (state === 'browse' ? 'browse' : state === 'on' ? '' : 'gray') + (cool > 0 ? ' cool' : '');
  b.style.setProperty('--p', cool);
  b.querySelector('.act-icon').textContent = icon; b.querySelector('.act-icon').hidden = !BTN_ICON || !icon;
  b.querySelector('.act-label').textContent = label;
  const live = state === 'on' || state === 'browse'; // browse: 누르면 지도가 열려요
  b.disabled = !live;
  b.setAttribute('aria-disabled', !live);
  if (key && key !== lastKey && state !== 'browse') { b.classList.remove('bounce'); void b.offsetWidth; b.classList.add('bounce'); }
  lastKey = key;
}

// 행동 화면. Escape나 닫기(X)로 언제든 그만둘 수 있고, 그만두면 아무것도 저장되지 않습니다.
let current = null;
export function openModal(html, { center = false, onClose, closable = true, wide = false } = {}) {
  closeModal(true);
  const root = $('#modal-root');
  const m = document.createElement('div'); m.className = 'modal' + (center ? ' center' : '');
  m.innerHTML = `<div class="sheet${wide ? ' wide' : ''}" role="dialog" aria-modal="true">${closable ? '<button class="close" type="button" aria-label="닫기">✕</button>' : ''}${html}</div>`;
  root.append(m);
  current = { el: m, onClose };
  m.querySelector('.close')?.addEventListener('click', () => closeModal());
  setTimeout(() => (m.querySelector('[autofocus]') || m.querySelector('textarea,button:not(.close)'))?.focus({ preventScroll: true }), 50);
  return m.querySelector('.sheet');
}
export function closeModal(silent) {
  if (!current) return;
  const c = current; current = null; c.el.remove();
  if (!silent) c.onClose?.();
}
export const modalOpen = () => !!current;
addEventListener('keydown', (e) => { if (e.key === 'Escape' && current) { e.preventDefault(); closeModal(); } });

// 글 입력칸: 글자 수(이모지 1개 = 1글자), 줄 수 제한, 금지어는 #으로 바꾸고 2초 알림
export function textField(sheet, sel, kind, { check = true } = {}) {
  const wrap = sheet.querySelector(sel);
  const [max, lines] = LIMITS[kind];
  wrap.classList.add('field');
  wrap.innerHTML = `<p class="warn" role="status">마을에서 쓸 수 없는 말이라 #으로 바꿨어요</p><textarea rows="${lines}" ${wrap.dataset.ph ? `placeholder="${esc(wrap.dataset.ph)}"` : ''} aria-label="${esc(wrap.dataset.label || '글')}"></textarea><span class="count">0/${max}</span>`;
  const ta = wrap.querySelector('textarea'), cnt = wrap.querySelector('.count'), warn = wrap.querySelector('.warn');
  let timer, seq = 0, warnTimer;
  const showWarn = () => { warn.classList.add('on'); clearTimeout(warnTimer); warnTimer = setTimeout(() => warn.classList.remove('on'), 2000); };
  const setVal = (v) => { const pos = ta.selectionStart; ta.value = v; try { ta.setSelectionRange(pos, pos); } catch {} cnt.textContent = `${countChars(v)}/${max}`; };
  const fix = () => {
    let v = ta.value;
    const clipped = clip(v, [max, lines]);
    if (check) { const m = maskPatterns(clipped); if (m !== clipped) showWarn(); v = m; } else v = clipped;
    if (v !== ta.value) setVal(v); else cnt.textContent = `${countChars(v)}/${max}`;
  };
  ta.addEventListener('input', () => {
    fix();
    if (!check) return;
    clearTimeout(timer);
    timer = setTimeout(async () => { // 금지어는 서버에서만 알고 있어서, 쓰다 멈추면 서버에 물어봅니다.
      const mine = ++seq, before = ta.value;
      if (!before.trim()) return;
      const r = await api('/mask', { text: before, kind });
      if (mine !== seq || !r.ok || ta.value !== before) return;
      if (r.text !== before) { setVal(r.text); showWarn(); }
    }, 450);
  });
  ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && ta.value.split('\n').length >= lines) e.preventDefault(); });
  return {
    el: ta,
    get value() { return ta.value; },
    set value(v) { ta.value = v; fix(); },
    // 보내기 직전: 서버가 다시 검사한 글로 바꿔 보여줌
    async final() {
      clearTimeout(timer); seq++;
      if (!check) return ta.value;
      const r = await api('/mask', { text: ta.value, kind });
      if (r.ok && r.text !== ta.value) { setVal(r.text); showWarn(); }
      return r.ok ? r.text : ta.value;
    },
  };
}

// 길게 누르기 버튼(마우스, 손가락, Space)
export function holdButton(el, ms, { onProgress, onDone, onCancel }) {
  let t0 = 0, raf = 0, done = false;
  const step = () => { const k = Math.min(1, (performance.now() - t0) / ms); el.style.setProperty('--p', k); onProgress?.(k); if (k >= 1) { done = true; onDone?.(); return; } raf = requestAnimationFrame(step); };
  const start = (e) => { e?.preventDefault?.(); if (t0 && !done) return; done = false; t0 = performance.now(); raf = requestAnimationFrame(step); };
  const stop = () => { if (!t0) return; cancelAnimationFrame(raf); const was = done; t0 = 0; if (!was) { el.style.setProperty('--p', 0); onProgress?.(0); onCancel?.(); } };
  el.addEventListener('pointerdown', start); el.addEventListener('pointerup', stop); el.addEventListener('pointerleave', stop); el.addEventListener('pointercancel', stop);
  el.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) start(e); });
  el.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') stop(); });
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  return { reset() { t0 = 0; done = false; el.style.setProperty('--p', 0); onProgress?.(0); } };
}

export const colorDot = (c) => `<i class="dot" style="background:${COLORS[c]?.hex || '#bbb'}"></i>`;
export function whoLine(uid, color) { return `<div class="read-who">${colorDot(color)}<span>${esc(uid)}</span></div>`; }

// 장소 공통: 저장이 안 되면 글은 두고 "다시 보내기"
export function retryUI(sheet, msg) {
  const e = sheet.querySelector('.err'); if (e) e.textContent = msg || '보내지 못했어요. 다시 보낼까요?';
}
export { sfx, chars };
