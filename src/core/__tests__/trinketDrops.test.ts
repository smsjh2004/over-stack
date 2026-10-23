import { describe, expect, it } from 'vitest';
import { TRINKET_RARITY_WEIGHTS, rollTrinketChoices, trinketRarityWeights } from '../items/trinketDrops';
import { TRINKETS, TRINKET_BY_ID } from '../items/trinkets';
import type { Rarity } from '../../types/dungeon';

describe('장신구 후보는 막에 맞춘 등급으로 뽑힌다', () => {
  it('서로 다른 후보 셋을 주고, 이미 가진 것은 빼고 뽑는다', () => {
    const owned = TRINKETS.slice(0, 20).map(t => t.id);
    for (let i = 0; i < 100; i++) {
      const ids = rollTrinketChoices(owned, 3);
      expect(ids).toHaveLength(3);
      expect(new Set(ids).size).toBe(3);
      for (const id of ids) expect(owned).not.toContain(id);
    }
  });

  it('남은 장신구가 모자라면 남은 것만 준다', () => {
    const owned = TRINKETS.slice(1).map(t => t.id);
    expect(rollTrinketChoices(owned, 1)).toEqual([TRINKETS[0].id]);
    expect(rollTrinketChoices(TRINKETS.map(t => t.id), 1)).toEqual([]);
  });

  it('막이 깊을수록 전설 비중이 커지고, 5막 뒤로는 그대로다', () => {
    const legendary = TRINKET_RARITY_WEIGHTS.map(w => w.LEGENDARY);
    for (let i = 1; i < legendary.length; i++) expect(legendary[i]).toBeGreaterThan(legendary[i - 1]);
    expect(trinketRarityWeights(9)).toBe(TRINKET_RARITY_WEIGHTS[TRINKET_RARITY_WEIGHTS.length - 1]);
  });

  it('1막 첫 후보에서 전설은 드물다', () => {
    const counts: Record<Rarity, number> = { COMMON: 0, RARE: 0, EPIC: 0, LEGENDARY: 0 };
    const n = 4000;
    let seed = 7;
    const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 0x100000000; };
    for (let i = 0; i < n; i++) counts[TRINKET_BY_ID[rollTrinketChoices([], 1, 1, rand)[0]].rarity] += 1;
    expect(counts.LEGENDARY / n).toBeLessThan(0.05);
    expect(counts.COMMON / n).toBeGreaterThan(0.4);
  });
});
