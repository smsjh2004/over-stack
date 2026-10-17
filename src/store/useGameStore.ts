import { create } from 'zustand';
import type { GameSettings, GameStatus } from '../types/game';
import { setVolume } from '../core/audio';

const STORAGE_KEY = 'overstack.settings.v1';

/** 저장된 값이 없거나 깨졌을 때 쓰는 기본 설정 */
const DEFAULT_SETTINGS: GameSettings = {
  das: 100, arr: 15, sdr: 20,
  keys: {
    moveLeft: 'ArrowLeft', moveRight: 'ArrowRight', softDrop: 'ArrowDown',
    hardDrop: 'Space', rotateCCW: 'ControlLeft', rotateCW: 'ArrowUp', hold: 'KeyC',
  },
  gridStyle: 'FULL', gridThickness: 1, gridColor: 'rgba(255, 255, 255, 0.1)', language: 'KR',
  effects: 'HIGH', sfxVolume: 70,
};

/**
 * 설정을 브라우저에 남긴다.
 *
 * 손에 맞는 DAS/ARR을 찾는 데 시간이 걸리는데, 새로 고칠 때마다 날아가면 그 일을 매번 다시 해야 한다.
 * 저장소를 못 읽거나 못 쓰는 환경에서도 게임은 그대로 돌아간다.
 */
const loadSettings = (): GameSettings => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      keys: { ...DEFAULT_SETTINGS.keys, ...parsed.keys },
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
};

const saveSettings = (settings: GameSettings) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // 저장 실패는 무시한다. 이번 판 설정은 그대로 쓴다.
  }
};

interface GameStore {
  status: GameStatus;
  /** 설정 화면을 닫을 때 돌아갈 화면 */
  settingsReturn: GameStatus;
  settings: GameSettings;
  setStatus: (status: GameStatus) => void;
  openSettings: () => void;
  closeSettings: () => void;
  updateSettings: (settings: Partial<GameSettings>) => void;
  /** 모든 설정을 기본값으로 되돌린다 */
  resetSettings: () => void;
}

const initialSettings = loadSettings();
setVolume(initialSettings.sfxVolume / 100);

export const useGameStore = create<GameStore>((set) => ({
  status: 'MENU',
  settingsReturn: 'MENU',
  settings: initialSettings,

  setStatus: (status) => set({ status }),
  openSettings: () => set(state => ({ settingsReturn: state.status, status: 'SETTINGS' })),
  closeSettings: () => set(state => ({ status: state.settingsReturn })),
  updateSettings: (newSettings) => set(state => {
    const settings = { ...state.settings, ...newSettings };
    saveSettings(settings);
    if (newSettings.sfxVolume !== undefined) setVolume(settings.sfxVolume / 100);
    return { settings };
  }),
  resetSettings: () => {
    const settings = { ...DEFAULT_SETTINGS };
    saveSettings(settings);
    setVolume(settings.sfxVolume / 100);
    set({ settings });
  },
}));
