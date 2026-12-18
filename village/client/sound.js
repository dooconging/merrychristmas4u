// 소리는 파일 없이 브라우저에서 바로 만듭니다. 소리를 꺼도 모든 행동을 끝까지 할 수 있습니다.
let ctx, master, noiseBuf, fireNode, fireGain;
let on = localStorage.getItem('sobok:sound') !== 'off';
export const isOn = () => on;
export function setOn(v) {
  on = v; localStorage.setItem('sobok:sound', v ? 'on' : 'off');
  if (master) master.gain.setTargetAtTime(v ? 0.8 : 0, ctx.currentTime, 0.02);
  bgmSync();
}
// 배경음악: '느림보의 하루'를 끝없이 반복해요. 소리 끄기를 따르고, 설정에서 배경음악만 따로 끌 수도 있어요
let bgmEl = null, bgmGain = null, bgmOn = localStorage.getItem('sobok:bgm') !== 'off', bgmT = 0;
const BGM_VOL = 0.34;
export const isBgmOn = () => bgmOn;
export const bgmState = () => bgmEl && { at: +bgmEl.currentTime.toFixed(1), paused: bgmEl.paused, loop: bgmEl.loop, vol: bgmGain && +bgmGain.gain.value.toFixed(2) }; // 점검용
export function setBgm(v) { bgmOn = v; localStorage.setItem('sobok:bgm', v ? 'on' : 'off'); bgmSync(); }
function bgmSync() {
  if (!bgmEl || !ctx) return;
  clearTimeout(bgmT);
  if (on && bgmOn && !document.hidden) { // 살며시 커지며 시작
    bgmGain.gain.setTargetAtTime(BGM_VOL, ctx.currentTime, 0.8);
    if (bgmEl.paused) bgmEl.play().catch(() => {});
  } else { // 살며시 줄이고 멈춤(다시 켜면 이어서)
    bgmGain.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
    bgmT = setTimeout(() => bgmEl.pause(), 450);
  }
}
function startBgm() {
  if (bgmEl) return;
  bgmEl = new Audio('/audio/bgm.mp3'); bgmEl.loop = true; bgmEl.preload = 'auto';
  bgmEl.setAttribute('playsinline', '');
  bgmGain = ctx.createGain(); bgmGain.gain.value = 0;
  ctx.createMediaElementSource(bgmEl).connect(bgmGain); bgmGain.connect(master);
}
export function wake() {
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = on ? 0.8 : 0; master.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    ctx.resume();
    startBgm(); if (bgmEl.paused) bgmSync(); // 처음 누른 순간부터 음악이 흘러요(브라우저는 누르기 전엔 소리를 막아요)
  } catch {}
}
document.addEventListener('visibilitychange', () => { if (!ctx) return; document.hidden ? ctx.suspend() : ctx.resume(); bgmSync(); });

function tone(freq, dur, { type = 'sine', vol = 0.25, at = 0, slide = 0, attack = 0.005 } = {}) {
  if (!ctx || !on) return;
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
}
function noise(dur, { vol = 0.2, at = 0, freq = 1200, q = 0.8, type = 'bandpass', sweep = 0 } = {}) {
  if (!ctx || !on) return;
  const t = ctx.currentTime + at, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
  if (sweep) f.frequency.exponentialRampToValueAtTime(freq * sweep, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random()); s.stop(t + dur + 0.05);
}

export const sfx = {
  tap() { tone(880, 0.08, { vol: 0.12, type: 'triangle' }); },
  enter() { tone(660, 0.12, { vol: 0.12 }); tone(990, 0.18, { vol: 0.1, at: 0.08 }); },
  ding() { tone(1320, 0.9, { vol: 0.16 }); tone(1980, 0.7, { vol: 0.08, at: 0.01 }); tone(2640, 0.4, { vol: 0.04, at: 0.02 }); },
  bell() { [0, 0.12, 0.24].forEach((at, i) => tone([1568, 1319, 1760][i], 0.8, { vol: 0.12, at })); },
  sparkle() { [0, 0.06, 0.12, 0.2].forEach((at, i) => tone(1800 + i * 300, 0.25, { vol: 0.06, at })); },
  plop() { tone(520, 0.18, { vol: 0.3, slide: 0.4 }); noise(0.2, { vol: 0.12, freq: 2200, at: 0.03 }); },
  splash() { noise(0.7, { vol: 0.3, freq: 1600, q: 0.5, sweep: 0.3 }); tone(300, 0.2, { vol: 0.15, slide: 0.5 }); },
  clink() { tone(2400, 0.12, { vol: 0.12, type: 'triangle' }); tone(3100, 0.1, { vol: 0.06, at: 0.04 }); },
  whoosh() { noise(0.6, { vol: 0.18, freq: 400, sweep: 6, q: 1.2 }); },
  pop() { tone(180, 0.12, { vol: 0.35, slide: 2.4, type: 'triangle' }); },
  // 점프: 이어서 뛸수록 소리도 한 칸씩 높아져요. 공중에서 한 번 더 뛰면 '뾰옹'
  hop(lv = 0, air = false) { const f = 180 * (1 + lv * 0.28) * (air ? 1.5 : 1); tone(f, air ? 0.16 : 0.12, { vol: 0.32, slide: air ? 3 : 2.4, type: 'triangle' }); if (air) tone(f * 2, 0.12, { vol: 0.06, at: 0.05, slide: 1.6 }); if (lv >= 3) [0.08, 0.14, 0.2].forEach((at, i) => tone(1600 + i * 400, 0.2, { vol: 0.05, at })); },
  land(k = 0.5) { noise(0.12, { vol: 0.08 + k * 0.22, freq: 500, q: 0.7, type: 'lowpass' }); },
  crunch() { for (let i = 0; i < 6; i++) noise(0.06, { vol: 0.18, freq: 2500 + Math.random() * 2000, at: i * 0.05 + Math.random() * 0.02, q: 2 }); },
  crack() { noise(0.12, { vol: 0.35, freq: 3000, q: 1.5 }); tone(400, 0.06, { vol: 0.1, type: 'square', slide: 0.5 }); },
  rustle() { for (let i = 0; i < 4; i++) noise(0.15, { vol: 0.08, freq: 5000, q: 0.6, at: i * 0.12 }); },
  flare() { tone(120, 0.6, { vol: 0.3, slide: 0.4, attack: 0.02 }); noise(0.5, { vol: 0.3, freq: 300, sweep: 4, q: 0.5, type: 'lowpass' }); noise(1.6, { vol: 0.35, freq: 600, sweep: 0.4, q: 0.4, type: 'lowpass' }); for (let i = 0; i < 12; i++) noise(0.04, { vol: 0.2, freq: 3000, at: Math.random() * 1.5, q: 3 }); },
  hum() { tone(220, 1.8, { vol: 0.06, attack: 0.6 }); tone(330, 1.8, { vol: 0.04, attack: 0.6 }); },
  chime() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 1.2, { vol: 0.09, at: i * 0.12 })); },
  sad() { tone(440, 0.25, { vol: 0.12, slide: 0.8, type: 'triangle' }); tone(349, 0.4, { vol: 0.12, at: 0.22, slide: 0.85, type: 'triangle' }); },
  // 지도 펼치기: 접힌 종이가 '촥' 펼쳐지는 두 번의 펄럭임 + 반짝 방울 소리
  unfold() {
    noise(0.16, { vol: 0.26, freq: 900, q: 0.7, sweep: 3.2 }); noise(0.22, { vol: 0.3, freq: 1400, q: 0.6, sweep: 2.6, at: 0.14 });
    noise(0.09, { vol: 0.14, freq: 4200, q: 1.2, at: 0.3 });
    [0, 0.07, 0.14].forEach((at, i) => tone([1568, 2093, 2637][i], 0.5, { vol: 0.05, at: 0.36 + at }));
  },
  door() { noise(0.45, { vol: 0.1, freq: 380, q: 3, sweep: 1.8 }); tone(150, 0.4, { vol: 0.06, slide: 1.5, type: 'triangle' }); },
  doorShut() { tone(95, 0.16, { vol: 0.28, type: 'triangle', slide: 0.6 }); noise(0.12, { vol: 0.2, freq: 800 }); },
  // 발소리: 눈은 뽀드득, 나무는 통, 돌은 톡, 모래는 사각
  step(kind = 'snow') {
    const r = Math.random();
    if (kind === 'wood') { tone(150 + r * 40, 0.07, { vol: 0.07, type: 'triangle', slide: 0.7 }); noise(0.04, { vol: 0.04, freq: 900, q: 1.5 }); return; }
    if (kind === 'stone') { noise(0.035, { vol: 0.06, freq: 3200 + r * 800, q: 2.5 }); noise(0.07, { vol: 0.05, freq: 1400 + r * 600, q: 1.2, at: 0.012 }); return; }
    if (kind === 'sand') { noise(0.11, { vol: 0.05, freq: 3800 + r * 1200, q: 0.7, sweep: 0.6 }); return; }
    noise(0.05, { vol: 0.05, freq: 300 + r * 80, q: 0.9, type: 'lowpass' });
    for (let i = 0; i < 3; i++) noise(0.03, { vol: 0.045, freq: 1900 + Math.random() * 1600, q: 3, at: 0.01 + i * 0.022 + Math.random() * 0.01 });
  },
  // 폭죽: 휘이익 올라가는 소리, 멀리서 펑 하고 자글자글(멀수록 작고 늦게)
  rocket(v = 1) { tone(520, 1.0, { vol: 0.07 * v, slide: 3.4, attack: 0.12 }); noise(1.0, { vol: 0.12 * v, freq: 900, q: 0.8, sweep: 4 }); },
  boom(v = 1, at = 0) {
    tone(92, 0.8, { vol: 0.5 * v, slide: 0.42, attack: 0.004, at }); noise(0.9, { vol: 0.42 * v, freq: 420, q: 0.4, sweep: 0.35, type: 'lowpass', at });
    for (let i = 0; i < 12; i++) noise(0.04, { vol: 0.07 * v, freq: 3200 + Math.random() * 3000, q: 3, at: at + 0.75 + Math.random() * 1.2 });
  },
  wave() { tone(1047, 0.1, { vol: 0.08 }); tone(1319, 0.14, { vol: 0.08, at: 0.09 }); },
};

// 벽난로 장작 소리: 오두막 가까이 가면 들립니다.
// 썰매 미끄러지는 소리: 속도에 따라 커지고 높아짐
export function sledLoop() {
  if (!ctx || !on) return { set() {}, stop() {} };
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; s.loop = true; f.type = 'bandpass'; f.Q.value = 0.7; f.frequency.value = 700; g.gain.value = 0;
  s.connect(f); f.connect(g); g.connect(master); s.start();
  return {
    set(v) { const t = ctx.currentTime; g.gain.setTargetAtTime(Math.min(0.16, v * 0.014), t, 0.08); f.frequency.setTargetAtTime(500 + v * 160, t, 0.1); },
    stop() { const t = ctx.currentTime; g.gain.setTargetAtTime(0, t, 0.15); s.stop(t + 0.8); },
  };
}
export function fireLevel(v) {
  if (!ctx) return;
  if (!fireNode) {
    fireNode = ctx.createBufferSource(); fireNode.buffer = noiseBuf; fireNode.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500;
    fireGain = ctx.createGain(); fireGain.gain.value = 0;
    fireNode.connect(f); f.connect(fireGain); fireGain.connect(master); fireNode.start();
    setInterval(() => { if (fireGain.gain.value > 0.01 && Math.random() < 0.5) noise(0.03, { vol: fireGain.gain.value * 2.5, freq: 2500 + Math.random() * 2500, q: 4 }); }, 140);
  }
  fireGain.gain.setTargetAtTime(v * 0.12, ctx.currentTime, 0.4);
}
