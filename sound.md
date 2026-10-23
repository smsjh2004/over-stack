# 오디오를 넣어야 할 곳

> **2026-10-23 상태**: 게임에 있는 효과음은 스물두 가지다. 전투 줄 제거 5단계(`clear1`·`clear2`·`clear3`·`tetris`·`perfect`, T-스핀은 테트리스와 같은 소리), 콤보(`combo`), 천장 충돌(`topout`), 방해줄(`garbage`)에 더해 버튼 누름 "퉁"(`click`), 버튼 가리킴 "틱"(`hover`), 슬라이더 "드르륵"(`tick`), 던전 블록 놓기 "철컥"(`place`), 전투 미노 고정 "턱"(`lock`), 좌우 이동 "드르륵"(`move`), 저주 미노 등장(`curse`), 카운트다운(`count`·`go`), 보호막 막음(`shield`), 승리(`win`)·패배(`lose`), 광폭화 포효(`enrage`), 상점 구매 "찌링"(`buy`). 음원은 `public/sfx/`에 있고 `scripts/make-sfx.mjs`가 만든다. 재생은 `core/audio.ts`. 배경음악은 9곡이 화면마다 바뀌어 나온다(아래 1장). 설정 > 소리에서 소리 전체를 켜고 끄고, 효과음과 배경음악 크기를 따로 조절한다.
> 아래는 소리가 들어가야 할 자리 목록이다. **✅** 표시는 지금 소리가 나는 자리다. **●** 표시는 오디오를 한 번 전부 걷어내기 전에 소리가 붙어 있던 자리이고, 괄호 안은 그때 쓰던 소리 이름이다.

## 1. 배경음악 (BGM)

배치는 `src/core/musicPlan.ts`, 재생은 `src/core/music.ts`, 곡과 출처는 `public/bgm/`(`CREDITS.md`)에 있다.

| 어디 | 곡 |
|---|---|
| ✅ 메인 메뉴, 모드 선택, 시작 특전, 통계, 도감, 훈련장 | `menu.mp3` (awesomeness) |
| ✅ 설정 | 듣던 곡을 그대로 둔다 |
| ✅ 던전 1~2막 | `dungeon-early.mp3` (cave) |
| ✅ 던전 3~5막·무한 막 | `dungeon-late.mp3` (GameMusic_ForestTheme_24) |
| ✅ 일반 전투 | `battle.mp3` (battleThemeA) |
| ✅ 엘리트 전투 | `elite.mp3` (Boss Battle #3 V2) |
| ✅ 보스 전투 1~4막 | `boss.mp3` (Juhani Junkala - Epic Boss Battle) |
| ✅ 5막·무한 막 보스 | `boss-final.mp3` (boss_battle_9_metal_opening) |
| ✅ 상점, 캠프파이어 | `haven.mp3` (deliberate_concealment) |
| ✅ 시련, 이벤트 방 | `strange.mp3` (Cyberpunk Moonlight Sonata) |
| ✅ 승리·패배 화면 | 음악을 끈다 |
| 보스 2페이즈 (체력 50% 이하) | 아직 1페이즈 곡을 그대로 쓴다 (`DuelBattle.tsx` `phase2Ref`) |
| 광폭화 중 | 아직 바뀌지 않는다 (`DuelBattle.tsx` 광폭화 처리) |

### 짧은 음악 (스팅어)

| 언제 | 코드 자리 |
|---|---|
| ● 막 전환 "O막" (`act`) | `useRunStore.ts` `startAct` (`actIntro`) |
| 보스 관문에 닿음 | `useRunStore.ts` `queueBoss` |
| 극의(Lv20) 해금 | `useRunStore.ts` `mastery` 설정 |
| ● 고립되어 런이 끝남 (`stranded`) | `useRunStore.ts` `strandRun` |

## 2. 전투

### 미노 조작

| 언제                              | 코드 자리                                                  |
| ------------------------------- | ------------------------------------------------------ |
| ✅ 좌우 이동 (낮고 거친 "득", 누르고 있으면 "드르륵", `move`) | `core/useTetris.ts` `shift`·`instantMove` |
| ● 회전 (`rotate`)                 | `core/useTetris.ts` `rotatePiece`                      |
| 회전 실패 (막힘)                      | 〃 (`engine.rotatePiece`가 null)                         |
| ● 하드 드롭 (`harddrop`)            | `core/useTetris.ts` `hardDrop`                         |
| 소프트 드롭                          | `core/useTetris.ts` 소프트 드롭 처리                          |
| ● 홀드 (`hold`)                   | `core/useTetris.ts` `hold`                             |
| 홀드 막힘 (홀드 봉인, 저주 미노)            | 〃 (`holdLocked`, `canHold`)                            |
| ✅ 미노 고정 ("쿵" 하고 박히는 소리, `lock`) | `core/useTetris.ts` `lockAndSpawn`. 줄을 지우면 아래 줄 제거 소리가 대신 난다 |
| ✅ 저주 미노 등장 (낮은 웅웅거림이 스멀스멀 차오름, `curse`) | `core/useTetris.ts` `spawn` (엔진 `spawnCurse`) |

### 줄 제거

모두 `core/useTetris.ts` `lockAndSpawn`의 `info`로 가른다.

| 언제 | 판정 |
|---|---|
| ✅ 싱글 (돌에 금 가는 소리, `clear1`) | `info.lines === 1` |
| ✅ 더블 (돌 두어 개가 갈라져 떨어짐, `clear2`) | `info.lines === 2` |
| ✅ 트리플 (돌벽 한 켜가 무너짐, `clear3`) | `info.lines === 3` |
| ✅ 테트리스 (돌기둥이 무너지고 어두운 종, `tetris`) | `info.lines === 4` |
| ✅ T-스핀 (테트리스와 같은 소리, `tetris`) | `info.isTSpin` (미니는 `info.isTSpinMini`) |
| ✅ 퍼펙트 클리어 (깊은 종이 길게, 단조, `perfect`) | `info.isPerfectClear` |
| ✅ 콤보 (3콤보부터 주먹을 겹침, 오를수록 높고 크게, 6콤보부터 두 번·9콤보부터 세 번 연타, `combo`) | `info.combo` (`comboPunch`) |

### 주고받는 피해

| 언제 | 코드 자리 |
|---|---|
| 적 피격 (2026-10-23 만들었다가 뺐다) | `DuelBattle.tsx` `hitEnemy` |
| 방해줄 상쇄 | 〃 (`canceled > 0`) |
| ✅ 방해줄 올라옴 (돌이 갈리며 밀려 올라옴, `garbage`) | 〃 (`garbageTaken > 0`) |
| ✅ 보호막이 막음 (방패에 튕기는 "깡", `shield`) | `DuelBattle.tsx` `onLock` (`garbageBlocked > 0`) |
| 보호막 깨짐 | `useBattleSkills.ts` 보호막 소진 |
| 적 공격 예고 | `DuelBattle.tsx` 공격 주기 |
| 적 공격 발사 | 〃 |
| ✅ 천장 충돌 (천장이 무너짐, `topout`) | `core/useTetris.ts` `handleTopOut` |
| 체력 25% 이하 경고 | `DuelBattle.tsx` 체력 표시 |

### 스킬

| 언제 | 코드 자리 |
|---|---|
| ● 스킬 게이지 가득 참 (`skillready`) | `useBattleSkills.ts` `addCharge` (`next >= need`) |
| ● 시전 컷인 (`cast`) | `DuelBattle.tsx` 시전 처리 (`setCast` 바로 앞) |
| 드릴 발동 | `SkillFx.tsx` 드릴 연출 |
| 시공 발동 (시간 정지) | `SkillFx.tsx` `TimeStopBackdrop` |
| 시간 정지 풀림 | 〃 |
| 수호 발동 | `SkillFx.tsx` `GuardBackdrop` |
| 광전사 발동 | `SkillFx.tsx` |
| 연금 발동 | `SkillFx.tsx` |
| 적 기절 | `SkillFx.tsx` `StunOverlay` |

### 전투 흐름과 변형 규칙

| 언제 | 코드 자리 |
|---|---|
| ✅ 카운트다운 3, 2, 1 (북 "둥", 점점 높게, `count`), 시작 (북과 징 "쾅", `go`) | `DuelBattle.tsx` INTRO 단계 (`count`) |
| ✅ 승리 (깊은 종이 장엄하게, `win`) | `DuelBattle.tsx` `changePhase('WIN')` |
| ✅ 패배 (무너져 가라앉는 어긋난 종, `lose`) | `DuelBattle.tsx` `changePhase('LOSE')` |
| 거울 반전 | `core/useTetris.ts` `engine.mirror()` (`onMirror`) |
| 낙하 가속 단계 상승 | `DuelBattle.tsx` 낙하 가속 |
| ✅ 광폭화 돌입 (짐승의 포효, `enrage`) | `DuelBattle.tsx` 광폭화 (`enragedRef`) |
| 보스 2페이즈 진입 | `DuelBattle.tsx` `phase2Ref` |
| 시련 성공 / 실패 | `useRunStore.ts` `finishTrial` |

## 3. 던전

| 언제 | 코드 자리 |
|---|---|
| 손에 든 블록 고르기 | `DungeonScreen.tsx` 블록 선택 |
| 블록 회전 (R, 우클릭) | `DungeonScreen.tsx` 회전 |
| ✅ 블록 놓기 성공 (쇠 장치가 잠기는 "철컥", `place`) | `DungeonScreen.tsx` `tryPlace` (`err` 없음) |
| ● 놓을 수 없는 자리 (`deny`) | 〃 (`err` 있음) |
| 새 칸이 밝혀짐 | `core/dungeon/mapGen.ts` `activate` |
| 표식을 덮어 방 발동 | `useRunStore.ts` 배치 연출 (`placeAnim`) |
| ● 라인(열) 클리어 (`columnclear`) | `useRunStore.ts` 라인 보상 처리 |
| ● 보상 상자 열기 (`boxopen`) | `DrawScene.tsx` `pick` |
| 보상 등급 공개 (일반·희귀·에픽·전설) | `DrawScene.tsx` 공개 |
| 골드 획득 | `useRunStore.ts` `addGold` |
| 블록·강화권 획득 | `useRunStore.ts` 보상 처리 (`pushGain`) |
| ● 장신구 획득 (`trinket`) | `useRunStore.ts` `gainTrinket` |
| 저주 받음 | `useRunStore.ts` `cursedBattles` 증가 |
| 보스 관문 열림 | `useRunStore.ts` `queueBoss` |

### 상점

| 언제 | 코드 자리 |
|---|---|
| 상점 입장 | `ShopScene.tsx` |
| ✅ 구매 (동전 "찌링", `buy`) | `ShopScene.tsx` `buy` (실제로 샀을 때만) |
| 블록 판매 | `useRunStore.ts` `sellBlock` |
| 골드 부족 | `ShopScene.tsx` `buy` (골드가 그대로일 때) |

### 캠프파이어와 강화

| 언제 | 코드 자리 |
|---|---|
| ● 휴식 (`rest`) | `useRunStore.ts` `campRest` |
| ● 불면의 서약으로 휴식 불가 (`deny`) | 〃 (`noCamp`) |
| ● 계열 강화 (`upgrade`) | `useRunStore.ts` `upgradeFamily` |
| ● 기본 강화 (`upgrade`) | `useRunStore.ts` `upgradeBase` |
| 전직 달성 (5·10·15·20레벨) | `UpgradeModal.tsx` 전직 표시 |
| 강화 불가 (골드 부족) | `UpgradeModal.tsx` |

## 4. 이벤트 방

| 언제 | 코드 자리 |
|---|---|
| 이벤트 방 입장 | `FacilityScreen.tsx` 이벤트 |
| 선택지 몸짓 23종 (마시기, 주사위, 상자 열기 등) | `EventAct.tsx`, 목록은 `core/dungeon/eventActions.ts` |
| ● 결과 좋음 (`good`) | `useRunStore.ts` `chooseEvent` (`good`) |
| ● 결과 나쁨 (`bad`) | 〃 |

## 5. 화면과 버튼

| 언제 | 코드 자리 |
|---|---|
| ✅ 버튼 누름 (낮고 부드러운 "퉁", `click`) | `App.tsx` 전역 `pointerdown`, 키보드는 `click` |
| ✅ 버튼 가리킴 (짧은 "틱", `hover`) | `App.tsx` 전역 `mouseover` |
| ✅ 슬라이더 끌기 (한 칸마다 "득", 이어지면 "드르륵", `tick`) | `App.tsx` 전역 `input` (`type=range`). 값이 클수록 조금 높게 |
| ● 비활성 버튼 누름 (`deny`) | 〃 (`disabled`). 지금은 소리 없음 |
| 탭 전환 (설정·도감) | `SettingsMenu.tsx`, `CodexScreen.tsx` |
| 모달 열림 / 닫힘 | `DungeonModals.tsx` |
| 키 재설정 대기 / 확정 | `SettingsMenu.tsx` |
| 모드·난이도 단계 고름 | `ModeSelect.tsx` |
| 시작 특전 고름 | `BoonSelect.tsx` |
| 런 시작 | `useRunStore.ts` `startRun` |
| 이어하기 | `useRunStore.ts` `resumeRun` |

## 6. 소리를 다시 넣을 때 같이 만들 것

- 소리 재생 모듈 (첫 클릭·키 입력 때 오디오 깨우기, 미리 받기, 같은 소리 겹침 방지, 탭이 뒤로 가면 멈춤)
- 설정의 소리 크기 (마스터 / BGM / 효과음), `types/game.ts`의 `GameSettings`에 값 추가
- 화면이 바뀔 때 BGM 넘기기 (크로스페이드)
- 음원 출처와 라이선스 기록 (CC0·CC-BY만, CC-BY는 출처 표기)
