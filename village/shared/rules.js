// 브라우저와 서버가 함께 쓰는 마을 규칙. 숫자는 모두 기획안의 값입니다.

export const VILLAGE = { ko: '소복소복 마을', en: 'Snowish Village' };
export const ROOM_CAP = 50;
export const MAX_ROOMS = 40;
export const COOLDOWN = 5000; // 동전, 태우기: 5초에 1번
export const POLL = 12000; // 다른 방 결과를 받아오는 간격

// 눈사람 색 12가지와 모자 3가지
export const COLORS = [
  { name: '빨강', hex: '#e5484d' }, { name: '주황', hex: '#f2711c' }, { name: '노랑', hex: '#e9b400' },
  { name: '연두', hex: '#86c13d' }, { name: '초록', hex: '#2f9e5c' }, { name: '청록', hex: '#14a394' },
  { name: '하늘', hex: '#46aef2' }, { name: '파랑', hex: '#2f6fe0' }, { name: '남색', hex: '#3b3f9f' },
  { name: '보라', hex: '#8e4ec6' }, { name: '분홍', hex: '#e8609f' }, { name: '갈색', hex: '#8d5a3b' },
];
export const HATS = ['방울 털모자', '귀마개', '산타 모자'];

// 트리 오너먼트: 모양 5가지와 불빛 색 6가지(색은 눈사람 색 12가지 중에서 고름)
export const ORN_SHAPES = ['별', '방울', '종', '하트', '눈꽃'];
export const LIGHTS = [
  { name: '금빛', hex: '#ffc35a' }, { name: '흰빛', hex: '#fff1d0' }, { name: '빨간빛', hex: '#ff5a4a' },
  { name: '분홍빛', hex: '#ff7ccc' }, { name: '파란빛', hex: '#5cc2ff' }, { name: '초록빛', hex: '#6ff08a' },
];

// 장소 8곳. x, z는 미터(소원나무가 0,0, 북쪽이 -z). r은 버튼이 켜지는 둥근 테두리 반지름.
// name(장소명)과 line(대표 문구)은 확정된 브랜드 카피예요. 모든 화면이 여기 값만 쓰니, 바꿀 땐 이곳 한 군데만 고쳐요.
// 키(tree, lake…)는 저장 데이터와 서버가 쓰는 식별자라 그대로 둬요.
export const PLACES = {
  tree:   { name: '소원나무 광장', line: '우리의 소원이 소복소복 쌓이는 곳.',   icon: '⭐', x: 0,   z: 0,   r: 7,   act: '소원 달기',     server: true },
  lake:   { name: '행운의 분수',   line: '동전 한 닢에 작은 소망을 담아요.',     icon: '⛲', x: -14, z: 12,  r: 3,   act: '동전 던지기',   server: true },
  dock:   { name: '마음의 부두',   line: '전하지 못한 마음을 바다에 띄워요.',    icon: '🍾', x: 0,   z: 42,  r: 3,   act: '유리병 띄우기', server: true },
  shop:   { name: '행운의 쿠키집', line: '쿠키 한 조각에 담긴 오늘의 행운.',     icon: '🥠', x: 22.5, z: -19.5, r: 2.5, act: '쿠키 열기',     server: false },
  cabin:  { name: '온기 오두막',   line: '걱정은 사르르, 마음에는 온기만.',      icon: '🔥', x: 34.1, z: 17.5, r: 2.2, act: '걱정 태우기',     server: false },
  hill:   { name: '별빛 언덕',     line: '당신의 소원이 별빛에 닿기를.',         icon: '🏮', x: 0,   z: -46, r: 3,   act: '풍등 날리기',   server: true },
  sled:   { name: '눈꽃 썰매길',   line: '오늘은 걱정보다 신나게 달려요.',       icon: '🛷', x: -19.5, z: -22.5, r: 2.2, act: '썰매 타러 가기', server: false },
  rink:   { name: '반짝 호수',     line: '잠시 걱정은 잊고, 마음껏 놀아요.',     icon: '🎣', x: -17.6, z: -2.4, r: 2.2, act: '얼음 낚시',     server: false },
  skate:  { name: '쌩쌩 얼음 썰매장', line: '얼음 위를 달리면 마음도 가벼워져요.', icon: '⛸️', x: -17.6, z: -9.6, r: 2.2, act: '얼음 썰매 타기', server: false },
  camp:   { name: '도란도란 모닥불', line: '나란히 앉아 마시멜로우를 구워요.',  icon: '🏕️', x: 29.5, z: -2.8, r: 3.5, act: '마시멜로우 굽기', server: false },
};
// 장소명 뒤 조사 '(으)로': 받침이 없거나 ㄹ 받침이면 '로'
export const withRo = (w) => { const c = w.charCodeAt(w.length - 1) - 0xac00; const j = c >= 0 && c < 11172 ? c % 28 : 0; return w + (j === 0 || j === 8 ? '로' : '으로'); };
// 반짝 호수(얼음호수): 트리 광장 서쪽에서 마을 뒤 빈터까지 길게 뻗은 타원 얼음판.
// 가운데 울타리(z = RINK.z)로 둘로 나눠요: 남쪽(z가 큰 쪽)은 얼음 낚시터, 북쪽은 얼음 썰매장. 광장 쪽 끝(동쪽)으로 들어와 양쪽으로 갈라져요
export const RINK = { x: -38, z: -6, rx: 24, rz: 10.5 };
export const RINK_GATE = -19.8; // 가운데 울타리가 시작되는 x(여기보다 동쪽은 양쪽 모두로 드나드는 입구)
export const inFishLane = (z) => z > RINK.z;
// 얼음 낚시로 낚을 수 있는 것들: 흔할수록 잡기 쉬워요(zone = 맞춰야 하는 칸의 너비)
export const FISH = [
  { name: '빙어', emoji: '🐟', min: 8, max: 15, w: 46, zone: 0.26, color: 0xc9dcec },
  { name: '송어', emoji: '🐟', min: 25, max: 45, w: 22, zone: 0.19, color: 0x9fb87a },
  { name: '산천어', emoji: '🐟', min: 28, max: 40, w: 14, zone: 0.16, color: 0x8fa6c8 },
  { name: '낡은 장화', emoji: '👢', min: 0, max: 0, w: 8, zone: 0.3, color: 0x5b4a3c },
  { name: '황금 잉어', emoji: '✨', min: 40, max: 60, w: 6, zone: 0.11, color: 0xf2c14e },
  { name: '별빛 물고기', emoji: '🌟', min: 20, max: 30, w: 4, zone: 0.09, color: 0xbfe6ff },
];
export const PLACE_ORDER = ['tree', 'lake', 'dock', 'shop', 'cabin', 'hill', 'sled', 'rink', 'skate', 'camp'];

// 소원 분수: 그릇 세 개. 힘 막대의 표시가 zone 안에 있을 때 던져야 그 그릇에 들어가요(나머지는 튕겨 나옴).
export const HOLES = [
  { name: '아래', zone: [0.14, 0.34], msg: '마음이 향할 때 또 찾아와요.' },
  { name: '가운데', zone: [0.5, 0.62], msg: '당신의 바람이 좋은 곳에 닿기를.' },
  { name: '꼭대기', zone: [0.79, 0.86], msg: '가장 높은 곳에 소원이 소복이 쌓였어요.' },
];
// 힘(0~1) → 들어간 그릇(0~2) 또는 빗나감(-1)과 맞는 곳(0 아래 테두리, 1 가운데 테두리, 2 꼭대기 테두리, 3 꼭대기 장식)
export function coinResult(p) {
  for (let i = 0; i < HOLES.length; i++) { const [a, b] = HOLES[i].zone; if (p >= a && p <= b) return { hole: i, hit: i }; }
  const hit = p < HOLES[0].zone[0] ? 0 : p < HOLES[1].zone[0] ? 1 : p < HOLES[2].zone[0] ? 2 : 3;
  return { hole: -1, hit };
}

// 글자 수 제한(글자, 줄)
export const LIMITS = { wish: [40, 3], bottle: [60, 3], lantern: [30, 2], burn: [80, 5], fortune: [40, 1], chat: [60, 1] };
export const SKY_LANTERNS = 300;
export const ICE_COINS = 50;
export const TREE_SLOTS = 100; // 한 층(또는 작은 트리 하나)의 자리
export const TREE_MAX_TIERS = 10;
export const COIN_DAILY_COUNT = 10;
export const BOTTLE_MAX_RECV = 5; // 병 하나를 주워 읽을 수 있는 사람 수(그 뒤엔 바다에서 사라짐)
export const BOTTLE_PICKS = 3; // 하루에 주울 수 있는 병

// 한국 시간 기준 날짜 'YYYY-MM-DD'
export const kstDay = (t = Date.now()) => new Date(t + 9 * 3600e3).toISOString().slice(0, 10);

// 짧은 문자열 해시(FNV-1a)
export function hash(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}
export const looksOf = (id) => { const h = hash('sobok:' + id); return { color: h % 12, hat: (h >>> 8) % 3 }; };

// ── 옷장: 칸마다 고르는 것(0번은 '없음', 손은 '나뭇가지')과 칸마다 따로 고르는 색
// 옷 색(WEAR)은 눈사람 색 12가지(같은 번호) + 하양·회색·검정. look = { hat: [물건, 색], face: [...], neck: [...], top: [...], hand: [...] }
export const WEAR = [...COLORS, { name: '하양', hex: '#f4f1ea' }, { name: '회색', hex: '#8f95a8' }, { name: '검정', hex: '#2e3040' }];
export const OUTFIT = {
  hat: { name: '모자', items: ['없음', '방울 털모자', '귀마개', '산타 모자', '베레모', '리본 머리띠', '실크 모자', '왕관'] },
  face: { name: '얼굴', items: ['없음', '동그란 안경', '선글라스', '하트 안경'] },
  neck: { name: '목', items: ['없음', '목도리', '나비넥타이', '방울 목걸이'] },
  top: { name: '옷', items: ['없음', '스웨터', '패딩', '조끼', '망토', '치마'] },
  hand: { name: '손', items: ['나뭇가지', '벙어리장갑'] },
};
export const SLOTS = Object.keys(OUTFIT);
// 처음 모습: 예전처럼 내 색 모자·목도리·장갑(옷은 없음)
export const defaultLook = (color = 0, hat = 0) => ({ hat: [hat + 1, color], face: [0, 14], neck: [1, color], top: [0, color], hand: [1, color] });
// 받은 값이 어긋나면 처음 모습으로(서버와 브라우저가 같은 검사)
export function cleanLook(l, color = 0, hat = 0) {
  const d = defaultLook(color, hat), out = {};
  if (typeof l === 'string') { try { l = JSON.parse(l); } catch { l = null; } }
  for (const k of SLOTS) {
    const v = l && Array.isArray(l[k]) ? l[k] : null;
    out[k] = v && Number.isInteger(v[0]) && v[0] >= 0 && v[0] < OUTFIT[k].items.length && Number.isInteger(v[1]) && v[1] >= 0 && v[1] < WEAR.length ? [v[0], v[1]] : d[k];
  }
  return out;
}
// 성별: 0 남자, 1 여자, -1 아직 고르지 않음
export const GENDERS = ['남자', '여자'];
export const cleanGender = (g) => (g === 0 || g === 1 ? g : -1);

// 글자 수: 이모지 하나를 한 글자로 셉니다.
const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('ko', { granularity: 'grapheme' }) : null;
export const chars = (s) => (seg ? [...seg.segment(s)].map((x) => x.segment) : Array.from(s));
export const countChars = (s) => chars(s).length;

// 글을 제한 안으로 자릅니다(글자 수와 줄 수).
export function clip(s, [max, lines]) {
  let t = String(s ?? '').replace(/\r/g, '').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, '');
  t = t.split('\n').slice(0, lines).join('\n');
  const c = chars(t);
  return (c.length > max ? c.slice(0, max).join('') : t);
}

// 금지어가 아니어도 #으로 바꾸는 것: 인터넷 주소와 8자리 넘게 이어진 숫자
const URL_RE = /(https?:\/\/\S+|www\.\S+|[a-z0-9-]+\.(com|net|org|kr|io|me|co|xyz|app|dev|link|ly|gg|tv|shop|site|kakao)(\/\S*)?)/gi;
const DIGITS_RE = /\d(?:[\s.-]?\d){8,}/g;
const sharp = (m) => '#'.repeat(countChars(m));
export const maskPatterns = (s) => s.replace(URL_RE, sharp).replace(DIGITS_RE, sharp);

// 금지어를 글자 수만큼 #으로 바꿉니다. 글자 사이에 띄어쓰기나 기호를 넣어도 찾아냅니다.
const esc = (c) => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export function makeMasker(words) {
  const res = words.filter(Boolean).map((w) => new RegExp(chars(w.toLowerCase()).map(esc).join('[\\s._\\-*~]*'), 'giu'));
  return (s) => {
    let t = maskPatterns(String(s));
    for (const re of res) t = t.replace(re, sharp);
    return t;
  };
}

// 채팅에서 나눌 수 없는 것: 전화번호, 이메일, SNS·메신저 아이디, 사는 곳(주소)
// 찾으면 보내지 않고 이유만 알려줘요. 띄어쓰기·기호·전각 숫자·한글 숫자로 바꿔 써도 찾아요.
const KO_NUM = '공영일이삼사오육륙칠팔구';
const CONTACT_WORDS = ['인스타', '인별', 'insta', 'instagram', '카톡', '카카오톡', '카카오아이디', 'kakaotalk', '오픈채팅', '오픈톡', '오카방', '텔레그램', 'telegram', '라인아이디', '디엠', '디스코드', '디코', 'discord', '스냅챗', 'snapchat', '페북', '페이스북', 'facebook', '트위터', 'twitter', '틱톡', 'tiktok', '스레드아이디', '위챗', 'wechat', '왓츠앱', 'whatsapp', '연락처', '전화번호', '폰번', '핸드폰번호', '휴대폰번호', '휴대전화', '번호교환', '번호좀', '번호알려', '번호줘', '번호주', '번호뭐', '전번', '이메일', '메일주소', '지메일', 'gmail', 'naver.com', 'daum.net', '아이디알려', '아이디뭐', '아이디줘', '아이디교환', '집주소', '주소알려', '주소줘', '주소가어디', '사는곳', '어디살', '어디사세', '어디사니', '어디사는', '어디쯤살', '사는동네', '동네가어디', '몇동몇호', '무슨아파트', '어느아파트', '만나서얘기', '따로연락', '개인연락'];
export function contactKind(text) {
  const t = String(text).normalize('NFKC').toLowerCase();
  const flat = t.replace(/[\s._\-*~·,/\\|()[\]{}'"`!?:;]+/g, ''); // 띄어 쓰거나 기호를 끼워도
  if (/\b010\b|공일공|영일영|\d{2,4}[\s.\-)]+\d{3,4}[\s.\-]+\d{4}/.test(t)) return 'phone';
  if (new RegExp(`[0-9${KO_NUM}](?:[\\s.\\-]*[0-9${KO_NUM}]){6,}`).test(t) && /\d|[공영]/.test(t)) return 'phone'; // 숫자 7개 이상 이어지면(한글 숫자 섞어도)
  if (/[a-z0-9._%+-]+\s*(@|골뱅이|at)\s*[a-z0-9-]+\s*(\.|점|dot)\s*[a-z]{2,}/.test(t)) return 'email';
  if (/(^|\s)@[a-z0-9._]{3,}/.test(t) || /\b(dm|pm)\b/.test(t) || /\b(dm|ig|id)\b\s*[:：]?\s*[a-z0-9._]{4,}/.test(t)) return 'sns';
  if (CONTACT_WORDS.some((w) => flat.includes(w))) return 'sns';
  if (/[가-힣]{1,8}(로|길)\s?\d{1,4}/.test(t) || /[가-힣]{1,8}(동|리)\s?\d{1,4}\s?(-\s?\d{1,4}|번지)/.test(t) || /\d{1,4}\s?동\s?\d{1,4}\s?호/.test(t)) return 'address';
  if (/[가-힣]{1,6}(시|구|군|동|읍|면)\s?(에서|에)?\s?(살아|살고|사는|삽니다|살아요|거주|자취)/.test(t)) return 'address';
  return null;
}
export const CONTACT_MSG = '안전을 위해 연락처, SNS 아이디, 사는 곳은 채팅에서 나눌 수 없어요';

// 아이디: 2~10자, 한글·영문·숫자
export const ID_RE = /^[가-힣a-zA-Z0-9]{2,10}$/;

// 포춘쿠키: 아이디와 한국 날짜로 정해서 서버가 필요 없습니다.
// 소복소복 포춘쿠키 V2 · 100개. 10개씩 주제가 같아요(순서대로 쉼·걱정, 소원, 행운, 나, 관계, 사랑, 선택·성장, 돈, 일상, 웃음) — 카드 가운데 그림이 주제를 따라가요.
export const FORTUNES_DEFAULT = [
  '걱정에도 퇴근 시간이 있다면 지금이 좋겠어요.',
  '오늘의 할 일 목록에서 자책은 지워도 좋아요.',
  '마음이 무거운 날엔 마음까지 들고 뛰지 말아요.',
  '머릿속에 열린 창을 오늘은 몇 개 닫아 봐요.',
  '하루쯤은 세상의 속도에 로그인하지 않아도 돼요.',
  '기분이 흐리다고 인생 전체가 흐린 건 아니에요.',
  '오늘은 걱정보다 이불을 더 오래 붙잡아 봐요.',
  '마음이 보낸 신호에 읽음 표시를 남겨 주세요.',
  '다 해결하지 않아도 하루를 마칠 수 있어요.',
  '기분이 엉킨 날에는 매듭부터 풀지 않아도 돼요.',
  '소원에는 유통기한도, 나이 제한도 없어요.',
  '당신의 간절함이 언젠가 반가운 소식이 되기를.',
  '별똥별이 없어도 소원을 비는 데엔 문제없어요.',
  '작은 소원이라고 작게 기뻐할 필요는 없어요.',
  '아직 이루지 못한 꿈도 당신의 편일 수 있어요.',
  '당신이 기다리는 소식에 좋은 문장이 담기기를.',
  '오늘 빌었던 소원을 언젠가 웃으며 기억하기를.',
  '바라던 곳에 닿지 못해도 좋은 풍경은 있어요.',
  '소원을 이루는 동안 다른 행복도 놓치지 말아요.',
  '당신의 내일에 기대하지 못했던 선물이 있기를.',
  '오늘의 행운은 무료 배송이면 참 좋겠어요.',
  '별일 없는 하루도 꽤 괜찮은 당첨일 수 있어요.',
  '뜻밖의 행운은 계획표 바깥에 숨어 있을지도요.',
  '오늘은 우연이 당신에게 다정했으면 좋겠어요.',
  '신호등부터 당신의 편을 들어 주는 하루이기를.',
  '오늘의 행운이 좋아하는 사람과 닮아 있기를.',
  '좋은 일이 생기면 괜히 이유를 찾지 않아도 돼요.',
  '기다리던 소식이 스팸함 말고 당신에게 닿기를.',
  '운이 좋았던 날엔 당신의 노력도 기억해 주세요.',
  '행운이 늦잠을 잤다면 오후에라도 찾아오기를.',
  '당신의 가치는 오늘의 생산량으로 정해지지 않아요.',
  '나를 좋아하는 일에도 연습이 필요할 수 있어요.',
  '남의 시선에 맞춰 내 마음까지 편집하지 말아요.',
  '나에게만 엄격한 규칙은 오늘 하나쯤 없애 봐요.',
  '거울 속 나에게도 친구에게 하듯 말해 주세요.',
  '별점 다섯 개를 받지 않아도 좋은 사람이에요.',
  '나를 설명하다가 나를 잃어버리지 않았으면 해요.',
  '칭찬을 받으면 반박 대신 고맙다고 말해 봐요.',
  '남의 인생을 구경하다 내 하루를 놓치지 말아요.',
  '아무도 박수 치지 않아도 당신의 노력은 남아요.',
  '마음이 맞는 사람과는 침묵도 어색하지 않아요.',
  '모든 인연을 평생 구독할 필요는 없어요.',
  '친절과 참아 주는 일은 같은 뜻이 아니에요.',
  '좋은 관계는 서로의 혼자 있는 시간도 아껴요.',
  '사랑받기 위해 나를 작게 접어 두지 말아요.',
  '한 사람의 무심함이 당신의 전부를 설명하진 않아요.',
  '오래된 친구에게는 근황보다 안부가 먼저일지도요.',
  '거절 한 번에 좋은 사람이 아닌 게 되진 않아요.',
  '때로는 답장이 없는 것도 하나의 답일 수 있어요.',
  '서로의 하루를 궁금해하는 마음도 사랑이에요.',
  '사랑은 자주 보는 것보다 잘 바라보는 일일지도요.',
  '당신의 사소한 이야기를 기억하는 사람이 있기를.',
  '보고 싶다는 말에 용건이 꼭 필요한 건 아니에요.',
  '마음을 준 일이 언제나 실수로 남는 건 아니에요.',
  '사랑이 끝나도 사랑했던 당신까지 끝나진 않아요.',
  '잊지 못한 마음에도 새 추억이 들어올 수 있어요.',
  '서로의 피곤함까지 귀여워하는 사랑을 만나기를.',
  '함께 먹은 밥이 오래 기억되는 사랑도 있어요.',
  '그리움은 꼭 다시 돌아가라는 뜻은 아니에요.',
  '좋아하는 사람 앞에서도 나다운 표정을 지어요.',
  '인생은 시험지가 아니니까, 빈칸이 있어도 괜찮아요.',
  '남의 결승선을 내 출발선과 비교하지 말아요.',
  '돌아가는 길에서도 나만의 풍경을 만날 수 있어요.',
  '잘못 든 길이 취향을 발견하는 길이 되기도 해요.',
  '계획이 틀어졌다고 당신까지 틀린 건 아니에요.',
  '선택하지 않은 길을 너무 아름답게 상상하지 말아요.',
  '실패한 하루에도 배운 것까지 반품할 순 없어요.',
  '아직 서툰 일에 평생의 재능을 판정하지 말아요.',
  '방향을 바꾸는 것도 앞으로 가는 방법이에요.',
  '작은 시도에도 시작 버튼을 누른 용기가 담겨요.',
  '월급날이 아니어도 마음은 부자였으면 좋겠어요.',
  '통장에 없는 행복까지 잔액 부족은 아니에요.',
  '오늘의 소비가 내일의 후회보다 추억이 되기를.',
  '할인율보다 내 마음에 드는 정도도 중요해요.',
  '아낀 돈만큼 나를 아끼는 일도 잊지 말아요.',
  '사고 싶은 것과 살고 싶은 삶은 다를 수 있어요.',
  '장바구니에 담지 못하는 행복도 꽤 많아요.',
  '돈을 모으는 동안 즐거움까지 저축하지는 말아요.',
  '열심히 번 돈으로 여유를 사는 날도 필요해요.',
  '무료인 햇살과 산책을 마음껏 누리는 하루이기를.',
  '오늘의 행복은 갓 구운 빵 냄새일지도 몰라요.',
  '계획에 없던 낮잠이 오늘의 하이라이트일 수도요.',
  '좋은 날은 달력에 빨간색으로만 표시되지 않아요.',
  '좋아하는 노래 한 곡만큼은 서두르지 말아요.',
  '평범한 하루에도 엔딩 크레딧은 아름다울 수 있어요.',
  '오늘의 기쁨을 사진첩에만 보관하지는 말아요.',
  '하루를 잘 보냈는지 꼭 숫자로 셀 필요는 없어요.',
  '가끔은 목적지보다 창밖 풍경이 더 좋기도 해요.',
  '미래의 내가 그리워할 오늘을 조금 더 바라봐요.',
  '오늘은 커피가 식기 전에 마음부터 쉬게 해요.',
  '쿠키를 열었으니 걱정은 닫아 두기로 해요.',
  '완벽주의 고객센터는 오늘 일찍 문을 닫습니다.',
  '인생에도 가끔은 건너뛰기 버튼이 필요해요.',
  '오늘의 운세는 몰라도 메뉴 선택은 성공하기를.',
  '내일의 걱정이 오늘 무단 침입하지 않기를.',
  '지친 마음에는 업데이트보다 재부팅이 먼저예요.',
  '오늘은 눈치 대신 맛있는 걸 조금 더 챙겨요.',
  '아무것도 안 한 게 아니라 충전 중이었던 거예요.',
  '세상일은 몰라도 오늘 간식은 내 편이기를.',
  '걱정은 두고 가세요, 보관료는 받지 않아요.',
];
// 2026-12 추가 문구 20개: [카드 그림 주제, 문구]. 서버가 처음 한 번 목록에 넣고, 그다음부터는 운영자 화면에서 고쳐요.
export const FORTUNES_ADDED = [
  [4, '자꾸 떠오르는 사람에게는 이유가 있는 법이에요.'],
  [3, '어쩌면 마음은 이미 답을 알고 있을지도 몰라요.'],
  [5, '보고 싶은 마음과 다시 만나고 싶은 마음은 달라요.'],
  [4, '당신을 생각보다 다정하게 기억하는 사람이 있어요.'],
  [6, '완벽한 때를 기다리다 좋은 때를 놓치기도 해요.'],
  [4, '가끔은 먼저 건넨 안부가 인연을 이어주기도 해요.'],
  [4, '애쓰지 않아도 편안한 사람이 소중한 사람이에요.'],
  [3, '그때의 당신은 그때의 최선을 다한 거예요.'],
  [5, '익숙함을 사랑으로 착각하는 순간도 있어요.'],
  [3, '당신의 실수를 모두가 기억하고 있지는 않아요.'],
  [3, '마음에 오래 남는 일에는 그만한 이유가 있어요.'],
  [5, '그리운 건 그 사람이 아닌 그때의 나일지도 몰라요.'],
  [0, '괜찮다는 말이 늘 괜찮다는 뜻은 아니에요.'],
  [0, '잠시 지친 마음을 포기로 착각하지 말아요.'],
  [4, '무심코 건넨 다정함이 누군가의 하루를 바꿔요.'],
  [1, '부러움 속에 당신의 진짜 소원이 숨어 있어요.'],
  [2, '기대하지 않았던 곳에서 마음이 통하기도 해요.'],
  [0, '오래 참았다고 해서 더 참아야 하는 건 아니에요.'],
  [8, '지금의 일상은 한때 간절히 바라던 삶일지도 몰라요.'],
  [8, '오늘 유독 마음에 걸리는 일을 그냥 지나치지 말아요.'],
];
// 쪽지 주제(0~9): 기본 100개는 순서로, 관리 화면에서 올린 문구는 낱말로 짐작해요(모르면 9 웃음·쿠키)
const THEME_WORDS = [/걱정|쉬|쉼|피곤|지친|이불|잠|마음이 무거|자책/, /소원|꿈|별똥별|간절/, /행운|운|우연|당첨/, /나를|나에게|나답|가치|칭찬|거울/, /친구|인연|관계|답장|거절|친절/, /사랑|그리움|보고 싶|좋아하는 사람/, /길|선택|계획|실패|시도|방향|출발/, /돈|월급|통장|소비|할인|장바구니|저축/, /빵|낮잠|노래|산책|커피|하루|오늘의 기쁨/, /쿠키|웃|간식|메뉴/];
export function fortuneTheme(text) {
  const i = FORTUNES_DEFAULT.indexOf(text);
  if (i >= 0) return Math.floor(i / 10) % 10;
  const added = FORTUNES_ADDED.find(([, t]) => t === text);
  if (added) return added[0];
  const k = THEME_WORDS.findIndex((re) => re.test(text));
  return k >= 0 ? k : 9;
}
export function fortuneOf(id, day, lines) {
  const list = lines && lines.length ? lines : FORTUNES_DEFAULT;
  const h = hash('cookie:' + id + ':' + day);
  const text = list[h % list.length];
  return { text, number: 1 + ((h >>> 7) % 99), color: (h >>> 15) % 12, theme: fortuneTheme(text), seed: h };
}

// 별빛 언덕: 꼭대기는 평평하고 높이 20m. 26m 밖에서 땅과 만나요(서쪽 비탈에 썰매장). 케이블카에서 마을이 다 내려다보여요.
export const HILL = { h: 20, top: 3.5, foot: 26 };
export function groundHeight(x, z) {
  const d = Math.hypot(x - PLACES.hill.x, z - PLACES.hill.z);
  if (d <= HILL.top) return HILL.h;
  if (d >= HILL.foot) return 0;
  const t = (d - HILL.top) / (HILL.foot - HILL.top);
  return HILL.h * (1 - (0.6 * t + 0.4 * t * t * (3 - 2 * t))); // 가운데가 고르게 가파른 높은 언덕
}
