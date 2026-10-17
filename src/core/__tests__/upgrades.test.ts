import { describe, expect, it } from 'vitest';
import {
  BASE_MAX_LEVEL, BASE_SOFT_CAP, ENDLESS_BASE_MAX_LEVEL, MASTERY_LEVEL, MAX_LEVEL,
  baseCapForAct, baseUpgradeCost, familyBonus, maxLevelFor, recommendedLevelForAct, tierOf, upgradeCost,
} from '../battle/upgrades';

describe('upgradeCost', () => {
  it('문서에 적은 값과 같다', () => {
    expect([1, 2, 3, 4, 5, 6, 7].map(upgradeCost)).toEqual([50, 80, 110, 160, 210, 280, 350]);
  });

  it('레벨이 오를수록 증가폭도 커진다', () => {
    const steps = [2, 3, 4, 5, 6, 7, 8].map(lv => upgradeCost(lv) - upgradeCost(lv - 1));
    for (let i = 1; i < steps.length; i++) expect(steps[i]).toBeGreaterThanOrEqual(steps[i - 1]);
  });

  it('기본 강화 비용도 같은 식으로 오른다', () => {
    expect([1, 2, 3, 4, 5].map(baseUpgradeCost)).toEqual([40, 80, 120, 180, 240]);
  });
});

describe('강화 상한', () => {
  it('극의를 연 계열만 Lv20까지 간다', () => {
    expect(maxLevelFor('DRILL', null)).toBe(MAX_LEVEL);
    expect(maxLevelFor('DRILL', 'DRILL')).toBe(MASTERY_LEVEL);
    expect(maxLevelFor('CHRONO', 'DRILL')).toBe(MAX_LEVEL);
  });

  it('무한 모드는 모든 계열이 Lv20까지 간다', () => {
    expect(maxLevelFor('CHRONO', 'DRILL', true)).toBe(MASTERY_LEVEL);
  });

  it('기본 강화 상한은 4막에 열리고, 무한 모드에서 Lv30이 된다', () => {
    expect(baseCapForAct(3)).toBe(BASE_SOFT_CAP);
    expect(baseCapForAct(4)).toBe(BASE_MAX_LEVEL);
    expect(baseCapForAct(4, true)).toBe(ENDLESS_BASE_MAX_LEVEL);
    expect(baseCapForAct(3, true)).toBe(BASE_SOFT_CAP);
  });
});

describe('계열 보너스', () => {
  it('Lv9까지는 레벨당 +1, 그 뒤로는 +2다', () => {
    expect(familyBonus(0)).toBe(0);
    expect(familyBonus(9)).toBe(9);
    expect(familyBonus(10)).toBe(11);
    expect(familyBonus(20)).toBe(31);
  });

  it('전직 단계는 5레벨마다 오른다', () => {
    expect([0, 4, 5, 14, 15, 20].map(tierOf)).toEqual([0, 0, 1, 2, 3, 4]);
  });
});

describe('권장 강화 합계', () => {
  it('막이 오를수록 커진다', () => {
    const list = [1, 2, 3, 4, 5].map(recommendedLevelForAct);
    for (let i = 1; i < list.length; i++) expect(list[i]).toBeGreaterThan(list[i - 1]);
  });

  it('5막을 넘어서도 계속 오른다', () => {
    expect(recommendedLevelForAct(7)).toBeGreaterThan(recommendedLevelForAct(5));
  });
});
