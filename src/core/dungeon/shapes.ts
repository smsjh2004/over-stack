export type Pt = { x: number; y: number };

export type ShapeId =
  | 'I' | 'J' | 'L' | 'O' | 'S' | 'T' | 'Z'
  | 'MONO' | 'DOMINO' | 'TRI_I' | 'TRI_L'
  | 'PENTA_P' | 'PENTA_X' | 'PENTA_U';

const p = (x: number, y: number): Pt => ({ x, y });

/** 개척 타일 모양. 셀 순서는 회전해도 유지되어 방 아이콘 위치(index)를 보존한다. */
export const SHAPES: Record<ShapeId, { cells: Pt[]; color: string }> = {
  I: { cells: [p(0, 0), p(1, 0), p(2, 0), p(3, 0)], color: '#3b7a7c' },
  J: { cells: [p(0, 0), p(0, 1), p(1, 1), p(2, 1)], color: '#4b5a92' },
  L: { cells: [p(2, 0), p(0, 1), p(1, 1), p(2, 1)], color: '#a8693a' },
  O: { cells: [p(0, 0), p(1, 0), p(0, 1), p(1, 1)], color: '#a58a3c' },
  S: { cells: [p(1, 0), p(2, 0), p(0, 1), p(1, 1)], color: '#4f7c4a' },
  T: { cells: [p(1, 0), p(0, 1), p(1, 1), p(2, 1)], color: '#77548f' },
  Z: { cells: [p(0, 0), p(1, 0), p(1, 1), p(2, 1)], color: '#9a4540' },
  MONO: { cells: [p(0, 0)], color: '#6a5a4c' },
  DOMINO: { cells: [p(0, 0), p(1, 0)], color: '#6a5a4c' },
  TRI_I: { cells: [p(0, 0), p(1, 0), p(2, 0)], color: '#6a5a4c' },
  TRI_L: { cells: [p(0, 0), p(0, 1), p(1, 1)], color: '#6a5a4c' },
  PENTA_P: { cells: [p(0, 0), p(1, 0), p(0, 1), p(1, 1), p(0, 2)], color: '#8f5674' },
  PENTA_X: { cells: [p(1, 0), p(0, 1), p(1, 1), p(2, 1), p(1, 2)], color: '#8f5674' },
  PENTA_U: { cells: [p(0, 0), p(2, 0), p(0, 1), p(1, 1), p(2, 1)], color: '#8f5674' },
};

export const TETROMINO_SHAPES: ShapeId[] = ['I', 'J', 'L', 'O', 'S', 'T', 'Z'];
export const FILLER_SHAPES: ShapeId[] = ['MONO', 'DOMINO', 'TRI_I', 'TRI_L'];
export const PENTA_SHAPES: ShapeId[] = ['PENTA_P', 'PENTA_X', 'PENTA_U'];

/** 시계 방향으로 times번 회전한 뒤 좌상단 기준으로 정규화한다. */
export const rotateCells = (cells: Pt[], times: number): Pt[] => {
  let out = cells;
  for (let i = 0; i < ((times % 4) + 4) % 4; i++) {
    out = out.map(c => p(-c.y, c.x));
  }
  const minX = Math.min(...out.map(c => c.x));
  const minY = Math.min(...out.map(c => c.y));
  return out.map(c => p(c.x - minX, c.y - minY));
};

export const shapeSize = (cells: Pt[]) => ({
  w: Math.max(...cells.map(c => c.x)) + 1,
  h: Math.max(...cells.map(c => c.y)) + 1,
});
