// 🏮 6. 별빛 언덕 · 풍등 날리기
import * as THREE from 'three';
import { G, tween, wait, fmtDate, esc, hideLocal, easeInOut } from '../game.js';
import { api, applyState, send, poll } from '../net.js';
import { openModal, closeModal, textField, toast, holdButton, whoLine, sfx } from '../ui.js';
import { PLACES, COLORS, groundHeight } from '../../shared/rules.js';
import { begin, finish, V, serverDown } from './common.js';
import { launch, plan, SHAPES } from '../fireworks.js';

const top = PLACES.hill, hy = groundHeight(top.x, top.z);
const glowMat = (hex) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).lerp(new THREE.Color(0xffb35c), 0.72), transparent: true, opacity: 0.95, toneMapped: false });

export const hill = {
  key: 'hill',
  button() {
    if (serverDown()) return null;
    const sky = { icon: '🌌', label: '하늘 올려다보기' };
    if (G.mine?.lantern) return { label: '폭죽 쏘기', alt: sky, sub: '오늘 풍등을 날렸어요 · 내일 또 날릴 수 있어요' };
    return { label: '풍등 날리기', alt: { label: '폭죽 쏘기' }, alt2: sky };
  },

  async alt() { if (G.mine?.lantern) await lookUp(); else await fireworks(); },
  async alt2() { await lookUp(); },

  async start() {
    if (G.mine?.lantern) { await fireworks(); return; }
    // 눈사람은 돌 받침 앞으로. 카메라는 눈사람 뒤에서 낮게 내려가 하늘을 올려다봄
    const low = { pos: V(top.x + 0.5, hy + 0.85, top.z + 3.15), look: V(top.x, hy + 6.5, top.z - 7) }; // 울타리 입구 간판 안쪽에서 올려다보기
    await begin('hill', { x: top.x, z: top.z + 1.7, face: Math.PI, camera: low });
    form('');
  },

  onFx(peer, kind, d) {
    if (kind === 'firework') { peer.sm.throwT = 0.6; const o = launch(d, peer.sm.pos.clone().add(V(0, 1, 0))); G.onFirework?.(o); return; }
    if (kind !== 'lantern') return;
    rise(peer.sm.pos.clone().add(V(0, 1.2, 0)), G.W.lanternSpot(d.id), COLORS[peer.color]?.hex, false).then(() => setTimeout(poll, 400));
  },

  read(l) {
    const mineL = l.uid === G.me.id, inSky = G.acting === 'hill-sky';
    const s = openModal(`<div class="lantern-read">${whoLine(l.uid, l.color)}<p class="read-text">${esc(l.text)}</p><p class="read-meta">${mineL ? '내가 ' : ''}${fmtDate(l.created)}에 날린 풍등</p></div>
      <div class="row">${mineL ? '' : '<button class="btn btn-ghost" type="button" id="rep">신고</button>'}<button class="btn" type="button" id="ok">닫기</button></div>`, { center: true, onClose: () => { if (inSky && G.acting === 'hill-sky') skyPanel(); } });
    s.querySelector('#ok').addEventListener('click', () => closeModal());
    s.querySelector('#rep')?.addEventListener('click', async () => {
      hideLocal('lantern:' + l.id); closeModal();
      G.W.setLanterns(G.world.lanterns.filter((x) => !G.hidden.has('lantern:' + x.id)));
      toast('신고했어요. 내 화면에서 숨겼어요');
      await api('/report', { kind: 'lantern', id: l.id });
    });
  },
};

function form(text, err = '') {
  const me = COLORS[G.me.color].hex;
  const s = openModal(`<h2>풍등에 소원 쓰기</h2>
    <div class="lantern-face" id="face" style="--me:${me}"><div id="f" data-ph="하늘에 띄울 소원" data-label="소원"></div></div>
    <p class="err">${esc(err)}</p>
    <div class="row center"><button class="btn btn-primary btn-lg hold" type="button" id="light"><i></i>길게 눌러 불 붙이기</button></div>`, { onClose: finish });
  const f = textField(s, '#f', 'lantern');
  if (text) f.value = text;
  const face = s.querySelector('#face'), b = s.querySelector('#light');
  let full = false, sending = false;
  // 2초 동안 길게 누르면 불이 켜지며 등이 부풀어 오름. 중간에 떼면 불이 꺼지고 처음부터
  const h = holdButton(b, 2000, {
    onProgress: (k) => { if (!full) face.style.setProperty('--glow', k); },
    onDone: () => { full = true; sfx.hum(); b.lastChild.textContent = '손을 놓아 보세요'; },
    onCancel: () => { if (!full) { face.style.setProperty('--glow', 0); } },
  });
  const release = async () => {
    if (!full || sending) return;
    sending = true;
    const t = (await f.final()).trim();
    if (!t) { s.querySelector('.err').textContent = '소원을 적어 주세요'; full = false; sending = false; h.reset(); b.lastChild.textContent = '길게 눌러 불 붙이기'; face.style.setProperty('--glow', 0); return; }
    const res = await api('/lantern', { text: t });
    if (!res.ok) { // 등은 날아가지 않고 불이 켜진 채로 다시 보내기
      s.querySelector('.err').textContent = res.code === 'offline' ? '보내지 못했어요. 다시 보낼까요?' : res.msg;
      b.lastChild.textContent = res.code === 'offline' ? '다시 보내기' : '길게 눌러 불 붙이기';
      if (res.code !== 'offline') { full = false; h.reset(); face.style.setProperty('--glow', 0); }
      sending = false; return;
    }
    closeModal(true);
    send({ t: 'fx', kind: 'lantern', d: { id: res.id } });
    const P = G.player; P.setExpr('smile');
    await rise(P.pos.clone().add(V(0, 1.2, -0.3)), G.W.lanternSpot(res.id), me, true);
    applyState({ ok: true, world: res.world, me: res.me });
    toast('풍등이 당신의 바람을 싣고 올라가요.', 2800); sfx.chime();
    await wait(900);
    await lookUp(true);
  };
  b.addEventListener('pointerup', release);
  b.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') release(); });
  b.addEventListener('click', () => { if (full) release(); });
}

// 등이 손을 떠나 5초 동안 천천히 올라가고, 카메라가 따라 하늘을 올려다봄
async function rise(from, to, hex, follow) {
  const m = new THREE.Mesh(G.W.lanternGeo, glowMat(hex)); m.scale.setScalar(1.6); m.position.copy(from); G.scene.add(m);
  const light = new THREE.PointLight(0xffb35c, 3, 6); m.add(light);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: G.W.haloTex, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending })); halo.scale.setScalar(2.4); halo.position.y = 0.45; m.add(halo);
  if (follow) G.cam.override = { pos: V(top.x + 1.2, hy + 1.4, top.z + 6.5), look: from.clone(), update() { this.look.lerp(m.position, 0.2); } };
  await tween(5000, (k) => {
    m.position.lerpVectors(from, to, k);
    m.position.x += Math.sin(k * 9) * 0.3 * (1 - k); m.rotation.y = k * 2;
  }, easeInOut);
  G.scene.remove(m);
}

// 🌌 하늘 올려다보기: 언덕 위에서 하늘을 둘러보고, 풍등을 누르면 소원을 읽어요.
// 끌어서 둘러보고, '내 풍등'으로 내 등을 찾아갈 수 있어요.
let skyYaw = Math.PI, skyPitch = 0.55;
async function lookUp(afterLaunch = false) {
  if (G.acting !== 'hill') await begin('hill', { x: top.x, z: top.z + 1.7, face: Math.PI });
  G.acting = 'hill-sky';
  const P = G.player, eye = V(top.x, hy + 1.6, top.z + 2.5);
  const W = G.W, mineI = W.myLanternIdx;
  if (afterLaunch && mineI >= 0) aimAt(W.lanternCur[mineI], eye); else { skyYaw = Math.PI; skyPitch = 0.5; }
  const target = V();
  G.cam.override = {
    pos: eye, look: target, noDecay: true,
    update() { target.set(eye.x + Math.sin(skyYaw) * Math.cos(skyPitch) * 10, eye.y + Math.sin(skyPitch) * 10, eye.z + Math.cos(skyYaw) * Math.cos(skyPitch) * 10); },
  };
  G.cam.override.update();
  G.skyDrag = (dx, dy) => { skyYaw -= dx * 0.005; skyPitch = Math.max(0.05, Math.min(1.35, skyPitch + dy * 0.004)); };
  skyPanel();
}
export function skyPanel() {
  const eye = V(top.x, hy + 1.6, top.z + 2.5), mineI = G.W.myLanternIdx;
  const n = G.world?.lanterns?.length || 0;
  const s = openModal(`<p class="sky-count">🏮 하늘에 풍등 <b>${n}</b>개${G.world?.stars ? ` · ✨ 별 ${G.world.stars}개` : ''}</p>
    <p class="sub center" style="margin:4px 0 10px">화면을 끌어서 둘러보고, 풍등을 누르면 소원을 읽을 수 있어요</p>
    <div class="row center">${mineI >= 0 ? '<button class="btn" type="button" id="mine">내 풍등 찾기</button>' : ''}<button class="btn btn-primary" type="button" id="ok">다 봤어요</button></div>`,
  { onClose: () => { G.skyDrag = null; finish(); } });
  s.closest('.modal').classList.add('sky');
  s.querySelector('#ok').addEventListener('click', () => closeModal());
  s.querySelector('#mine')?.addEventListener('click', () => { const i = G.W.myLanternIdx; if (i >= 0) { sfx.sparkle(); aimAt(G.W.lanternCur[i], eye, true); } });
}
function aimAt(p, eye, smooth = false) {
  if (!p) return;
  const dx = p.x - eye.x, dy = p.y - eye.y, dz = p.z - eye.z;
  const y1 = Math.atan2(dx, dz), p1 = Math.max(0.05, Math.min(1.35, Math.atan2(dy, Math.hypot(dx, dz))));
  if (!smooth || G.reduce) { skyYaw = y1; skyPitch = p1; return; }
  const y0 = skyYaw, p0 = skyPitch, dyaw = Math.atan2(Math.sin(y1 - y0), Math.cos(y1 - y0));
  tween(900, (k) => { skyYaw = y0 + dyaw * k; skyPitch = p0 + (p1 - p0) * k; }, easeInOut);
}

// 🎆 폭죽 쏘기: 모양을 고르고 몇 번이든. 같은 방 사람이면 마을 어디서든 함께 봐요
let fwShape = 0;
async function fireworks() {
  const look = V(top.x, hy + 8.6, top.z - 7), aim = look.clone(), pos = V(top.x + 0.5, hy + 0.85, top.z + 3.15);
  await begin('hill', { x: top.x, z: top.z + 1.7, face: Math.PI, camera: { pos, look, update(dt) { look.lerp(aim, Math.min(1, dt * 1.6)); } } });
  const el = document.createElement('div'); el.className = 'fish-hud fw-hud';
  el.innerHTML = `<p class="msg">마을에 있는 모두가 함께 볼 수 있어요</p>
    <div class="fw-shapes" role="radiogroup" aria-label="폭죽 모양">${SHAPES.map((n, i) => `<button type="button" role="radio" data-s="${i}">${n}</button>`).join('')}</div>
    <div class="row"><button type="button" class="big">폭죽 쏘기</button><button type="button" class="stop">그만하기</button></div>`;
  document.body.appendChild(el);
  const big = el.querySelector('.big'), chips = [...el.querySelectorAll('[data-s]')];
  const mark = () => chips.forEach((c, i) => c.setAttribute('aria-checked', i === fwShape));
  chips.forEach((c, i) => c.addEventListener('click', () => { fwShape = i; mark(); sfx.tap(); })); mark();
  let next = 0, open = true;
  const fire = () => {
    const now = performance.now(); if (!open || now < next) return; next = now + 700;
    big.classList.remove('pop'); void big.offsetWidth; big.classList.add('pop');
    const d = plan(fwShape), o = launch(d, G.player.pos.clone().add(V(0, 1, 0))); G.player.throwT = 0.6;
    send({ t: 'fx', kind: 'firework', d });
    aim.copy(o.at).sub(pos).normalize().multiplyScalar(12).add(pos); // 터지는 쪽으로 천천히 고개를 돌려요
  };
  const stop = () => { if (!open) return; open = false; removeEventListener('keydown', key); el.remove(); finish(); };
  const key = (e) => { if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) fire(); } else if (e.key === 'Escape') stop(); };
  big.addEventListener('click', (e) => { if (e.detail > 0) big.blur(); fire(); }); el.querySelector('.stop').addEventListener('click', stop);
  addEventListener('keydown', key);
}
