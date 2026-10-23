export type KeyBindings = {
  moveLeft: string;
  moveRight: string;
  softDrop: string;
  hardDrop: string;
  rotateCCW: string;
  rotateCW: string;
  hold: string;
};

export type GridStyle = 'NONE' | 'STANDARD' | 'VERTICAL' | 'FULL';

export type Language = 'KR' | 'EN';

/**
 * 이펙트 강도.
 * - HIGH: 모든 연출을 그대로 본다.
 * - MEDIUM: 화면이 흔들리지 않는다. 사양이 낮거나 녹화할 때 쓴다.
 * - LOW: 화면을 덮는 연출을 끈다. 판 위의 줄 제거 연출과 색 변화만 남는다.
 * - OFF: 꾸미는 연출을 모두 끈다. 게임에 필요한 표시만 남는다.
 */
export type EffectLevel = 'HIGH' | 'MEDIUM' | 'LOW' | 'OFF';

export type GameSettings = {
  das: number;
  arr: number;
  sdr: number;
  keys: KeyBindings;
  gridStyle: GridStyle;
  gridThickness: number;
  gridColor: string;
  language: Language;
  effects: EffectLevel;
  /** 소리 전체 켜기. 끄면 효과음과 배경음악이 모두 멈춘다. */
  soundOn: boolean;
  /** 효과음 크기 0~100 */
  sfxVolume: number;
  /** 배경음악 크기 0~100 */
  musicVolume: number;
};

export type GameStatus = 'MENU' | 'SETTINGS' | 'STATS' | 'TRAINING' | 'CODEX' | 'MODE' | 'BOON' | 'DUNGEON' | 'BATTLE' | 'GAMEOVER' | 'VICTORY';
