import { create } from 'zustand';
import type { GameSettings, GameStatus } from '../types/game';

interface GameStore {
  status: GameStatus;
  /** 설정 화면을 닫을 때 돌아갈 화면 */
  settingsReturn: GameStatus;
  settings: GameSettings;
  setStatus: (status: GameStatus) => void;
  openSettings: () => void;
  closeSettings: () => void;
  updateSettings: (settings: Partial<GameSettings>) => void;
}

export const useGameStore = create<GameStore>((set) => ({
  status: 'MENU',
  settingsReturn: 'MENU',
  settings: {
    das: 100, arr: 15, sdr: 20,
    keys: {
      moveLeft: 'ArrowLeft', moveRight: 'ArrowRight', softDrop: 'ArrowDown',
      hardDrop: 'Space', rotateCCW: 'ControlLeft', rotateCW: 'ArrowUp', hold: 'KeyC',
    },
    gridStyle: 'FULL', gridThickness: 1, gridColor: 'rgba(255, 255, 255, 0.1)', language: 'KR',
    effects: 'HIGH',
  },

  setStatus: (status) => set({ status }),
  openSettings: () => set(state => ({ settingsReturn: state.status, status: 'SETTINGS' })),
  closeSettings: () => set(state => ({ status: state.settingsReturn })),
  updateSettings: (newSettings) => set(state => ({ settings: { ...state.settings, ...newSettings } })),
}));
