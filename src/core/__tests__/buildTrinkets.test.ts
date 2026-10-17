import { describe, expect, it } from 'vitest';
import { TetrominoGenerator } from '../TetrominoGenerator';
import { TetrisEngine } from '../TetrisEngine';
import { GRID_WIDTH, TOTAL_HEIGHT } from '../constants';
import { trinketEffects } from '../items/effects';
import { TRINKET_BY_ID } from '../items/trinkets';

describe('가방에 블록 더 넣기 (긴 미노 교본)', () => {
  it('표준 가방은 일곱 종류가 한 번씩이다', () => {
    const gen = new TetrominoGenerator();
    const seen = Array.from({ length: 7 }, () => gen.getNextPiece());
    expect(new Set(seen).size).toBe(7);
  });

  it('더 넣기로 하면 그 블록이 가방마다 한 개 더 나온다', () => {
    const gen = new TetrominoGenerator();
    gen.setExtra('I');
    // 이미 만들어 둔 가방 두 개를 흘려보낸 뒤부터 센다
    for (let i = 0; i < 14; i++) gen.getNextPiece();
    let iCount = 0;
    const draws = 80;
    for (let i = 0; i < draws; i++) if (gen.getNextPiece() === 'I') iCount += 1;
    // 여덟 개 중 두 개가 I다. 표준(1/7)보다 확실히 잦다.
    expect(iCount / draws).toBeGreaterThan(1 / 7);
    expect(iCount / draws).toBeCloseTo(2 / 8, 1);
  });

  it('다시 끄면 표준 가방으로 돌아간다', () => {
    const gen = new TetrominoGenerator();
    gen.setExtra('I');
    for (let i = 0; i < 20; i++) gen.getNextPiece();
    gen.setExtra(null);
    // 이미 만들어 둔 가방에는 아직 더 넣은 블록이 남아 있다. 그 가방들을 모두 흘려보낸다.
    for (let i = 0; i < 32; i++) gen.getNextPiece();
    // 가방 경계와 창이 어긋날 수 있으니 길게 뽑아 비율로 본다
    let iCount = 0;
    const draws = 700;
    for (let i = 0; i < draws; i++) if (gen.getNextPiece() === 'I') iCount += 1;
    expect(iCount / draws).toBeCloseTo(1 / 7, 2);
  });
});

describe('쌓인 높이 (산악 측연선)', () => {
  it('빈 판은 0이다', () => {
    expect(new TetrisEngine().stackHeight()).toBe(0);
  });

  it('맨 아래 한 칸만 있으면 1이다', () => {
    const engine = new TetrisEngine();
    engine.grid[TOTAL_HEIGHT - 1][0] = { kind: 'I', color: '#fff', placedAt: 0 };
    expect(engine.stackHeight()).toBe(1);
  });

  it('가장 높은 칸까지의 줄 수를 센다', () => {
    const engine = new TetrisEngine();
    engine.grid[TOTAL_HEIGHT - 10][GRID_WIDTH - 1] = { kind: 'O', color: '#fff', placedAt: 0 };
    expect(engine.stackHeight()).toBe(10);
  });
});

describe('시작 빌드 장신구', () => {
  it('세 가지 모두 목록에 있다', () => {
    for (const id of ['longbar_manual', 'loop_chart', 'mountain_line']) {
      expect(TRINKET_BY_ID[id]).toBeTruthy();
    }
  });

  it('긴 미노 교본은 가방에 I를 더한다', () => {
    expect(trinketEffects(['longbar_manual']).bagExtra).toBe('I');
  });

  it('퍼클 루프 도해는 퍼펙트 충전을 켠다', () => {
    expect(trinketEffects(['loop_chart']).perfectCharge).toBe(true);
    expect(trinketEffects([]).perfectCharge).toBe(false);
  });

  it('산악 측연선은 10줄부터 데미지를 올린다', () => {
    const fx = trinketEffects(['mountain_line']);
    expect(fx.highStackRows).toBe(10);
    expect(fx.highStackMult).toBeCloseTo(1.3, 5);
    expect(trinketEffects([]).highStackMult).toBe(1);
  });
});
