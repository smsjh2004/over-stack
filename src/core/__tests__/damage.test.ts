import { describe, expect, it } from 'vitest';
import { calcDamage, clearKindOf, lineBase, perfectBonus } from '../battle/damage';
import { emptyBaseLevels, emptyLevels, familyBonus } from '../battle/upgrades';
import type { ClearInfo } from '../TetrisEngine';

/** 테스트용 줄 제거 정보. 필요한 값만 덮어쓴다. */
const info = (over: Partial<ClearInfo> = {}): ClearInfo => ({
  lines: 1, treasures: 0, rows: [21],
  isTSpin: false, isTSpinMini: false, isPerfectClear: false,
  combo: 0, backToBack: false, pieceType: 'T', kinds: {},
  ...over,
});

describe('clearKindOf', () => {
  it('지운 줄 수로 공격 종류를 정한다', () => {
    expect(clearKindOf(1, false)).toBe('SINGLE');
    expect(clearKindOf(2, false)).toBe('DOUBLE');
    expect(clearKindOf(3, false)).toBe('TRIPLE');
    expect(clearKindOf(4, false)).toBe('TETRIS');
  });

  it('T-스핀이면 줄 수와 상관없이 T-스핀이다', () => {
    expect(clearKindOf(1, true)).toBe('TSPIN');
    expect(clearKindOf(4, true)).toBe('TSPIN');
  });
});

describe('lineBase', () => {
  it('강화가 없으면 싱글은 0, 테트리스는 4다', () => {
    expect(lineBase(1, false, 0)).toBe(0);
    expect(lineBase(4, false, 0)).toBe(4);
  });

  it('콤보 3 이상이면 싱글에 최소 데미지가 붙는다', () => {
    expect(lineBase(1, false, 3)).toBe(2);
  });

  it('기본 강화를 올리면 데미지가 늘어난다', () => {
    const base = { ...emptyBaseLevels(), MULTI: 5 };
    expect(lineBase(2, false, 0, base)).toBeGreaterThan(lineBase(2, false, 0));
  });
});

describe('calcDamage 백투백', () => {
  it('백투백이면 데미지가 50% 늘고, 아니면 그대로다', () => {
    const levels = { ...emptyLevels(), DRILL: 5 };
    const plain = calcDamage(info({ lines: 4 }), levels);
    const b2b = calcDamage(info({ lines: 4, backToBack: true }), levels);
    expect(b2b).toBe(Math.round(plain * 1.5));
    expect(b2b).toBeGreaterThan(plain);
  });

  it('갑옷에 막힌 공격은 백투백이어도 0이다', () => {
    expect(calcDamage(info({ lines: 1, backToBack: true }), emptyLevels(), { armor: true })).toBe(0);
  });
});

describe('calcDamage', () => {
  it('갑옷은 싱글과 더블만 막는다', () => {
    const levels = { ...emptyLevels(), BERSERK: 5, GUARD: 5, DRILL: 5 };
    expect(calcDamage(info({ lines: 1 }), levels, { armor: true })).toBe(0);
    expect(calcDamage(info({ lines: 2 }), levels, { armor: true })).toBe(0);
    expect(calcDamage(info({ lines: 4 }), levels, { armor: true })).toBeGreaterThan(0);
  });

  it('T갑옷은 T-스핀이 아닌 공격만 막는다', () => {
    const levels = { ...emptyLevels(), CHRONO: 5, DRILL: 5 };
    expect(calcDamage(info({ lines: 4 }), levels, { tArmor: true })).toBe(0);
    expect(calcDamage(info({ lines: 2, isTSpin: true }), levels, { tArmor: true })).toBeGreaterThan(0);
  });

  it('계열 강화가 그 종류의 공격을 올린다', () => {
    const plain = calcDamage(info({ lines: 4 }), emptyLevels());
    const geared = calcDamage(info({ lines: 4 }), { ...emptyLevels(), DRILL: 5 });
    expect(geared - plain).toBe(familyBonus(5));
  });

  it('콤보가 쌓이면 데미지가 늘어난다', () => {
    const none = calcDamage(info({ lines: 2 }), { ...emptyLevels(), GUARD: 5 });
    const combo = calcDamage(info({ lines: 2, combo: 5 }), { ...emptyLevels(), GUARD: 5 });
    expect(combo).toBeGreaterThan(none);
  });

  it('퍼펙트 클리어는 보너스를 더한다', () => {
    const normal = calcDamage(info({ lines: 4 }), emptyLevels());
    const perfect = calcDamage(info({ lines: 4, isPerfectClear: true }), emptyLevels());
    expect(perfect - normal).toBe(perfectBonus());
  });

  it('장신구가 더하는 고정 데미지가 들어간다', () => {
    const flat = { SINGLE: 3, DOUBLE: 0, TRIPLE: 0, TETRIS: 0, TSPIN: 0 };
    const plain = calcDamage(info({ lines: 1 }), emptyLevels());
    expect(calcDamage(info({ lines: 1 }), emptyLevels(), { flat }) - plain).toBe(3);
  });

  it('줄을 못 지우면 데미지가 없다', () => {
    expect(calcDamage(info({ lines: 0 }), { ...emptyLevels(), DRILL: 10 })).toBe(0);
  });
});
