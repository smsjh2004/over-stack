import { describe, expect, it } from 'vitest';
import { DIG_FREE_ROWS, TRIALS, rollTrialRewards, trialGoldBase, trialSpec } from '../battle/trial';
import { TetrisEngine } from '../TetrisEngine';
import { BUFFER_HEIGHT, GRID_HEIGHT, TOTAL_HEIGHT } from '../constants';

/** 같은 결과가 나오게 하는 가짜 주사위 */
const seeded = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 0x100000000;
};

describe('시련 종류', () => {
  it('폭탄 해체는 없다', () => {
    expect(TRIALS).toEqual(['DIG', 'SPRINT', 'PUZZLE']);
  });

  it('질주와 각인은 과제가 늘었다', () => {
    expect(trialSpec(1).sprintLines).toBe(15);
    expect(trialSpec(5).sprintLines).toBe(27);
    expect(trialSpec(1).puzzleGoal).toBe(3);
    expect(trialSpec(5).puzzleGoal).toBe(7);
  });
});

describe('발굴은 판이 거의 꽉 찬 채 시작한다', () => {
  it('보이는 판에 빈 줄이 두 줄만 남는다', () => {
    const engine = new TetrisEngine();
    const s = trialSpec(1);
    engine.seedDig(s.digRows, s.digTreasures, s.digDepth);
    const emptyVisible = engine.grid.slice(BUFFER_HEIGHT).filter(row => row.every(c => c === null)).length;
    expect(s.digRows).toBe(GRID_HEIGHT - DIG_FREE_ROWS);
    expect(emptyVisible).toBe(DIG_FREE_ROWS);
  });

  it('보물은 판 맨 아래 몇 줄 안에만 묻힌다', () => {
    for (let n = 0; n < 30; n++) {
      const engine = new TetrisEngine();
      const s = trialSpec(3);
      engine.seedDig(s.digRows, s.digTreasures, s.digDepth);
      let count = 0;
      engine.grid.forEach((row, y) => row.forEach(c => {
        if (!c?.treasure) return;
        count += 1;
        expect(y).toBeGreaterThanOrEqual(TOTAL_HEIGHT - s.digDepth);
        expect(y).toBeLessThan(TOTAL_HEIGHT);
      }));
      expect(count).toBe(s.digTreasures);
    }
  });
});

describe('시련 보상은 매번 다르게', () => {
  it('언제나 골드가 먼저 나오고, 액수는 기준의 70~130%다', () => {
    for (let i = 0; i < 200; i++) {
      const [gold] = rollTrialRewards(3, {}, seeded(i));
      expect(gold.kind).toBe('GOLD');
      if (gold.kind !== 'GOLD') continue;
      expect(gold.amount).toBeGreaterThanOrEqual(Math.floor(trialGoldBase(3) * 0.7));
      expect(gold.amount).toBeLessThanOrEqual(Math.ceil(trialGoldBase(3) * 1.3));
    }
  });

  it('덤은 2~3가지이고 같은 종류가 겹치지 않는다', () => {
    for (let i = 0; i < 200; i++) {
      const extras = rollTrialRewards(4, { cursed: true }, seeded(i)).slice(1);
      expect(extras.length).toBeGreaterThanOrEqual(2);
      expect(extras.length).toBeLessThanOrEqual(3);
      expect(new Set(extras.map(r => r.kind)).size).toBe(extras.length);
    }
  });

  it('여러 번 굴리면 일곱 가지가 모두 나온다', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 500; i++) rollTrialRewards(5, { cursed: true }, seeded(i)).forEach(r => seen.add(r.kind));
    expect([...seen].sort()).toEqual(['BLOCKS', 'CLEANSE', 'GOLD', 'HEAL', 'LARGE_BLOCK', 'MAX_HP', 'TICKET', 'TRINKET']);
  });

  it('저주가 없으면 정화가 나오지 않고, 1막에는 강화권이 없다', () => {
    for (let i = 0; i < 300; i++) {
      const kinds = rollTrialRewards(1, { cursed: false }, seeded(i)).map(r => r.kind);
      expect(kinds).not.toContain('CLEANSE');
      expect(kinds).not.toContain('TICKET');
    }
  });
});
