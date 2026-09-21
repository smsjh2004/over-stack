import { familyDamage, lineBase } from './damage';
import {
  BASE_EFFECT, CLEAR_KIND_NAME, FAMILY_BONUS_OF, FAMILY_FOR_KIND, familyBonus,
} from './upgrades';
import type { BaseLevels, BaseStat, ClearKind, Family, Levels } from './upgrades';
import { DAMAGE } from './damage';

type L = { KR: string; EN: string };

/** 강화 창에 보여주는 한 줄: 지금 데미지와 다음 레벨 데미지 */
export type DamagePreview = { label: L; now: string; next: string };

/** 그 공격에 쓰는 줄 수 (T-스핀은 1~3줄을 모두 본다) */
const LINES_OF: Record<ClearKind, number[]> = {
  SINGLE: [1], DOUBLE: [2], TRIPLE: [3], TETRIS: [4], TSPIN: [1, 2, 3],
};

const TSPIN_LABEL: L[] = [
  { KR: 'T-스핀 싱글', EN: 'T-Spin single' },
  { KR: 'T-스핀 더블', EN: 'T-Spin double' },
  { KR: 'T-스핀 트리플', EN: 'T-Spin triple' },
];

/** 지금 강화 기준으로 그 공격이 주는 기본 데미지 (콤보 배수 제외) */
export const clearDamage = (levels: Levels, base: BaseLevels, kind: ClearKind, lines: number) =>
  lineBase(lines, kind === 'TSPIN', 0, base) + familyDamage(levels, kind);

const rowsFor = (kind: ClearKind, now: (lines: number) => number, next: (lines: number) => number): DamagePreview[] =>
  LINES_OF[kind].map((lines, i) => ({
    label: kind === 'TSPIN' ? TSPIN_LABEL[i] : CLEAR_KIND_NAME[kind],
    now: String(now(lines)),
    next: String(next(lines)),
  }));

/** 계열 강화 카드: 그 계열이 맡은 공격의 지금 값과 다음 레벨 값 */
export const familyPreview = (family: Family, levels: Levels, base: BaseLevels): DamagePreview[] => {
  const kind = FAMILY_BONUS_OF[family];
  const level = levels[family];
  const gain = familyBonus(level + 1) - familyBonus(level);
  return rowsFor(kind,
    lines => clearDamage(levels, base, kind, lines),
    lines => clearDamage(levels, base, kind, lines) + gain);
};

/** 기본 강화 카드: 그 강화가 올려 주는 공격들의 지금 값과 다음 레벨 값 */
export const basePreview = (stat: BaseStat, levels: Levels, base: BaseLevels): DamagePreview[] => {
  if (stat === 'COMBO') {
    const rate = (lv: number) => Math.round((DAMAGE.COMBO_RATE + lv * BASE_EFFECT.COMBO_PER_LEVEL) * 100);
    return [{
      label: { KR: '콤보당 데미지', EN: 'Per combo' },
      now: `+${rate(base.COMBO)}%`,
      next: `+${rate(base.COMBO + 1)}%`,
    }];
  }
  const kinds: ClearKind[] = stat === 'SINGLE' ? ['SINGLE'] : stat === 'TSPIN' ? ['TSPIN'] : ['DOUBLE', 'TRIPLE', 'TETRIS'];
  const nextBase: BaseLevels = { ...base, [stat]: base[stat] + 1 };
  return kinds.flatMap(kind => rowsFor(kind,
    lines => clearDamage(levels, base, kind, lines),
    lines => clearDamage(levels, nextBase, kind, lines)));
};

/** 그 공격을 맡은 계열 이름 */
export const familyOfKind = (kind: ClearKind): Family => FAMILY_FOR_KIND[kind];
