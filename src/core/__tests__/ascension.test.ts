import { describe, expect, it } from 'vitest';
import { MAX_ASCENSION, ascensionRules, clampAscension, describeAscension } from '../battle/ascension';
import { createEncounter } from '../battle/encounters';

/** 여러 번 만들어 평균 체력을 본다. 일반 적은 유형마다 체력 배수가 다르다. */
const meanHp = (kind: 'NORMAL' | 'ELITE' | 'BOSS', act: number, ascension: number) => {
  let sum = 0;
  for (let i = 0; i < 200; i++) sum += createEncounter(kind, act, { ascension }).maxHp;
  return sum / 200;
};

describe('난이도 단계 규칙', () => {
  it('단계는 0~10으로 맞춰진다', () => {
    expect(clampAscension(-3)).toBe(0);
    expect(clampAscension(99)).toBe(MAX_ASCENSION);
    expect(clampAscension(NaN)).toBe(0);
  });

  it('0단계는 기본값 그대로다', () => {
    const r = ascensionRules(0);
    expect(r.hpMul).toBe(1);
    expect(r.intervalMul).toBe(1);
    expect(r.extraLines).toBe(0);
    expect(r.topOutMul).toBe(1);
    expect(r.eliteMods).toBe(0);
    expect(r.bossMods).toBe(0);
  });

  it('단계가 오를수록 체력·공격·피해가 한 번도 줄지 않고 올라간다', () => {
    for (let n = 1; n <= MAX_ASCENSION; n++) {
      const a = ascensionRules(n - 1);
      const b = ascensionRules(n);
      expect(b.hpMul).toBeGreaterThan(a.hpMul);
      expect(b.topOutMul).toBeGreaterThan(a.topOutMul);
      expect(b.intervalMul).toBeLessThanOrEqual(a.intervalMul);
      expect(b.extraLines).toBeGreaterThanOrEqual(a.extraLines);
      expect(b.eliteMods).toBeGreaterThanOrEqual(a.eliteMods);
      expect(b.bossMods).toBeGreaterThanOrEqual(a.bossMods);
    }
  });

  it('엘리트 저주는 5단계, 저주 미노는 8단계부터다', () => {
    expect(ascensionRules(4).eliteMods).toBe(0);
    expect(ascensionRules(5).eliteMods).toBe(1);
    expect(ascensionRules(7).eliteHex).toBe(false);
    expect(ascensionRules(8).eliteHex).toBe(true);
    expect(ascensionRules(8).eliteMods).toBe(2);
  });

  it('모든 단계의 설명에 두 언어가 있다', () => {
    for (let n = 1; n <= MAX_ASCENSION; n++) {
      for (const line of describeAscension(n)) {
        expect(line.text.KR.length).toBeGreaterThan(0);
        expect(line.text.EN.length).toBeGreaterThan(0);
      }
    }
  });
});

describe('난이도 단계가 적에게 미치는 영향', () => {
  it('단계가 높을수록 일반 적 체력이 는다', () => {
    expect(meanHp('NORMAL', 3, 5)).toBeGreaterThan(meanHp('NORMAL', 3, 1));
    expect(meanHp('NORMAL', 3, 10)).toBeGreaterThan(meanHp('NORMAL', 3, 5));
  });

  it('보스 체력도 는다', () => {
    expect(createEncounter('BOSS', 2, { ascension: 10 }).maxHp)
      .toBeGreaterThan(createEncounter('BOSS', 2, { ascension: 0 }).maxHp);
  });

  it('단계가 높으면 공격이 더 잦고 무겁다', () => {
    const base = createEncounter('ELITE', 3, { ascension: 0 });
    const hard = createEncounter('ELITE', 3, { ascension: 10 });
    expect(hard.attackIntervalMs).toBeLessThan(base.attackIntervalMs);
    expect(hard.attackLines[0]).toBeGreaterThan(base.attackLines[0]);
    expect(hard.attackLines[1]).toBeGreaterThan(base.attackLines[1]);
  });

  it('난이도 모드가 아니면 엘리트 규칙은 하나다', () => {
    for (let act = 1; act <= 5; act++) {
      for (let i = 0; i < 20; i++) expect(createEncounter('ELITE', act).modifiers).toHaveLength(1);
    }
  });

  it('4단계까지는 엘리트 규칙이 하나, 5단계부터 둘이다', () => {
    for (let i = 0; i < 30; i++) {
      expect(createEncounter('ELITE', 3, { ascension: 4 }).modifiers).toHaveLength(1);
      expect(createEncounter('ELITE', 3, { ascension: 5 }).modifiers).toHaveLength(2);
    }
  });

  it('8단계 엘리트는 저주 미노(주술사)까지 가진다', () => {
    for (let i = 0; i < 30; i++) {
      const mods = createEncounter('ELITE', 1, { ascension: 8 }).modifiers;
      expect(mods).toContain('HEX');
      expect(new Set(mods).size).toBe(mods.length);
    }
  });

  it('6단계부터 보스가 규칙을 더 받는다', () => {
    const plain = createEncounter('BOSS', 5, { ascension: 0 }).modifiers.length;
    expect(createEncounter('BOSS', 5, { ascension: 6 }).modifiers.length).toBeGreaterThanOrEqual(plain);
    for (let i = 0; i < 30; i++) {
      const base = createEncounter('BOSS', 1, { ascension: 0 }).modifiers.length;
      expect(createEncounter('BOSS', 1, { ascension: 10 }).modifiers.length).toBeGreaterThan(base);
    }
  });
});
