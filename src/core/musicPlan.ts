import type { GameStatus } from '../types/game';
import type { Encounter } from './battle/encounters';
import type { DungeonModal } from '../types/dungeon';
import { isFacilityModal } from '../types/dungeon';

/**
 * 배경음악 배치 (2026-10-19).
 *
 * 어느 화면에서 어떤 곡을 트는지 여기 한곳에 적는다. 곡 파일은 `public/bgm/`에 있고,
 * 출처와 원래 파일 이름은 `public/bgm/CREDITS.md`에 있다.
 */
export type TrackId =
  | 'menu' // 메인 메뉴, 모드 선택
  | 'dungeonEarly' // 던전 1~2막
  | 'dungeonLate' // 던전 3~5막 (무한 막도 이 곡)
  | 'battle' // 일반 전투
  | 'elite' // 엘리트 전투
  | 'boss' // 보스 전투 (1~4막)
  | 'bossFinal' // 5막 보스 (무한 막 보스도 이 곡)
  | 'haven' // 상점, 캠프파이어
  | 'strange'; // 시련, 이벤트 방

/**
 * 곡 파일. 쓸 수 있는 파일이 없는 곡은 null로 두면, 그 자리에서는 음악을 끈다.
 * 모든 곡은 소리 크기를 -16 LUFS로 맞춰 두었다. 화면이 바뀌어도 크기가 튀지 않는다.
 */
export const TRACK_FILES: Record<TrackId, string | null> = {
  menu: 'menu.mp3',
  dungeonEarly: 'dungeon-early.mp3',
  dungeonLate: 'dungeon-late.mp3',
  battle: 'battle.mp3',
  elite: 'elite.mp3',
  boss: 'boss.mp3',
  bossFinal: 'boss-final.mp3',
  haven: 'haven.mp3',
  strange: 'strange.mp3',
};

/** 이 화면에서는 곡을 바꾸지 않고 듣던 곡을 그대로 둔다 (설정은 어디서든 열린다) */
export const KEEP = 'keep' as const;

type RunView = {
  act: number;
  currentEncounter: Encounter | null;
  modals: DungeonModal[];
};

/** 지금 화면에 맞는 곡. null이면 음악을 끈다. */
export const pickTrack = (status: GameStatus, run: RunView): TrackId | null | typeof KEEP => {
  switch (status) {
    case 'MENU':
    case 'MODE':
    case 'BOON':
    case 'STATS':
    case 'CODEX':
    case 'TRAINING':
      return 'menu';
    case 'SETTINGS':
      return KEEP;
    case 'DUNGEON': {
      // 상점·캠프·이벤트는 던전 위에 따로 펼쳐지는 화면이다
      const facility = isFacilityModal(run.modals[0]) ? run.modals[0] : null;
      if (facility?.type === 'SHOP' || facility?.type === 'CAMP') return 'haven';
      if (facility?.type === 'EVENT') return 'strange';
      return run.act <= 2 ? 'dungeonEarly' : 'dungeonLate';
    }
    case 'BATTLE': {
      const enc = run.currentEncounter;
      if (!enc) return KEEP;
      if (enc.trial) return 'strange';
      if (enc.kind === 'BOSS') return enc.act >= 5 ? 'bossFinal' : 'boss';
      if (enc.kind === 'ELITE') return 'elite';
      return 'battle';
    }
    case 'GAMEOVER':
    case 'VICTORY':
      return null;
  }
};
