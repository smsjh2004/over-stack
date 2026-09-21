import type { ClearInfo } from '../TetrisEngine';
import {
  BASE_DAMAGE, BASE_EFFECT, FAMILY_FOR_KIND, baseLv, familyBonus,
  type BaseLevels, type ClearKind, type Levels,
} from './upgrades';

/**
 * 줄 데미지는 기본 강화 레벨별 표(BASE_DAMAGE)에서 바로 가져온다.
 * 강화가 없으면 어떤 공격도 약하다: 싱글 0, 더블 1, 트리플 2, 테트리스 4.
 */
export const DAMAGE = {
  SINGLE_COMBO_MIN: 3,
  SINGLE_COMBO_DAMAGE: 2,
  PERFECT_CLEAR: 10,
  /** 콤보 1당 +10% */
  COMBO_RATE: 0.1,
};

/** 방해줄 1줄을 상쇄하는 데 드는 데미지 (기본 데미지 하향에 맞춰 10에서 2로) */
export const DAMAGE_PER_GARBAGE_LINE = 2;

export const TOP_OUT_DAMAGE_RATIO = 0.25;

/** 지운 줄 수와 T-스핀 여부로 공격 종류를 정한다 */
export const clearKindOf = (lines: number, tspin: boolean): ClearKind => {
  if (tspin) return 'TSPIN';
  if (lines <= 1) return 'SINGLE';
  if (lines === 2) return 'DOUBLE';
  if (lines === 3) return 'TRIPLE';
  return 'TETRIS';
};

/** 공격 종류를 맡은 계열이 더해 주는 데미지 */
export const familyDamage = (levels: Levels, kind: ClearKind) => familyBonus(levels[FAMILY_FOR_KIND[kind]]);

/** 기본 강화를 반영한 줄 제거 기본 데미지 (계열 보너스·콤보 제외) */
export const lineBase = (lines: number, tspin: boolean, combo: number, base?: BaseLevels): number => {
  if (tspin) {
    return BASE_DAMAGE.TSPIN[baseLv(base?.TSPIN)][Math.min(lines, 3) - 1];
  }
  if (lines === 1) {
    const single = BASE_DAMAGE.SINGLE[baseLv(base?.SINGLE)];
    return combo >= DAMAGE.SINGLE_COMBO_MIN ? Math.max(single, DAMAGE.SINGLE_COMBO_DAMAGE) : single;
  }
  return BASE_DAMAGE.MULTI[baseLv(base?.MULTI)][Math.min(lines, 4) - 2];
};

export type DamageOptions = {
  armor?: boolean;
  /** 기본 강화 레벨 */
  base?: BaseLevels;
  /** 스킬 등으로 곱해지는 최종 배수 */
  multiplier?: number;
  /** T갑옷: T-스핀이 아니면 줄 데미지 0 */
  tArmor?: boolean;
/** 시공 2·3차 전직: 정지 중에는 모든 공격이 이 줄 수의 T-스핀 데미지로 들어간다 */
  forceTSpinLines?: 2 | 3;
};

export const calcDamage = (info: ClearInfo, levels: Levels, opts: DamageOptions = {}): number => {
  if (info.lines === 0) return 0;
  const tspin = (info.isTSpin && !info.isTSpinMini) || !!opts.forceTSpinLines;
  const lines = opts.forceTSpinLines ?? info.lines;
  const base = lineBase(lines, tspin, info.combo, opts.base);
  if (opts.tArmor && !tspin) return 0;
  // 갑옷: 싱글·더블은 계열 보너스까지 모두 막힌다
  if (opts.armor && !tspin && info.lines < 3) return 0;
  const perfect = info.isPerfectClear ? DAMAGE.PERFECT_CLEAR : 0;
  const raw = base + familyDamage(levels, clearKindOf(lines, tspin)) + perfect;
  const comboRate = DAMAGE.COMBO_RATE + (opts.base?.COMBO ?? 0) * BASE_EFFECT.COMBO_PER_LEVEL;
  const combo = 1 + Math.max(0, info.combo) * comboRate;
  return Math.round(raw * combo * (opts.multiplier ?? 1));
};
