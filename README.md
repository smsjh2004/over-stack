# 오버스택 (Overstack)

낙하 블록 퍼즐과 로그라이크를 합친 웹 게임. 던전에 블록을 놓아 길을 내고, 표식을 덮으면 그 자리에서 블록 전투가 벌어진다.

## 시작하기

```bash
npm install
npm run dev
```

브라우저에서 Vite가 알려 주는 주소(기본 http://localhost:5173)를 연다. Claude Code에서 띄우는 `.claude/launch.json`의 tetris-dev 설정은 5174를 쓴다.

| 명령 | 하는 일 |
|---|---|
| `npm run dev` | 개발 서버 |
| `npm run build` | 타입 검사 후 배포물 생성 (`dist/`) |
| `npm run preview` | 만들어진 배포물 미리보기 |
| `npm test` | 테스트 한 번 실행 (vitest) |
| `npm run test:watch` | 테스트 지켜보기 |
| `npm run lint` | ESLint |
| `node scripts/make-sfx.mjs` | 효과음 다시 만들기 (`public/sfx/`, 이름을 붙이면 그 소리만) |
| `npx vite-node scripts/balance.ts` | 장신구 데미지 실측표 출력 |

Node 20 이상이면 된다. 추가로 설치할 것은 없다.

## 폴더

```
src/
  core/            규칙과 계산 (화면과 무관한 부분)
    TetrisEngine.ts      보드, 블록, 줄 제거, 방해줄
    useTetris.ts         조작과 낙하를 React에 붙이는 고리
    audio.ts             효과음 재생
    battle/              적 생성, 데미지, 강화
    dungeon/             지도 생성, 이벤트, 시작 특전, 라인 클리어 보상
    items/               장신구 목록과 효과 합산
    __tests__/           vitest 테스트
  components/
    Battle/          전투 화면
    Dungeon/         던전 화면, 상점·캠프·이벤트, 모달
    Start/           메뉴 주변 화면 (모드, 특전, 통계, 도감, 훈련장)
    Settings/        설정
    common/          여러 화면이 함께 쓰는 조각
  store/           zustand 저장소 (게임 상태, 런 상태, 통계)
public/sfx/        효과음 (버튼 click·hover, 던전 블록 place, 전투 미노 고정 lock. 직접 만든 것)
public/bgm/        배경음악 9곡 (출처와 만든 방법은 CREDITS.md, 배치는 src/core/musicPlan.ts)
scripts/           효과음 생성기, 밸런스 실측 스크립트
```

## 저장되는 것

브라우저 `localStorage`를 쓴다.

- `overstack.settings.v1` — 키 배치, DAS/ARR/SDR, 격자, 언어, 효과 강도, 소리 켜기와 효과음·배경음악 크기
- `overstack.run.v1` — 진행 중인 런. 던전 화면의 조용한 순간마다 적는다. 메인 화면의 "이어하기"가 이것을 읽는다
- `overstack.stats.v1` — 누적 통계와 최근 기록

## 문서

- `update.md` — 날짜별 작업 기록. 무엇을 왜 바꿨는지 여기에 남긴다
- `todo.md` — 추후 작업 예정
- `sound.md` — 오디오를 넣어야 할 곳 목록. 지금 소리는 버튼 누름·가리킴, 던전 블록 놓기, 전투 미노 고정 네 가지다

## 개발하면서 알아 둘 것

- **훈련장 F4**: 규칙 없는 연습 판이 열린다. 왼쪽 강화 패널로 레벨을 바꿔 가며 데미지를 재고, 오른쪽 설정 패널로 DAS/ARR/SDR을 그 자리에서 맞춘다. 전투와 같은 스킬도 돈다
- **연출 성능**: `backdrop-filter`와 `mix-blend-mode`는 쓰지 않는다. 움직임은 `opacity`와 `transform`으로, 반복 애니메이션은 `steps()`로 끊어 그린다. 녹화 중에 프레임이 떨어지는 것을 막기 위해서다
- **글꼴**: Galmuri 네 가지만 woff2로 불러온다 (`src/fonts.css`). 패키지가 주는 CSS를 그대로 쓰면 배포물이 41MB가 된다
- **상태 변경**: 런 상태는 `snapshot(s)`로 복사하고 고친 뒤 `commit(d)`로 넣는다. `commit`이 전투 전환과 고립 판정까지 함께 처리한다
- **디버깅**: 개발 모드에서 `window.__game`(게임 상태)과 `window.__run`(런 상태)으로 저장소를 직접 만질 수 있다
