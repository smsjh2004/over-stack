import type { ClearInfo } from '../TetrisEngine';
import {
  BASE_EFFECT, FAMILY_FOR_KIND, PERFECT_CLEAR_BONUS, familyBonus, multiDamage, singleDamage, tspinDamage,
  type BaseLevels, type ClearKind, type Levels,
} from './upgrades';

/**
 * 줄 데미지는 기본 강화 레벨별 표(BASE_DAMAGE)에서 바로 가져온다.
 * 강화가 없으면 어떤 공격도 약하다: 싱글 0, 더블 1, 트리플 2, 테트리스 4.
 */
export const DAMAGE = {
  SINGLE_COMBO_MIN: 3,
  SINGLE_COMBO_DAMAGE: 2,
  /** 콤보 1당 +10% */
  COMBO_RATE: 0.1,
  /** 백투백: 테트리스·T-스핀이 이어질 때 줄 데미지에 곱해지는 보너스 (+50%) */
  BACK_TO_BACK_RATE: 0.5,
};

/** 퍼펙트 클리어 보너스 데미지. 완전한 각인 같은 장신구가 더 올린다. */
export const perfectBonus = (extra = 0) => PERFECT_CLEAR_BONUS + extra;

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
    return tspinDamage(base?.TSPIN)[Math.min(lines, 3) - 1];
  }
  if (lines === 1) {
    const single = singleDamage(base?.SINGLE);
    return combo >= DAMAGE.SINGLE_COMBO_MIN ? Math.max(single, DAMAGE.SINGLE_COMBO_DAMAGE) : single;
  }
  return multiDamage(base?.MULTI)[Math.min(lines, 4) - 2];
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
  /** 장신구가 공격 종류마다 더해 주는 데미지 */
  flat?: Record<ClearKind, number>;
  /** 장신구가 더해 주는 콤보 1당 비율 */
  comboBonus?: number;
  /** 장신구가 더해 주는 퍼펙트 클리어 보너스 */
  perfectBonus?: number;
  /** 퍼펙트 클리어로 지웠을 때 곱하는 값 */
  perfectMult?: number;
};

export const calcDamage = (info: ClearInfo, levels: Levels, opts: DamageOptions = {}): number => {
  if (info.lines === 0) return 0;
  const tspin = (info.isTSpin && !info.isTSpinMini) || !!opts.forceTSpinLines;
  const lines = opts.forceTSpinLines ?? info.lines;
  const base = lineBase(lines, tspin, info.combo, opts.base);
  if (opts.tArmor && !tspin) return 0;
  // 갑옷: 싱글·더블은 계열 보너스까지 모두 막힌다
  if (opts.armor && !tspin && info.lines < 3) return 0;
  const perfect = info.isPerfectClear ? perfectBonus(opts.perfectBonus) : 0;
  // 퍼펙트 클리어로 지우면 그 한 방 전체가 세진다
  const perfectMult = info.isPerfectClear ? (opts.perfectMult ?? 1) : 1;
  const kind = clearKindOf(lines, tspin);
  const raw = base + familyDamage(levels, kind) + (opts.flat?.[kind] ?? 0) + perfect;
  const comboRate = DAMAGE.COMBO_RATE + (opts.base?.COMBO ?? 0) * BASE_EFFECT.COMBO_PER_LEVEL + (opts.comboBonus ?? 0);
  const combo = 1 + Math.max(0, info.combo) * comboRate;
  const b2b = info.backToBack ? 1 + DAMAGE.BACK_TO_BACK_RATE : 1;
  return Math.round(raw * combo * b2b * perfectMult * (opts.multiplier ?? 1));
};
