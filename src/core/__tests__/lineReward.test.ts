import { describe, expect, it } from 'vitest';
import { drawCards, tierOdds } from '../dungeon/lineReward';
import { TRINKETS } from '../items/trinkets';

const ctx = { ownedTrinkets: [] as string[] };

describe('tierOdds', () => {
  it('확률의 합은 1이다', () => {
    for (const lines of [1, 2, 3, 4]) {
      const sum = tierOdds(lines).reduce((a, b) => a + b, 0);
      expect(sum).toBeCloseTo(1, 5);
    }
  });

  it('줄을 많이 지울수록 3단계 확률이 오른다', () => {
    const top = [1, 2, 3, 4].map(n => tierOdds(n)[2]);
    for (let i = 1; i < top.length; i++) expect(top[i]).toBeGreaterThan(top[i - 1]);
  });

  it('5줄 이상은 4줄과 같게 다룬다', () => {
    expect(tierOdds(9)).toEqual(tierOdds(4));
  });
});

describe('drawCards', () => {
  it('언제나 세 장을 깐다', () => {
    for (const lines of [1, 2, 3, 4]) expect(drawCards(lines, ctx)).toHaveLength(3);
  });

  it('같은 카드가 두 장 깔리지 않는다', () => {
    for (let i = 0; i < 200; i++) {
      const keys = drawCards(3, ctx).map(c => `${c.kind}:${c.itemId ?? c.tier}`);
      expect(new Set(keys).size).toBe(3);
    }
  });

  it('이미 가진 장신구는 다시 깔지 않는다', () => {
    const owned = TRINKETS.map(t => t.id);
    for (let i = 0; i < 100; i++) {
      for (const card of drawCards(4, { ownedTrinkets: owned })) {
        expect(card.kind).not.toBe('TRINKET');
      }
    }
  });

  it('줄을 많이 지우면 높은 단계가 더 자주 깔린다', () => {
    const mean = (lines: number) => {
      let sum = 0;
      const runs = 400;
      for (let i = 0; i < runs; i++) sum += drawCards(lines, ctx).reduce((a, c) => a + c.tier, 0) / 3;
      return sum / runs;
    };
    expect(mean(4)).toBeGreaterThan(mean(1));
  });

  it('무료 강화권은 언제나 1장이다', () => {
    for (let i = 0; i < 300; i++) {
      for (const card of drawCards(4, ctx)) {
        if (card.kind === 'TICKET') expect(card.amount).toBe(1);
      }
    }
  });

  it('골드 카드에는 액수가, 장신구 카드에는 id가 붙는다', () => {
    for (let i = 0; i < 300; i++) {
      for (const card of drawCards(4, ctx)) {
        if (card.kind === 'GOLD' || card.kind === 'TICKET') expect(card.amount).toBeGreaterThan(0);
        if (card.kind === 'TRINKET') expect(card.itemId).toBeTruthy();
      }
    }
  });
});
