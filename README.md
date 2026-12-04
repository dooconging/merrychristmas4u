# 너를 위한 크리스마스 초대장

포코요가 건네는 3D 크리스마스 카드를 열고, 금박을 긁어 메시지를 확인하는 웹 초대장입니다.

공개 주소: https://merrychristmas4u.vercel.app

## 실행과 빌드

```sh
npm ci
npm run build
npm start
```

브라우저에서 `http://127.0.0.1:4173`을 엽니다. 배포할 파일은 `dist/` 폴더 전체입니다. 정적 파일만 올리면 되고 서버는 필요 없습니다.

## 체험 흐름

1. `나를 눌러봐!` — 접속할 때마다 앉기·졸기·두리번거리기·눕기 중 하나로 시작합니다.
2. `짠! 너한테 줄 게 있어!` — 일어나 두 손을 등 뒤로 숨겼다가 카드를 꺼냅니다. 금박에 빛이 한 번 지나갑니다.
3. `열어봐!` — 손에 있던 카드가 그대로 가운데로 커집니다(0.65초). 표지에는 `2026`, `MERRY CHRISTMAS`.
4. 카드를 누르면 책등을 축으로 열립니다(0.95초). 왼쪽 `이제 크리스마스가 / D-(남은 날) / 남았어!`(한국 시간 2026년 12월 25일 기준, 매일 자동으로 바뀜. 당일은 `오늘은 D-DAY 크리스마스야!`, 지나면 `메리 크리스마스!`), 오른쪽 금박 `Scratch for a surprise!`
5. 금박을 65%쯤 긁으면 나머지가 사라지고 `이번 크리스마스, / 나랑 같이 보낼래?`와 버튼 두 개가 차례로 나옵니다.
6. `당연하지! ♡` → `그럼 25일에 만나! ♡`, 점프와 하트. `싫은데?` → `다시 생각해봐줘 plz....`, 시무룩한 포코요와 같은 버튼 두 개.

키보드: Enter·Space로 진행, Escape로 닫기. 긁기가 어려운 사람을 위한 `메시지 바로 보기` 버튼은 Tab 키로 이동했을 때만 보입니다. 응답은 저장하거나 보내지 않습니다.

## 코드 구조

| 파일 | 하는 일 |
| --- | --- |
| `src/experience.js` | 전체 순서(상태) 관리. 허용된 순서로만 넘어가 연타해도 꼬이지 않음 |
| `src/pocoyo.js` | 포코요 프레임 재생, 손에 든 카드의 화면 위치 계산 |
| `src/card3d.js` | Three.js 카드(네 면, 두께, 책등, 소재, 조명, 긁기 좌표) |
| `src/scratch.js` | 금박 그리기·지우기, Pointer Events 입력 |
| `src/dday.js` | 한국 시간 디데이 계산 |
| `src/sound.js` | 배경음과 효과음 |
| `src/effects.js` | 트리 조명, 눈, 하트 |
| `src/ui-kit.jsx`, `main.jsx`, `ui-state.js` | 글자와 버튼 |

주소 뒤에 `?debug`를 붙이면 검사용으로 `window.__card`를 쓸 수 있습니다.

## 카드

- 앞판·뒷판은 두께가 있는 실제 3D 모델입니다. 앞판 바깥=외지 앞면, 앞판 안쪽=내지 왼쪽, 뒷판 안쪽=내지 오른쪽, 뒷판 바깥=외지 뒷면입니다.
- 네 면의 그림은 각각 다른 파일이고 물리 크기는 같습니다. 원본의 원근과 그림자를 걷어내고 펼침면을 좌우로 나눴습니다.
- **외지 뒷면은 첨부 원본에 없어 새로 만들었습니다.** 빨간 벨벳 질감과 얇은 금색 테두리, 표지의 별만 사용했습니다.
- 표지는 원본의 테두리 모서리·별·장식을 카드 비율에 맞춰 다시 배치했습니다. 그림을 늘이거나 누르지 않았습니다.
- WebGL이나 카드 이미지를 쓸 수 없으면 평면 카드로 바뀌고, 거기서도 긁을 수 있습니다.

## 캐릭터 구현 범위

- 첨부한 포코요 그림을 참고 이미지로 넣어 만든 3D 렌더 느낌의 동작 프레임 36장을 이어 재생합니다(Higgsfield Nano Banana 2, 무료 크레딧 9.5 사용).
- 앉은 대기 프레임 일부는 모자 없이 생성되어 같은 모자를 합성했습니다. 손에 든 카드는 실제 표지 그림을 넣었습니다.
- 동영상 생성은 유료 요금제가 필요하다며 거부되었습니다. 그래서 초당 24장 같은 매끄러운 영상이 아니라 그림을 짧게 이어 붙인 애니메이션입니다.
- 관절을 움직이는 GLB 모델은 아닙니다. 생성 이미지라 원본과 픽셀 단위로 같지는 않습니다.

- 버전 4에서 추가한 자세(두 손 숨기기, 시무룩, 점프)는 **새로 그린 것이 아니라 기존 프레임을 변형·합성한 것**입니다. 새 그림 생성은 두 번 거절됐습니다(유료 요금제 필요, 저작권 캐릭터 감지).

## TDS 적용 범위

요청한 `@toss/tds-mobile` 2.5.1과 공식 문서를 확인했습니다. 패키지에는 앱인토스 전용 실행 제한이 있으며 일반 공개 웹에 사용할 수 없다는 런타임 오류가 포함되어 있습니다. 해당 제한을 변경하거나 우회하지 않았습니다. 실제 TDS 런타임은 배포 번들에 포함하지 않습니다(규격만 참고한 별도 구현). 사용자가 홈 폴더에 설치한 패키지는 그대로 유지했습니다.

공개 웹용 별도 컴포넌트는 공식 문서의 글자 토큰, 행간, 버튼 크기와 눌림 규격을 참고했습니다. 제목 30/40px, 본문 17/25.5px, 보조 문구 15/22.5px, 주요 버튼 높이 56px·모서리 16px·글자 17px를 사용합니다. 폰트는 Pretendard입니다.

- [TDS Typography](https://tossmini-docs.toss.im/tds-mobile/foundation/typography/)
- [TDS Button](https://tossmini-docs.toss.im/tds-mobile/components/button/)
- [일반 웹 호스팅 제약 안내](https://techchat-apps-in-toss.toss.im/t/tds-mobile/1126)

## 소리

| 파일(`public/assets/sound/`) | 나오는 때 | 다듬은 내용 |
| --- | --- | --- |
| `bgm.mp3` | 첫 조작 뒤 계속 작게 반복 | 89초 → 88초, 끝을 부드럽게 줄임 |
| `sad.mp3` | `싫은데?` | 4.4초 → 3.3초, 빈 구간을 줄임 |
| `win.mp3` | `당연하지! ♡` | 2.6초 → 2.2초, 끝을 부드럽게 줄임 |
| `click.wav` | 모든 버튼 | 0.46초 → 0.2초, 뒤의 빈 소리를 자름 |
| `open.mp3` | 카드 펼침 | 책 펼침과 종이 넘김을 합침 |

앞의 네 개는 사용자가 첨부한 Epidemic Sound 음원입니다. `open.mp3`는 Kenney의 RPG sounds(CC0, [OpenGameArt](https://opengameart.org/content/50-rpg-sound-effects))로 만들었습니다. `sh tools/make_sounds.sh`로 다시 만들 수 있습니다. 긁는 소리와 카드 닫는 소리는 예전 그대로입니다.

## 그림 파일

- `public/assets/card/`: 카드 네 면, 표면 질감, 리본, 표지 장식
- `public/assets/pocoyo-frames.webp`: 동작 프레임 모음(6×6)
- `public/assets/pocoyo-frames-2.webp`: 버전 4 추가 자세 21장
- `public/assets/christmas-room*.webp`: 방 배경
- `source-assets/`: 첨부 원본과 생성 원본(배포에는 포함하지 않음)
- `tools/`: 그림을 만든 파이썬 스크립트와 자동 검사(`check_*.py`). 만든 환경의 경로가 들어 있어 다른 컴퓨터에서는 경로를 바꿔야 합니다.

## 다시 배포하기

GitHub `main`에 올리면 버셀이 자동으로 빌드해 공개 주소에 반영합니다. 주소가 사라졌다면 버셀 프로젝트의 Settings → Domains에서 `merrychristmas4u.vercel.app`을 다시 추가하면 됩니다.

## 방 꾸미기(4.2.0)

- 창밖 산타, 벽난로, 책장, 선물은 `tools/render/`의 3D 장면 파일로 직접 그린 그림입니다. 다시 그리려면 `tools/render/render_room.sh` → `tools/render/compose_room.py` 순서로 실행합니다.
- 움직임(산타가 지나가는 길, 불꽃, 불빛)은 `src/room.js`, 장작 타는 소리는 `public/assets/sound/fire.m4a`(사용자가 첨부한 Epidemic Sound 음원)입니다. 소리 크기는 `src/sound.js`의 `FIRE` 값으로 바꿉니다.

## 산타 옷(4.3.0)

- 포코요 그림의 모양은 그대로 두고 `tools/santa_suit.py`가 빨간 옷, 흰 털, 허리띠, 장화, 흰 콧수염을 입히고 볼 발그레 위치(`src/cheeks.js`)도 만듭니다. 파란 옷 원본은 `source-assets/pocoyo-blue/`에 있습니다.
- `싫은데?`를 누르면 시무룩한 얼굴로 발을 두 번씩 찹니다. 동작은 `src/pocoyo.js`의 `kick`, 발소리는 `src/sound.js`의 `tap`(크기는 `TAP`)입니다.
- `당연하지! ♡`를 누르면 양 볼에 분홍색 발그레가 나타납니다(`src/pocoyo.js`의 `cheeks`, 위치는 `src/cheeks.js`).

## 장작 소리

원본은 10초라 그대로 반복하면 같은 소리가 10초마다 되풀이됩니다. 그래서 원본의 여러 구간을 부드럽게 이어 붙인 약 33초짜리 반복 소리로 만들었습니다. 다시 만들려면:

```bash
python tools/make_fire.py "ES_Fire, Burning, Fireplace, ….wav" fire.wav
afconvert -f m4af -d aac -b 96000 fire.wav public/assets/sound/fire.m4a
```

스크립트가 알려 주는 반복 구간을 `src/sound.js`의 `FIRE_LOOP`에 넣습니다.
