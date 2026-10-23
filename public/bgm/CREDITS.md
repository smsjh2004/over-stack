# 배경음악 출처

곡은 `Documents/오버스택 사운드`에서 가져왔다. 어디에 쓰는지는 `src/core/musicPlan.ts`에 있다.
모든 곡은 **CC0(퍼블릭 도메인)** 이다 (2026-10-19 확인). 출처 표기 의무는 없지만 기록을 위해 남긴다.

| 게임 파일 | 원래 파일 | 쓰는 곳 | 만든 사람 | 라이선스 |
|---|---|---|---|---|
| `menu.mp3` | awesomeness.wav | 메인 메뉴, 모드 선택 | | CC0 |
| `dungeon-early.mp3` | cave.mid | 던전 1~2막 | | CC0 |
| `dungeon-late.mp3` | GameMusic_ForestTheme_24.mp3 | 던전 3~5막 | | CC0 |
| `battle.mp3` | battleThemeA.mp3 | 일반 전투 | | CC0 |
| `elite.mp3` | Boss Battle #3 V2.wav | 엘리트 전투 | | CC0 |
| `boss.mp3` | Juhani Junkala - Epic Boss Battle [Seamlessly Looping].wav | 보스 1~4막 | Juhani Junkala | CC0 |
| `boss-final.mp3` | boss_battle_9_metal_opening.wav | 5막 보스 | | CC0 |
| `haven.mp3` | deliberate_concealment.mid | 상점, 캠프파이어 | | CC0 |
| `strange.mp3` | Cyberpunk Moonlight Sonata.mp3 | 시련, 이벤트 방 | | CC0 |

## 만든 방법

- 모든 곡을 소리 크기 -16 LUFS로 맞추고, 넘치지 않게 리미터를 걸어 MP3(VBR q4, 44.1kHz 스테레오)로 바꿨다. 도구는 FFmpeg 9.0.2.
- MIDI 두 곡(`cave.mid`, `deliberate_concealment.mid`)은 FluidSynth 2.6.1로 소리 파일을 만든 뒤 앞뒤 무음을 잘랐다.
- MIDI 악기 소리는 **GeneralUser GS v2.0.3** (S. Christian Collins, https://www.schristiancollins.com) 사운드폰트를 썼다. 라이선스상 이 사운드폰트로 만든 음악은 상업적 용도를 포함해 제한 없이 쓸 수 있다.
