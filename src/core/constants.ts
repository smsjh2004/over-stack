import type { PieceKind, TetrominoType } from '../types/tetromino';

export type Piece = {
  type: PieceKind;
  shape: number[][];
  pos: { x: number; y: number };
  color: string;
  rotation: number; // 0, 1, 2, 3
};

export const TETROMINOS: Record<TetrominoType, { shape: number[][]; color: string }> = {
  I: { shape: [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]], color: '#3ec5d3' },
  J: { shape: [[1, 0, 0], [1, 1, 1], [0, 0, 0]], color: '#4f6fe3' },
  L: { shape: [[0, 0, 1], [1, 1, 1], [0, 0, 0]], color: '#f09a42' },
  O: { shape: [[1, 1], [1, 1]], color: '#eccb4a' },
  S: { shape: [[0, 1, 1], [1, 1, 0], [0, 0, 0]], color: '#5cc46d' },
  T: { shape: [[0, 1, 0], [1, 1, 1], [0, 0, 0]], color: '#a46ce0' },
  Z: { shape: [[1, 1, 0], [0, 1, 1], [0, 0, 0]], color: '#e65a60' },
};

/**
 * 저주 미노 (5칸). 모두 3x3 안에 들어가서 J/L/S/T/Z와 같은 SRS 킥 표를 쓴다.
 * F, P, T, U, V, W, X, Z 펜토미노.
 */
export const CURSE_SHAPES: number[][][] = [
  [[0, 1, 1], [1, 1, 0], [0, 1, 0]],
  [[1, 1, 0], [1, 1, 0], [1, 0, 0]],
  [[1, 1, 1], [0, 1, 0], [0, 1, 0]],
  [[1, 0, 1], [1, 1, 1], [0, 0, 0]],
  [[1, 0, 0], [1, 0, 0], [1, 1, 1]],
  [[1, 0, 0], [1, 1, 0], [0, 1, 1]],
  [[0, 1, 0], [1, 1, 1], [0, 1, 0]],
  [[1, 1, 0], [0, 1, 0], [0, 1, 1]],
];

export const CURSE_COLOR = '#7b3f8c';

// SRS Kick Tables (Standard for J, L, S, T, Z) - Y+ is DOWN
// Keys: "from-to"
export const SRS_KICKS: Record<string, { x: number; y: number }[]> = {
  '0-1': [{ x: 0, y: 0 }, { x: -1, y: 0 }, { x: -1, y: -1 }, { x: 0, y: 2 }, { x: -1, y: 2 }],
  '1-0': [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: -2 }, { x: 1, y: -2 }],
  '1-2': [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: -2 }, { x: 1, y: -2 }],
  '2-1': [{ x: 0, y: 0 }, { x: -1, y: 0 }, { x: -1, y: -1 }, { x: 0, y: 2 }, { x: -1, y: 2 }],
  '2-3': [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: -1 }, { x: 0, y: 2 }, { x: 1, y: 2 }],
  '3-2': [{ x: 0, y: 0 }, { x: -1, y: 0 }, { x: -1, y: 1 }, { x: 0, y: -2 }, { x: -1, y: -2 }],
  '3-0': [{ x: 0, y: 0 }, { x: -1, y: 0 }, { x: -1, y: 1 }, { x: 0, y: -2 }, { x: -1, y: -2 }],
  '0-3': [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: -1 }, { x: 0, y: 2 }, { x: 1, y: 2 }],
};

// SRS Kick Tables for I-Piece - Y+ is DOWN
export const SRS_KICKS_I: Record<string, { x: number; y: number }[]> = {
  '0-1': [{ x: 0, y: 0 }, { x: -2, y: 0 }, { x: 1, y: 0 }, { x: -2, y: 1 }, { x: 1, y: -2 }],
  '1-0': [{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: -1, y: 0 }, { x: 2, y: -1 }, { x: -1, y: 2 }],
  '1-2': [{ x: 0, y: 0 }, { x: -1, y: 0 }, { x: 2, y: 0 }, { x: -1, y: -2 }, { x: 2, y: 1 }],
  '2-1': [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: -2, y: 0 }, { x: 1, y: 2 }, { x: -2, y: -1 }],
  '2-3': [{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: -1, y: 0 }, { x: 2, y: -1 }, { x: -1, y: 2 }],
  '3-2': [{ x: 0, y: 0 }, { x: -2, y: 0 }, { x: 1, y: 0 }, { x: -2, y: 1 }, { x: 1, y: -2 }],
  '3-0': [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: -2, y: 0 }, { x: 1, y: 2 }, { x: -2, y: -1 }],
  '0-3': [{ x: 0, y: 0 }, { x: -1, y: 0 }, { x: 2, y: 0 }, { x: -1, y: -2 }, { x: 2, y: 1 }],
};

export const GRID_WIDTH = 10;
export const GRID_HEIGHT = 20;

/**
 * 보이는 줄 위에 있는 여유 줄. 블록은 여기까지 쌓일 수 있고, 새 블록도 여기서 나온다.
 * 여기가 막혀서 새 블록이 나오지 못하면 천장 충돌이다 (TETR.IO의 블록 아웃과 같다).
 */
export const BUFFER_HEIGHT = 2;

/** 실제 격자 높이 (버퍼 포함) */
export const TOTAL_HEIGHT = GRID_HEIGHT + BUFFER_HEIGHT;

export const ATTACK_VALUES = {
  SINGLE: 0,
  DOUBLE: 1,
  TRIPLE: 2,
  TETRIS: 4,
  TSS: 2,
  TSD: 4,
  TST: 6,
  PERFECT_CLEAR: 10,
};
