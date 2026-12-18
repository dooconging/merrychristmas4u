// 마을 지도: 눈처럼 하얀 바탕에 장소마다 실제 모양의 그림 스티커를 붙인 지도. 좌표는 마을의 미터 그대로(x는 오른쪽, z는 아래쪽이 남쪽 바다)
import { G, esc } from './game.js';
import { PLACES, PLACE_ORDER, COLORS, RINK, RINK_GATE, withRo } from '../shared/rules.js';
import { DOCK, SHORE_Z, CABIN } from './world.js';
import { SLED, nearRail } from './sledScene.js';
import { FOUNTAIN } from './fountain.js';

const SEA_Z = 32.3;
// 지도 테두리: 반짝 호수가 마을 뒤(서쪽) 빈터까지 뻗어 있어서 서쪽을 더 넓게
const MX0 = -66, MX1 = 48, MZ0 = -63, MZ1 = 57, MW = MX1 - MX0, MH = MZ1 - MZ0;
const SAND = SHORE_Z + 1.2;
const f = (n) => +n.toFixed(2);

// 장소마다 실제 자리·크기·모양대로 그린 그림 스티커. 흰 칼선(오려 붙인 스티커) 테두리, 누르면 파란 테두리로 콩 커져요.
const BAKERY_C = (() => { const s = PLACES.shop, l = Math.hypot(s.x, s.z); return { x: s.x + s.x / l * 3.1, z: s.z + s.z / l * 3.1 }; })();
const FOUNT = FOUNTAIN;
const CAB_C = { x: (CABIN.x0 + CABIN.x1) / 2, z: (CABIN.z0 + CABIN.z1) / 2 };
// 이름 글씨 자리: 그림 바로 밑(또는 옆)에 붙여서, 같은 흰 칼선이 그림과 글씨를 한 장의 스티커로 감싸요. [x, 글씨 기준선, 정렬]
const LABEL = { tree: [0, 7.3, 'middle'], shop: [BAKERY_C.x, BAKERY_C.z + 6.5, 'middle'], cabin: [CAB_C.x, CAB_C.z + 7.0, 'middle'], lake: [FOUNT.x, FOUNT.z + 6.6, 'middle'], rink: [RINK.x + 4, RINK.z + 6.2, 'middle'], skate: [RINK.x + 4, RINK.z - 3.6, 'middle'], sled: [-17.5, -23.5, 'middle'], hill: [2.8, -45, 'start'], dock: [2.1, 37.2, 'start'], camp: [PLACES.camp.x, PLACES.camp.z + 5.4, 'middle'] };
const POP = { tree: 1.16, shop: 1.18, cabin: 1.18, lake: 1.2, rink: 1.06, skate: 1.08, sled: 1.05, hill: 1.07, dock: 1.1, camp: 1.2 };

const tierPath = (yt, yb, hw) => `M0 ${yt}C${f(hw * 0.25)} ${f(yt + (yb - yt) * 0.35)} ${f(hw * 0.8)} ${f(yb - 0.9)} ${hw} ${f(yb - 0.2)}Q${f(hw * 0.5)} ${f(yb + 0.5)} 0 ${f(yb + 0.35)}Q${f(-hw * 0.5)} ${f(yb + 0.5)} ${-hw} ${f(yb - 0.2)}C${f(-hw * 0.8)} ${f(yb - 0.9)} ${f(-hw * 0.25)} ${f(yt + (yb - yt) * 0.35)} 0 ${yt}Z`;
const starPath = (R, r) => Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r : R; return `${i ? 'L' : 'M'}${f(Math.cos(a) * q)} ${f(Math.sin(a) * q)}`; }).join('') + 'Z';
const scallops = (x0, x1, y, r, fill) => { let o = ''; const n = Math.max(2, Math.round((x1 - x0) / (r * 1.6))); for (let i = 0; i <= n; i++) o += `<circle cx="${f(x0 + (x1 - x0) * i / n)}" cy="${y}" r="${r}" fill="${fill}"/>`; return o; };

const ART = {
  // 소원나무 광장: 눈 덮인 세 층 트리와 별, 오너먼트
  tree: () => `<g transform="translate(0 .2) scale(1.2)">
    <rect x="-.75" y="2.3" width="1.5" height="1.5" rx=".3" fill="#9b6a43"/>
    <path d="${tierPath(-2.6, 2.7, 4.7)}" fill="#3e9c6c"/>${scallops(-3.9, 3.9, 2.45, .5, '#fff')}
    <path d="${tierPath(-5.3, -0.3, 3.7)}" fill="#47ab78"/>${scallops(-3, 3, -0.5, .45, '#fff')}
    <path d="${tierPath(-7.7, -3.0, 2.6)}" fill="#55ba86"/>${scallops(-2, 2, -3.15, .4, '#fff')}
    ${[[-2.3, 1.1, '#ff6b6b'], [1.5, 0.5, '#ffd34d'], [2.9, 1.7, '#7aa2ff'], [-1.0, -1.7, '#ffd34d'], [1.3, -2.4, '#ff6b6b'], [-0.6, -4.6, '#7aa2ff'], [0.8, -5.6, '#ff8fb1'], [-2.6, -1.2, '#ff8fb1']].map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r=".48" fill="${c}"/><circle cx="${x - 0.14}" cy="${y - 0.15}" r=".14" fill="#fff" opacity=".8"/>`).join('')}
    <path d="${starPath(1.45, 0.62)}" transform="translate(0 -8.1)" fill="#ffd34d" stroke="#f0b429" stroke-width=".22" stroke-linejoin="round"/>
  </g>`,
  // 행운의 쿠키집: 빨강·하양 줄무늬 차양, 눈 쌓인 지붕, 노란 창, 쿠키 간판
  shop: () => `<g transform="translate(${f(BAKERY_C.x)} ${f(BAKERY_C.z)}) scale(1.3)">
    <rect x="-3.5" y="-1.7" width="7" height="4.7" rx=".45" fill="#fff4e2"/>
    <rect x="-3.5" y="2.4" width="7" height=".6" fill="#ead6b8"/>
    <path d="M-4.1 -1.5L-3.2 -4.4H3.2L4.1 -1.5Z" fill="#8a5a3c"/>
    <path d="M-3.35 -4.55H3.35Q3.7 -4 3.2 -3.75Q2.7 -3.35 2.2 -3.8Q1.65 -3.3 1.1 -3.8Q.55 -3.3 0 -3.8Q-.55 -3.3 -1.1 -3.8Q-1.65 -3.3 -2.2 -3.8Q-2.7 -3.35 -3.2 -3.75Q-3.7 -4 -3.35 -4.55Z" fill="#fff"/>
    ${Array.from({ length: 8 }, (_, i) => `<rect x="${f(-3.6 + i * 0.9)}" y="-1.7" width=".9" height="1.3" fill="${i % 2 ? '#fff' : '#e5484d'}"/><circle cx="${f(-3.15 + i * 0.9)}" cy="-.4" r=".45" fill="${i % 2 ? '#fff' : '#e5484d'}"/>`).join('')}
    <rect x="-3" y=".35" width="1.6" height="1.3" rx=".2" fill="#ffd98a" stroke="#b07a50" stroke-width=".22"/>
    <rect x="1.4" y=".35" width="1.6" height="1.3" rx=".2" fill="#ffd98a" stroke="#b07a50" stroke-width=".22"/>
    <path d="M-.75 3V1.15A.75 .75 0 0 1 .75 1.15V3Z" fill="#b06d43"/><circle cx=".4" cy="2.1" r=".12" fill="#ffd34d"/>
    <circle cy="-5.55" r="1.3" fill="#fff" stroke="#e8b04e" stroke-width=".28"/>
    <path d="M-.85 -5.25Q-.6 -6.45 0 -6.3Q.6 -6.45 .85 -5.25Q.3 -5.6 0 -5.15Q-.3 -5.6 -.85 -5.25Z" fill="#e9b265" stroke="#c98a3e" stroke-width=".12"/>
  </g>`,
  // 온기 오두막: 통나무 벽, 눈 덮인 박공지붕, 굴뚝 연기, 따뜻한 창
  cabin: () => `<g transform="translate(${f(CAB_C.x)} ${f(CAB_C.z)}) scale(1.3)">
    <rect x="1.9" y="-4.7" width="1.1" height="2.6" fill="#9aa0b5"/><rect x="1.78" y="-5" width="1.34" height=".5" rx=".25" fill="#fff"/>
    <rect x="-3.8" y="-.9" width="7.6" height="4.3" rx=".3" fill="#b8774a"/>
    ${[0.15, 1.2, 2.25].map((y) => `<line x1="-3.8" x2="3.8" y1="${y}" y2="${y}" stroke="#9a5f38" stroke-width=".18"/>`).join('')}
    <path d="M-4.7 -.6L0 -4.9L4.7 -.6Z" fill="#7a4a3a"/>
    <path d="M-3.1 -2.3L0 -5.2L3.1 -2.3Q2.45 -1.8 1.85 -2.2Q1.25 -1.65 .62 -2.15Q0 -1.65 -.62 -2.15Q-1.25 -1.65 -1.85 -2.2Q-2.45 -1.8 -3.1 -2.3Z" fill="#fff"/>
    ${scallops(-4.3, 4.3, -0.55, .3, '#fff')}
    <rect x=".8" y=".45" width="2" height="1.55" rx=".2" fill="#ffcf6b" stroke="#6b4429" stroke-width=".25"/><path d="M1.8 .45V2M.8 1.22H2.8" stroke="#6b4429" stroke-width=".16"/>
    <rect x="-2.7" y=".9" width="1.45" height="2.5" rx=".3" fill="#6b4429"/><circle cx="-1.97" cy="1.55" r=".42" fill="none" stroke="#3e9c6c" stroke-width=".24"/>
  </g>`,
  // 도란도란 모닥불: 돌 두른 불과 장작, 양옆 통나무 의자
  camp: () => `<g transform="translate(${PLACES.camp.x} ${PLACES.camp.z}) scale(1.15)">
    <ellipse cy="1.2" rx="4.6" ry="1.9" fill="#e9ddd3"/>
    ${[-1, 1].map((s) => `<g transform="translate(${s * 3.25} .75) rotate(${s * 14})"><rect x="-1.35" y="-.6" width="2.7" height="1.25" rx=".6" fill="#9b6a43"/><rect x="-1.2" y="-.75" width="2.4" height=".45" rx=".22" fill="#fff"/><circle cx="${s * -1.05}" cy=".05" r=".5" fill="#e2b88a" stroke="#9b6a43" stroke-width=".16"/></g>`).join('')}
    <path d="M0 -4.1C.4 -2.9 2 -2 1.75 -.1A1.8 1.8 0 0 1 -1.75 -.1C-1.8 -1.3 -.95 -1.7 -.8 -2.6C-.35 -2.3 -.1 -3 0 -4.1Z" fill="#ff8a3d"/>
    <path d="M.05 -2.3C.25 -1.5 1.05 -1 .95 .1A.95 .95 0 0 1 -.95 .1C-.95 -.6 -.4 -.9 -.35 -1.4C-.1 -1.3 0 -1.7 .05 -2.3Z" fill="#ffd34d"/>
    <path d="M-1.6 1.35L1.5 .35M1.6 1.35L-1.5 .35" stroke="#7a4a3a" stroke-width=".65" stroke-linecap="round"/>
    ${[-1.8, -0.95, 0, 0.95, 1.8].map((x, i) => `<ellipse cx="${x}" cy="${f(1.75 - Math.abs(x) * 0.2)}" rx=".58" ry=".42" fill="${i % 2 ? '#aab1c6' : '#939bb4'}"/>`).join('')}
  </g>`,
  // 행운의 분수: 실제 크기의 둥근 물그릇과 세 단 분수, 반짝이는 동전
  lake: () => `<g transform="translate(${f(FOUNT.x)} ${f(FOUNT.z)})">
    <ellipse cy=".75" rx="4.7" ry="3.3" fill="#dfe4f2"/><ellipse rx="4.7" ry="3.3" fill="#f3f5fc"/>
    <ellipse cy=".1" rx="3.9" ry="2.6" fill="url(#mpWater)"/>
    ${[[-2.2, 0.9], [1.9, 1.2], [-0.8, 1.8], [2.6, -0.2], [-2.8, -0.4]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".22" fill="#ffd34d"/>`).join('')}
    <rect x="-.35" y="-2.6" width=".7" height="2.6" fill="#e9ecf7"/>
    <ellipse cy="-2.25" rx="2.05" ry=".72" fill="#f3f5fc" stroke="#d7dcee" stroke-width=".2"/><ellipse cy="-2.3" rx="1.6" ry=".45" fill="#bcd0ff"/>
    <rect x="-.25" y="-4.1" width=".5" height="1.8" fill="#e9ecf7"/>
    <ellipse cy="-3.95" rx="1.1" ry=".4" fill="#f3f5fc" stroke="#d7dcee" stroke-width=".18"/>
    <path d="M0 -4.2Q0 -5.4 0 -5.1M0 -4.9Q-1.1 -5 -1.35 -3.95M0 -4.9Q1.1 -5 1.35 -3.95M-2 -2.15Q-3 -1.9 -3.25 -.25M2 -2.15Q3 -1.9 3.25 -.25" fill="none" stroke="#8fb0ff" stroke-width=".26" stroke-linecap="round"/>
  </g>`,
  // 반짝 호수: 실제 크기 타원 얼음판(가운데 울타리로 나뉨). 남쪽 낚시터에는 얼음 밑 물고기와 낚시 오두막
  rink: () => `<ellipse cx="${RINK.x}" cy="${RINK.z}" rx="${RINK.rx}" ry="${RINK.rz}" fill="url(#mpIce)"/>
    <ellipse cx="${RINK.x - 3}" cy="${RINK.z - 3}" rx="${RINK.rx * 0.55}" ry="${RINK.rz * 0.32}" fill="#fff" opacity=".35"/>
    <line x1="${RINK_GATE}" x2="${f(RINK.x - RINK.rx * 0.97)}" y1="${RINK.z}" y2="${RINK.z}" stroke="#b98a5e" stroke-width=".45" stroke-dasharray="1.1 .5" stroke-linecap="round"/>
    ${[[RINK.x - 9, RINK.z + 3, 1], [RINK.x + 12, RINK.z + 4.2, -1], [RINK.x - 1, RINK.z + 7.2, 1]].map(([x, y, d]) => `<path transform="translate(${x} ${y}) scale(${d} 1)" d="M-1.2 0Q0 -.9 1 0Q0 .9 -1.2 0ZM1 0L1.8 -.6V.6Z" fill="#8fb4e8" opacity=".6"/>`).join('')}
    <g transform="translate(${RINK.x + 1} ${RINK.z + RINK.rz + 1.6})"><rect x="-1.4" y="-.9" width="2.8" height="1.8" rx=".3" fill="#c8373d"/><path d="M-1.7 -.8L0 -1.9L1.7 -.8Z" fill="#fff"/></g>`,
  // 쌩쌩 얼음 썰매장: 호수 북쪽 길, 빨강·파랑 깃발과 썰매 자국
  skate: () => `<g>${[0, 1, 2, 3, 4, 5, 6].map((i) => { const x = RINK_GATE - 4 - i * 5, z = RINK.z - 4.6 + (i % 2 ? 1.6 : -1.6); return `<g transform="translate(${x} ${z})"><line y1="0" y2="-2.2" stroke="#6b4429" stroke-width=".18"/><path d="M0 -2.2L1.4 -1.75L0 -1.3Z" fill="${i % 2 ? '#435cf5' : '#e5484d'}"/></g>`; }).join('')}
    <path d="M${RINK_GATE - 1} ${RINK.z - 3}C${RINK.x + 6} ${RINK.z - 8} ${RINK.x - 4} ${RINK.z - 1.5} ${RINK.x - 16} ${RINK.z - 5}" fill="none" stroke="#fff" stroke-width=".4" stroke-linecap="round"/>
    <g transform="translate(${RINK_GATE - 2.2} ${RINK.z - 6.4})"><rect x="-1.5" y="-.45" width="3" height=".9" rx=".45" fill="#e5484d"/><path d="M-1.7 .75H1.5Q2.2 .75 2.1 .1" fill="none" stroke="#6b4429" stroke-width=".25" stroke-linecap="round"/></g></g>`,
  // 눈꽃 썰매길: 실제 얼음 레일(빨간 난간), 리프트 줄과 컨테이너, 아래·위 정류장
  sled: () => {
    const pts = SLED.curve.getSpacedPoints(140).map((q) => f(q.x) + ',' + f(q.z)).join(' ');
    const B = SLED.bottom, T = { x: PLACES.hill.x - 6.9 * Math.sin(1.15), z: PLACES.hill.z + 6.9 * Math.cos(1.15) }, lift = (u) => ({ x: B.x + (T.x - B.x) * u + SLED.perp.x * 0.65, z: B.z + (T.z - B.z) * u + SLED.perp.z * 0.65 });
    const st = SLED.start, en = SLED.end;
    return `<line x1="${f(B.x)}" y1="${f(B.z)}" x2="${f(T.x)}" y2="${f(T.z)}" stroke="#9aa3c2" stroke-width=".28" stroke-dasharray=".9 .5"/>
    ${[0.34, 0.68].map((u) => { const q = lift(u); return `<rect x="${f(q.x - 0.65)}" y="${f(q.z - 0.55)}" width="1.3" height="1.1" rx=".25" fill="#e5484d"/>`; }).join('')}
    <polyline points="${pts}" fill="none" stroke="#e5484d" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>
    <polyline points="${pts}" fill="none" stroke="#eef6ff" stroke-width=".62" stroke-linecap="round" stroke-linejoin="round"/>
    <g transform="translate(${f(st.x - 0.4)} ${f(st.z)})"><line y2="-2.4" stroke="#6b4429" stroke-width=".2"/><path d="M0 -2.4L-1.6 -1.9L0 -1.4Z" fill="#435cf5"/></g>
    <g transform="translate(${f(en.x)} ${f(en.z)})"><path d="M-1.3 .4V-1.2A1.3 1.3 0 0 1 1.3 -1.2V.4" fill="none" stroke="#e5484d" stroke-width=".4" stroke-linecap="round"/><circle cy="-2.5" r=".35" fill="#ffd34d"/></g>
    <g transform="translate(${f(T.x)} ${f(T.z)})"><rect x="-1.4" y="-1" width="2.8" height="2" rx=".3" fill="#fff3dc"/><path d="M-1.7 -.9L0 -2L1.7 -.9Z" fill="#e5484d"/></g>
    <g transform="translate(${f(B.x)} ${f(B.z - 0.4)})"><rect x="-1.9" y="-1.1" width="3.8" height="2.4" rx=".3" fill="#e5484d"/><rect x="-1.3" y="-.55" width="2.6" height="1" rx=".2" fill="#cfeaff"/><path d="M-2.2 -1L0 -2.5L2.2 -1Z" fill="#fff3dc"/></g>`;
  },
  // 별빛 언덕: 남쪽 계단과 꼭대기 단상, 하늘로 오르는 풍등
  hill: () => {
    const z0 = PLACES.hill.z + 1.9, z1 = PLACES.hill.z + 26, n = 18;
    return `<rect x="-1.1" y="${z0}" width="2.2" height="${z1 - z0}" rx=".4" fill="#eef0f8"/>
    ${Array.from({ length: n }, (_, i) => `<line x1="-1.1" x2="1.1" y1="${f(z0 + (z1 - z0) * (i + 0.5) / n)}" y2="${f(z0 + (z1 - z0) * (i + 0.5) / n)}" stroke="#d5dbef" stroke-width=".2"/>`).join('')}
    <circle cx="0" cy="${PLACES.hill.z}" r="2.05" fill="#eef0f8" stroke="#d5dbef" stroke-width=".3"/>
    <circle cx="0" cy="${PLACES.hill.z}" r=".8" fill="#ffd34d"/>
    ${[[0.4, -4.2, 0], [2.6, -3.2, 1], [4.1, -5.3, 2]].map(([x, y, i]) => `<g class="mp-lantern l${i}" transform="translate(${x} ${PLACES.hill.z + y})"><circle r="1.1" fill="#ffd59a" opacity=".45"/><rect x="-.5" y="-.65" width="1" height="1.3" rx=".35" fill="#ffad55"/><rect x="-.3" y=".55" width=".6" height=".22" rx=".1" fill="#c9733a"/></g>`).join('')}`;
  },
  // 마음의 부두: 실제 길이의 나무 부두, 기둥, 끝의 등불
  dock: () => {
    const { x, w, z0, z1 } = DOCK, L = z1 - z0;
    return `<rect x="${f(x - w)}" y="${z0}" width="${f(w * 2)}" height="${f(L)}" rx=".35" fill="#d9a77a"/>
    ${Array.from({ length: Math.floor(L / 0.9) }, (_, i) => `<line x1="${f(x - w)}" x2="${f(x + w)}" y1="${f(z0 + 0.9 * (i + 1))}" y2="${f(z0 + 0.9 * (i + 1))}" stroke="#c08a5e" stroke-width=".14"/>`).join('')}
    ${Array.from({ length: 5 }, (_, i) => [-1, 1].map((sd) => `<circle cx="${f(x + sd * (w + 0.25))}" cy="${f(z0 + 1.5 + i * (L - 2.2) / 4)}" r=".36" fill="#8a5a3c"/>`).join('')).join('')}
    <circle cx="${x}" cy="${f(z1 - 0.7)}" r="1.1" fill="#ffe2a6" opacity=".6"/><circle cx="${x}" cy="${f(z1 - 0.7)}" r=".42" fill="#ffc94d"/>`;
  },
};

// 칼선 테두리 없이 그림 위에 얹는 것(굴뚝 연기)
const FX = {
  cabin: () => `<g transform="translate(${f(CAB_C.x)} ${f(CAB_C.z)}) scale(1.3)" opacity=".9"><circle class="mp-smoke" cx="2.7" cy="-6.4" r=".65" fill="#dfe4f2"/><circle class="mp-smoke s2" cx="3.5" cy="-7.7" r=".85" fill="#e8ecf8"/><circle class="mp-smoke" cx="4.6" cy="-8.7" r=".6" fill="#eef1fa"/></g>`,
};

// 길 8갈래 + 소원나무 광장: 테두리를 먼저 한꺼번에, 그 위에 하얀 길을 한꺼번에 그려 하나로 이어진 모양.
// 광장으로 들어가는 길 끝은 나팔처럼 둥글게 벌어져 원과 매끈하게 만나요.
function roadNet(roads) {
  const R = 8.6, layer = (hw, rr, inset, col) => {
    const flare = roads.map(([, , bx, bz]) => {
      const L = Math.hypot(bx, bz), ux = bx / L, uz = bz / L, vx = -uz, vz = ux;
      const P = (a, b) => `${f(ux * a + vx * b)} ${f(uz * a + vz * b)}`;
      return `<path d="M${P(rr + 2.8, hw)}Q${P(rr + 0.3, hw)} ${P(rr - 0.9, hw + inset)}L${P(rr - 0.9, -hw - inset)}Q${P(rr + 0.3, -hw)} ${P(rr + 2.8, -hw)}Z" fill="${col}"/>`;
    }).join('');
    return `${roads.map(([ax, az, bx, bz]) => `<line x1="${ax}" y1="${az}" x2="${bx}" y2="${bz}" stroke="${col}" stroke-width="${hw * 2}" stroke-linecap="round"/>`).join('')}<circle r="${rr}" fill="${col}"/>${flare}`;
  };
  return `<g>${layer(2.6, R + 0.8, 1.4, '#e3e8f7')}${layer(1.8, R, 1.6, '#ffffff')}</g>`;
}

function pine(x, z, s) {
  const h = 2.2 * s, w = 1.3 * s;
  return `<g transform="translate(${f(x)} ${f(z)})"><path d="M0 ${f(-h)} Q${f(w * 0.2)} ${f(-h * 0.8)} ${f(w)} ${f(-0.1)} Q0 ${f(h * 0.12)} ${f(-w)} ${f(-0.1)} Q${f(-w * 0.2)} ${f(-h * 0.8)} 0 ${f(-h)}Z" fill="#b9e2cb"/>`
    + `<path d="M0 ${f(-h)} Q${f(w * 0.12)} ${f(-h * 0.86)} ${f(w * 0.42)} ${f(-h * 0.62)} Q0 ${f(-h * 0.55)} ${f(-w * 0.42)} ${f(-h * 0.62)} Q${f(-w * 0.12)} ${f(-h * 0.86)} 0 ${f(-h)}Z" fill="#fff"/></g>`;
}
// 스티커에 겹치지 않는 자리의 전나무만
const ARTBOX = () => [[0, -1, 10], [PLACES.camp.x, PLACES.camp.z, 7], [BAKERY_C.x, BAKERY_C.z - 1, 8.5], [CAB_C.x, CAB_C.z - 1, 9], [FOUNT.x, FOUNT.z + 1, 8], [12, PLACES.hill.z, 9], [8, 37, 7], [SLED.bottom.x, SLED.bottom.z, 4], [0, PLACES.hill.z - 2, 6]];

const cutFilter = (id, ring) => `<filter id="${id}" x="-30%" y="-30%" width="160%" height="160%" color-interpolation-filters="sRGB">
  <feMorphology in="SourceAlpha" operator="dilate" radius=".8" result="d"/>
  ${ring ? `<feMorphology in="SourceAlpha" operator="dilate" radius="1.45" result="d2"/><feFlood flood-color="${ring}"/><feComposite in2="d2" operator="in" result="ring"/>` : ''}
  <feGaussianBlur in="${ring ? 'd2' : 'd'}" stdDeviation=".8" result="b"/><feOffset in="b" dy=".7" result="bo"/>
  <feFlood flood-color="#151a35" flood-opacity=".16"/><feComposite in2="bo" operator="in" result="sh"/>
  <feFlood flood-color="#fff"/><feComposite in2="d" operator="in" result="w"/>
  <feMerge><feMergeNode in="sh"/>${ring ? '<feMergeNode in="ring"/>' : ''}<feMergeNode in="w"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;

function drawMap() {
  const W = G.W, roads = W.roads || [];
  const boxes = ARTBOX();
  const pines = (W.pineSpots || []).filter((p) => p.x > MX0 + 2 && p.x < MX1 - 2 && p.z > -61 && p.z < SHORE_Z - 1)
    .filter((p) => !boxes.some(([x, z, r]) => Math.hypot(p.x - x, p.z - z) < r) && !(Math.abs((p.x - RINK.x) / (RINK.rx + 1.5)) ** 2 + Math.abs((p.z - RINK.z) / (RINK.rz + 1.5)) ** 2 < 1) && !nearRail(p.x, p.z, 1.6))
    .sort((a, b) => a.z - b.z);
  const here = Object.keys(PLACES).find((k) => G.player && Math.hypot(G.player.pos.x - PLACES[k].x, G.player.pos.z - PLACES[k].z) <= PLACES[k].r);
  const sticker = (k) => {
    const p = PLACES[k], nm = esc(p.name), [lx, lz, an] = LABEL[k], tw = p.name.length * 2.75;
    const hx = an === 'start' ? lx + tw / 2 : lx, hz = k === 'hill' || k === 'dock' ? lz - 5.6 : lz + 3.4;
    return `<g class="mp-st${here === k ? ' here' : ''}" data-k="${k}" role="button" tabindex="0" aria-label="${esc(withRo(p.name))} 이동하기. ${esc(p.line)}" style="--pop:${POP[k]}">
      <g class="mp-st-in">
        <g class="mp-art">${ART[k]()}<text class="mp-name" x="${f(lx)}" y="${f(lz)}" text-anchor="${an}">${nm}</text></g>${FX[k] ? FX[k]() : ''}
        ${here === k ? `<g transform="translate(${f(hx)} ${f(hz)})"><rect x="-5.2" y="-1.75" width="10.4" height="3.5" rx="1.75" fill="#435cf5"/><text class="mp-here" y=".75" text-anchor="middle">지금 여기</text></g>` : ''}
      </g></g>`;
  };

  return `<svg class="mp" viewBox="${MX0} ${MZ0} ${MW} ${MH}" role="img" aria-label="소복소복 마을 지도. 장소 스티커를 누르면 그곳으로 바로 이동해요">
  <defs>
    <linearGradient id="mpSea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9d6ff"/><stop offset="1" stop-color="#a7b6ff"/></linearGradient>
    <radialGradient id="mpHill" cx="50%" cy="50%"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#e8ecfb"/></radialGradient>
    <radialGradient id="mpWater" cx="45%" cy="40%"><stop offset="0" stop-color="#dbe6ff"/><stop offset="1" stop-color="#a9bfff"/></radialGradient>
    <radialGradient id="mpIce" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#f4faff"/><stop offset=".7" stop-color="#d8ecff"/><stop offset="1" stop-color="#c3dcfb"/></radialGradient>
    <filter id="mpShadow" x="-40%" y="-40%" width="180%" height="180%"><feDropShadow dx="0" dy=".6" stdDeviation=".8" flood-color="#151a35" flood-opacity=".16"/></filter>
    ${cutFilter('mpCut')}${cutFilter('mpCutHover', '#a7b6ff')}${cutFilter('mpCutOn', '#435cf5')}
    <clipPath id="mpClip"><rect x="${MX0}" y="${MZ0}" width="${MW}" height="${MH}" rx="6"/></clipPath>
  </defs>
  <g clip-path="url(#mpClip)">
    <rect x="${MX0}" y="${MZ0}" width="${MW}" height="${MH}" fill="#f5f7ff"/>
    <circle cx="${PLACES.hill.x}" cy="${PLACES.hill.z}" r="26" fill="url(#mpHill)"/>
    ${[19, 12].map((r) => `<circle cx="${PLACES.hill.x}" cy="${PLACES.hill.z}" r="${r}" fill="none" stroke="#dfe4f7" stroke-width=".35"/>`).join('')}
    <path d="M${MX0} ${SAND} Q-22 ${SAND - 1} 0 ${SAND + 0.2} T${MX1} ${SAND - 0.2} V${MZ1} H${MX0}Z" fill="#f3eee4"/>
    <path d="M${MX0} ${SEA_Z} q3 -1 6 0${' t6 0'.repeat(Math.ceil(MW / 6) - 1)} V${MZ1} H${MX0}Z" fill="url(#mpSea)"/>
    ${[38, 45, 52].map((z, i) => `<path d="M${-40 + i * 9} ${z} q2 -.7 4 0 t4 0" fill="none" stroke="#fff" stroke-width=".3" opacity=".6"/><path d="M${18 + i * 6} ${z + 3} q2 -.7 4 0 t4 0" fill="none" stroke="#fff" stroke-width=".3" opacity=".6"/>`).join('')}
    ${roadNet(roads)}
    ${pines.map((q) => pine(q.x, q.z, q.s * 0.85)).join('')}
    <g id="mp-bottles"></g>
  </g>
  <g id="mp-stickers">${PLACE_ORDER.map(sticker).join('')}</g>
  <g id="mp-live" pointer-events="none"><g id="mp-holes"></g><g id="mp-peers"></g>
  <g id="mp-me"><circle class="mp-pulse" r="2.4" fill="none" stroke-width=".5"/><path d="M0 2.2 L1.6 -1.4 L0 -.5 L-1.6 -1.4Z" stroke="#fff" stroke-width=".55" stroke-linejoin="round"/></g></g>
</svg>`;
}

// 떠다니는 유리병(실제 바다 위 자리 그대로), 얼음 낚시 구멍, 나와 다른 눈사람을 계속 움직여 줘요
function bottleSVG(b, m) {
  const c = b && b.color >= 0 ? COLORS[b.color]?.hex : '#d8c7a0', mine = b && G.W.myBottleId === b.id;
  const yaw = -(m.rotation.y * 180 / Math.PI) % 360, bob = 1 + (m.position.y + 0.36) * 1.4;
  return `<g transform="translate(${f(m.position.x)} ${f(m.position.z)}) scale(1.3)">
    <ellipse rx="${f(1.9 * bob)}" ry="${f(0.8 * bob)}" fill="none" stroke="#fff" stroke-width=".22" opacity=".75"/>
    ${mine ? '<circle r="2.4" fill="none" stroke="#435cf5" stroke-width=".35"/>' : ''}
    <g transform="rotate(${f(yaw)})"><rect x="-1.15" y="-.47" width="1.65" height=".94" rx=".44" fill="${c}" opacity=".88" stroke="#fff" stroke-width=".16"/>
    <rect x=".45" y="-.22" width=".62" height=".44" rx=".12" fill="${c}" opacity=".88"/><rect x="1.0" y="-.25" width=".36" height=".5" rx=".12" fill="#c98f5a"/>
    <rect x="-.8" y="-.2" width=".9" height=".4" rx=".12" fill="#fff6dc"/><line x1="-.95" x2=".2" y1="-.3" y2="-.3" stroke="#fff" stroke-width=".12" opacity=".8"/></g></g>`;
}
function updateLive(svg) {
  const P = G.player; if (!P) return;
  const me = svg.querySelector('#mp-me');
  me.setAttribute('transform', `translate(${f(P.pos.x)} ${f(P.pos.z)})`);
  me.querySelector('path').setAttribute('transform', `rotate(${f(-P.heading * 180 / Math.PI)})`);
  const c = COLORS[G.me.color]?.hex || '#e5484d';
  me.querySelector('path').setAttribute('fill', c); me.querySelector('.mp-pulse').setAttribute('stroke', c);
  svg.querySelector('#mp-peers').innerHTML = [...G.peers.values()].map((p) => `<circle cx="${f(p.sm.pos.x)}" cy="${f(p.sm.pos.z)}" r="1" fill="${COLORS[p.color]?.hex || '#999'}" stroke="#fff" stroke-width=".4"/>`).join('');
  const byId = new Map((G.world?.bottles || []).map((b) => [b.id, b]));
  svg.querySelector('#mp-bottles').innerHTML = (G.W.bottleList?.() || []).filter((m) => !m.userData.held).map((m) => bottleSVG(byId.get(m.userData.id), m)).join('');
  svg.querySelector('#mp-holes').innerHTML = [...(G.W.holes || [])].map((h) => `<circle cx="${f(h.x)}" cy="${f(h.z)}" r=".75" fill="#4d6fd1" stroke="#fff" stroke-width=".3"/>`).join('');
}

export function mapHTML() {
  return `<span class="card-bow" aria-hidden="true"></span><span class="card-holly" aria-hidden="true"></span><div class="map-head"><h2>마음이 가는 곳을 찾아요</h2><p class="hint" id="map-hint">장소 스티커를 누르면 그곳으로 바로 이동해요</p></div><div class="map">${drawMap()}</div>`;
}

export function bindMap(sheet, go) {
  const svg = sheet.querySelector('svg.mp');
  updateLive(svg);
  const timer = setInterval(() => { if (!svg.isConnected) { clearInterval(timer); return; } updateLive(svg); }, 120);
  let picked = false;
  const pick = (el) => {
    if (picked) return; picked = true; clearInterval(timer);
    // 누른 스티커는 맨 앞으로 와서 콩 커지고, 나머지는 살짝 흐려져요
    el.parentNode.appendChild(el); svg.classList.add('picking'); el.classList.add('active');
    setTimeout(() => go(el.dataset.k), 560);
  };
  const hint = sheet.querySelector('#map-hint'), hint0 = hint.textContent;
  const say = (k) => { if (picked && !k) return; hint.classList.toggle('line', !!k); hint.innerHTML = k ? `<b>${esc(PLACES[k].name)}</b> ${esc(PLACES[k].line)}` : esc(hint0); };
  svg.querySelectorAll('.mp-st').forEach((g) => {
    g.addEventListener('pointerenter', () => !picked && say(g.dataset.k)); g.addEventListener('pointerleave', () => !picked && say(null));
    g.addEventListener('focus', () => !picked && say(g.dataset.k)); g.addEventListener('blur', () => !picked && say(null));
    g.addEventListener('click', () => { say(g.dataset.k); pick(g); });
    g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(g); } });
  });
}
