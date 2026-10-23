import { describe, expect, it } from 'vitest';
import { TetrisEngine } from '../TetrisEngine';
import { GRID_WIDTH, TETROMINOS, TOTAL_HEIGHT } from '../constants';
import type { Piece } from '../constants';

/** 한 줄을 채운다. 비워 둘 칸을 gap으로 지정한다. */
const fillRow = (engine: TetrisEngine, y: number, gap: number[] = []) => {
  for (let x = 0; x < GRID_WIDTH; x++) {
    if (gap.includes(x)) continue;
    engine.grid[y][x] = { kind: 'I', color: '#fff', placedAt: 0 };
  }
};

/** 원하는 자리에 놓을 블록 하나 */
const pieceAt = (type: 'I' | 'O' | 'T', x: number, y: number): Piece => ({
  type,
  shape: TETROMINOS[type].shape.map(row => [...row]),
  pos: { x, y },
  color: TETROMINOS[type].color,
  rotation: 0,
});

describe('lockPiece', () => {
  it('채운 줄을 지우고 콤보를 올린다', () => {
    const engine = new TetrisEngine();
    const y = TOTAL_HEIGHT - 1;
    fillRow(engine, y, [0, 1]);
    const info = engine.lockPiece(pieceAt('O', 0, y - 1));
    expect(info.lines).toBe(1);
    expect(info.combo).toBe(0);
    expect(engine.grid[y].every(cell => cell === null)).toBe(false);
  });

  it('줄을 못 지우면 콤보가 끊긴다', () => {
    const engine = new TetrisEngine();
    engine.lockPiece(pieceAt('O', 0, TOTAL_HEIGHT - 2));
    expect(engine.combo).toBe(-1);
  });

  it('판을 비우면 퍼펙트 클리어다', () => {
    const engine = new TetrisEngine();
    const y = TOTAL_HEIGHT - 1;
    fillRow(engine, y, [0, 1]);
    fillRow(engine, y - 1, [0, 1]);
    const info = engine.lockPiece(pieceAt('O', 0, y - 1));
    expect(info.lines).toBe(2);
    expect(info.isPerfectClear).toBe(true);
  });

  it('네 줄을 한 번에 지운다', () => {
    const engine = new TetrisEngine();
    for (let i = 0; i < 4; i++) fillRow(engine, TOTAL_HEIGHT - 1 - i, [9]);
    const vertical = pieceAt('I', 7, TOTAL_HEIGHT - 4);
    vertical.shape = [[0, 0, 1, 0], [0, 0, 1, 0], [0, 0, 1, 0], [0, 0, 1, 0]];
    const info = engine.lockPiece(vertical);
    expect(info.lines).toBe(4);
  });
});

describe('백투백', () => {
  /** 오른쪽 끝 열만 비운 네 줄을 깔고 세로 I로 지운다 */
  const tetris = (engine: TetrisEngine) => {
    for (let i = 0; i < 4; i++) fillRow(engine, TOTAL_HEIGHT - 1 - i, [9]);
    const vertical = pieceAt('I', 7, TOTAL_HEIGHT - 4);
    vertical.shape = [[0, 0, 1, 0], [0, 0, 1, 0], [0, 0, 1, 0], [0, 0, 1, 0]];
    return engine.lockPiece(vertical);
  };
  const single = (engine: TetrisEngine) => {
    const y = TOTAL_HEIGHT - 1;
    fillRow(engine, y, [0, 1]);
    return engine.lockPiece(pieceAt('O', 0, y - 1));
  };

  it('첫 테트리스는 백투백이 아니고, 이어지는 테트리스부터 백투백이다', () => {
    const engine = new TetrisEngine();
    expect(tetris(engine).backToBack).toBe(false);
    expect(engine.backToBack).toBe(true);
    expect(tetris(engine).backToBack).toBe(true);
  });

  it('쉬운 클리어가 끼면 끊긴다', () => {
    const engine = new TetrisEngine();
    tetris(engine);
    single(engine);
    expect(engine.backToBack).toBe(false);
    expect(tetris(engine).backToBack).toBe(false);
  });

  it('줄을 못 지운 블록은 백투백을 건드리지 않는다', () => {
    const engine = new TetrisEngine();
    tetris(engine);
    engine.lockPiece(pieceAt('O', 0, TOTAL_HEIGHT - 2));
    expect(engine.backToBack).toBe(true);
    expect(tetris(engine).backToBack).toBe(true);
  });

  it('T-스핀도 어려운 클리어로 이어진다', () => {
    const engine = new TetrisEngine();
    tetris(engine);
    engine.checkTSpin = () => ({ isTSpin: true, isMini: false });
    const y = TOTAL_HEIGHT - 1;
    fillRow(engine, y, [3, 4, 5]);
    const t = pieceAt('T', 3, y - 1);
    t.shape = [[0, 0, 0], [1, 1, 1], [0, 0, 0]];
    expect(engine.lockPiece(t).backToBack).toBe(true);
  });

  it('천장 충돌로 판을 비우면 끊긴다', () => {
    const engine = new TetrisEngine();
    tetris(engine);
    engine.clearTopHalf();
    expect(engine.backToBack).toBe(false);
  });
});

describe('addGarbage', () => {
  it('방해줄은 아래에서 올라오고 구멍이 하나 있다', () => {
    const engine = new TetrisEngine();
    engine.addGarbage(2);
    for (const y of [TOTAL_HEIGHT - 1, TOTAL_HEIGHT - 2]) {
      const holes = engine.grid[y].filter(cell => cell === null).length;
      expect(holes).toBe(1);
    }
  });

  it('쌓여 있던 블록이 그만큼 밀려 올라간다', () => {
    const engine = new TetrisEngine();
    engine.grid[TOTAL_HEIGHT - 1][0] = { kind: 'T', color: '#fff', placedAt: 0 };
    engine.addGarbage(1);
    expect(engine.grid[TOTAL_HEIGHT - 2][0]?.kind).toBe('T');
  });
});

describe('hold', () => {
  it('처음 홀드하면 빈 칸에 넣고 아무것도 돌려주지 않는다', () => {
    const engine = new TetrisEngine();
    expect(engine.hold('T')).toBeNull();
    expect(engine.holdPiece).toBe('T');
  });

  it('두 번째 홀드는 들어 있던 블록을 돌려준다', () => {
    const engine = new TetrisEngine();
    engine.hold('T');
    engine.spawnPiece(undefined, true);
    expect(engine.hold('I')).toBe('T');
    expect(engine.holdPiece).toBe('I');
  });

  it('같은 블록에서 두 번 연달아 홀드할 수 없다', () => {
    const engine = new TetrisEngine();
    engine.hold('T');
    expect(engine.canHold).toBe(false);
  });

  it('저주 미노도 홀드할 수 있다', () => {
    const engine = new TetrisEngine();
    expect(engine.hold('CURSE')).toBeNull();
    expect(engine.holdPiece).toBe('CURSE');
  });
});

describe('7-bag', () => {
  it('일곱 블록이 한 번씩 나온 뒤 다음 가방이 시작된다', () => {
    const engine = new TetrisEngine();
    const seen: string[] = [];
    for (let i = 0; i < 7; i++) seen.push(engine.spawnPiece(undefined, true).type);
    expect(new Set(seen).size).toBe(7);
  });
});

describe('removeBottomRows', () => {
  it('맨 아래 줄을 지우고 위를 내린다 (드릴)', () => {
    const engine = new TetrisEngine();
    fillRow(engine, TOTAL_HEIGHT - 1);
    engine.grid[TOTAL_HEIGHT - 2][0] = { kind: 'T', color: '#fff', placedAt: 0 };
    engine.removeBottomRows(1);
    expect(engine.grid[TOTAL_HEIGHT - 1][0]?.kind).toBe('T');
  });
});
