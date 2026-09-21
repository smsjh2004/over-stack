import { BUFFER_HEIGHT } from '../constants';
import type { Cell } from '../TetrisEngine';

/** 천장까지 이만큼 남으면 위험 표시를 켠다 */
export const DANGER_ROWS = 6;

/** 고정된 블록이 천장 가까이 쌓였는가. 조작 중인 블록과 고스트는 세지 않는다. */
export const isDangerStack = (grid: Cell[][]) => {
  const top = grid.findIndex(row => row.some(cell => cell !== null));
  return top >= 0 && top < BUFFER_HEIGHT + DANGER_ROWS;
};
