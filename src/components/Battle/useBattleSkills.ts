import { useCallback, useEffect, useRef, useState } from 'react';
import type { ClearInfo, KindCounts } from '../../core/TetrisEngine';
import { DAMAGE, DAMAGE_PER_GARBAGE_LINE, calcDamage, clearKindOf, familyDamage, lineBase } from '../../core/battle/damage';
import {
  FAMILIES, FAMILY_FOR_KIND, FAMILY_META, FAMILY_OF, isPlacementCharge, skillCharge, tierOf,
} from '../../core/battle/upgrades';
import type { BaseLevels, Family, Levels } from '../../core/battle/upgrades';
import type { Language } from '../../types/game';
import { TOTAL_HEIGHT } from '../../core/constants';

/** 스킬 수치 (기획안 3-4). 인덱스는 전직 단계 1~3 */
const DRILL_ROWS = [0, 4, 8, TOTAL_HEIGHT, TOTAL_HEIGHT];
/** 전직 단계별 데미지 배수. 3차 전직은 필드를 통째로 지운다. */
const DRILL_DAMAGE_MULT = [0, 1, 1.5, 1, 1];
/** 3차 전직은 필드를 통째로 지우고 12줄을 지운 만큼(테트리스 3회분) 때린다 */
const DRILL_TIER3_HITS = 3;
/** 기절 시간. 극의 단계는 두 배다. */
const DRILL_STUN_MS = [0, 0, 0, 10000, 20000];
/** 극의 단계는 기절한 적에게 들어가는 데미지를 두 배로 만든다 */
const DRILL_STUN_DAMAGE_MULT = 2;
const FREEZE_MS = [0, 3000, 10000, 20000, 30000];
/** 2·3차 전직은 정지 중 모든 공격을 T-스핀 더블/트리플로 친다 */
const CHRONO_FORCE_LINES: (2 | 3 | null)[] = [null, null, 2, 3, 3];
/** 정지 중 공격에 곱하는 값. 극의 단계만 1.5배다. */
const CHRONO_DAMAGE_MULT = [1, 1, 1, 1, 1.5];
const GUARD_SHIELDS = [0, 4, 12, 30, 100];
/** 막은 방해줄 1줄 값의 몇 배로 되돌려주는가 */
const GUARD_REFLECT = [0, 0, 2, 3, 4];
/** 천장 충돌을 몇 번까지 막아 주는가 */
const GUARD_TOP_OUTS = [0, 0, 0, 1, 2];
/** 광전사 스킬이 콤보를 붙잡아 두는 시간 (전직 단계별) */
export const FRENZY_MS = [0, 10000, 20000, 30000, 30000];
const FRENZY_DAMAGE_MULT = [1, 1, 1.5, 2, 3];
/** 10콤보마다 터지는 데미지 (전직 단계별) */
const RAMPAGE_PER_10_COMBO = [0, 0, 0, 4, 10];
const ALCHEMY_HEAL_PER_CELL = 1;
const ALCHEMY_GOLD_PER_CELL = 2;
/** 극의 단계는 회복과 골드가 두 배고, 바꾼 칸 1개당 적을 때린다 */
const ALCHEMY_MASTERY_MULT = 2;
const ALCHEMY_DAMAGE_PER_CELL = 2;

export type SkillFx = {
  frozenUntil: number;
  /** 시공 전직 단계: 정지 중 공격을 T-스핀으로 친다 */
  chronoTier: number;
  stunUntil: number;
  /** 기절 중 데미지를 두 배로 만드는가 (드릴 극의) */
  stunBoost: boolean;
  shields: number;
  counter: number;
  /** 천장 충돌을 앞으로 몇 번 막아 주는가 */
  keepGuard: number;
  frenzyUntil: number;
  berserkTier: number;
  rampagePending: boolean;
};

const EMPTY_FX: SkillFx = {
  frozenUntil: 0, chronoTier: 0, stunUntil: 0, stunBoost: false, shields: 0, counter: 0,
  keepGuard: 0, frenzyUntil: 0, berserkTier: 0, rampagePending: false,
};

type Charges = Record<Family, number>;
const EMPTY_CHARGES: Charges = { DRILL: 0, CHRONO: 0, GUARD: 0, BERSERK: 0, ALCHEMY: 0 };

type SkillDeps = {
  levels: Levels;
  baseLevels: BaseLevels;
  lang: Language;
  armor: boolean;
  tArmor: boolean;
  /** 전투 중일 때만 스킬을 쓸 수 있다 */
  fighting: () => boolean;
  hitEnemy: (damage: number) => void;
  showFlash: (text: string) => void;
  drillRows: (n: number) => KindCounts;
  convertGarbage: () => number;
  currentCombo: () => number;
  healPlayer: (n: number) => void;
  addGold: (n: number) => void;
  /** 스킬 연출을 띄운다 (계열, 전직 단계) */
  onCast?: (family: Family, tier: number) => void;
  /** 드릴이 아래에서 몇 줄을 뚫었는지, 몇 차 전직인지 알려 준다 */
  onDrill?: (rows: number, tier: number) => void;
};


export const useBattleSkills = (deps: SkillDeps) => {
  const depsRef = useRef(deps);
  useEffect(() => {
    depsRef.current = deps;
  });

  const [fx, setFxState] = useState<SkillFx>(EMPTY_FX);
  const fxRef = useRef<SkillFx>(EMPTY_FX);
  const [charges, setChargesState] = useState<Charges>(EMPTY_CHARGES);
  const chargesRef = useRef<Charges>(EMPTY_CHARGES);

  const setFx = useCallback((patch: Partial<SkillFx>) => {
    fxRef.current = { ...fxRef.current, ...patch };
    setFxState(fxRef.current);
  }, []);

  const setCharges = useCallback((next: Charges) => {
    chargesRef.current = next;
    setChargesState(next);
  }, []);

  /** 게이지가 가득 찬 계열. 그 계열 블록을 놓으면 스킬이 자동으로 발동한다. */
  const isReady = useCallback((family: Family) => {
    const need = skillCharge(family, tierOf(depsRef.current.levels[family]));
    return need > 0 && chargesRef.current[family] >= need;
  }, []);

  const isFrozen = useCallback((now: number) => now < fxRef.current.frozenUntil, []);
  const isStunned = useCallback((now: number) => now < fxRef.current.stunUntil, []);
  /** 광전사 스킬로 콤보가 유지되는 중인가 */
  const isFrenzied = useCallback((now: number) => now < fxRef.current.frenzyUntil, []);

  const damageMultiplier = useCallback((now: number) => {
    const f = fxRef.current;
    let mult = now < f.frenzyUntil ? FRENZY_DAMAGE_MULT[f.berserkTier] : 1;
    // 시공 극의: 정지 중에는 모든 공격이 한 단계 더 세진다
    if (now < f.frozenUntil) mult *= CHRONO_DAMAGE_MULT[f.chronoTier];
    // 드릴 극의: 기절한 적은 두 배로 맞는다
    if (f.stunBoost && now < f.stunUntil) mult *= DRILL_STUN_DAMAGE_MULT;
    return mult;
  }, []);

  /** useTetris에 넘기는 데미지 계산 */
  const computeDamage = useCallback((info: ClearInfo) => {
    const now = Date.now();
    const f = fxRef.current;
    const { levels, baseLevels, armor, tArmor } = depsRef.current;
    const forced = now < f.frozenUntil ? CHRONO_FORCE_LINES[f.chronoTier] : null;
    return calcDamage(info, levels, {
      base: baseLevels,
      armor,
      tArmor,
      multiplier: damageMultiplier(now),
      forceTSpinLines: forced ?? undefined,
    });
  }, [damageMultiplier]);

  /** 그 계열의 게이지를 1 올린다 */
  const addCharge = useCallback((family: Family) => {
    const need = skillCharge(family, tierOf(depsRef.current.levels[family]));
    if (!need || chargesRef.current[family] >= need) return;
    setCharges({ ...chargesRef.current, [family]: Math.min(need, chargesRef.current[family] + 1) });
  }, [setCharges]);

  /**
   * 블록을 놓을 때마다 게이지를 채운다.
   * 대부분은 그 계열이 맡은 공격을 성공해야 오른다.
   * 테트리스는 드릴, T-스핀은 시공, 더블은 수호, 싱글은 광전사가 맡는다.
   * 연금술만 예외로, 줄을 지웠는지와 상관없이 L·J 블록을 놓은 횟수로 오른다.
   */
  const chargeFrom = useCallback((info: ClearInfo) => {
    const placed = info.pieceType !== 'CURSE' ? FAMILY_OF[info.pieceType] : null;
    if (placed && isPlacementCharge(placed)) addCharge(placed);
    if (info.lines <= 0) return;
    const tspin = info.isTSpin && !info.isTSpinMini;
    const family = FAMILY_FOR_KIND[clearKindOf(info.lines, tspin)];
    if (isPlacementCharge(family)) return;
    addCharge(family);
  }, [addCharge]);

  const keepCombo = (now: number) => now < fx.frenzyUntil;

  /** 방해줄이 올라오기 직전 보호막으로 막는다. 반격 단계면 막은 만큼 되돌려준다. */
  const absorbGarbage = useCallback((lines: number) => {
    const f = fxRef.current;
    const blocked = Math.min(lines, f.shields);
    if (blocked <= 0) return 0;
    setFx({ shields: f.shields - blocked });
    if (f.counter > 0) depsRef.current.hitEnemy(blocked * DAMAGE_PER_GARBAGE_LINE * f.counter);
    return blocked;
  }, [setFx]);

  /** 천장 충돌을 성채가 막으면 true */
  const guardTopOut = useCallback(() => {
    const left = fxRef.current.keepGuard;
    if (left <= 0) return false;
    setFx({ keepGuard: left - 1 });
    return true;
  }, [setFx]);

  const activateSkill = useCallback((family: Family) => {
    const d = depsRef.current;
    if (!d.fighting()) return;
    const tier = tierOf(d.levels[family]);
    const need = skillCharge(family, tier);
    if (!need || chargesRef.current[family] < need) return;
    setCharges({ ...chargesRef.current, [family]: 0 });

    const now = Date.now();
    const f = fxRef.current;
    const name = FAMILY_META[family].skills[tier - 1][d.lang];
    d.onCast?.(family, tier);
    const tt = (KR: string, EN: string) => (d.lang === 'KR' ? KR : EN);

    switch (family) {
      case 'DRILL': {
        // 지운 줄은 테트리스 한 번으로 치고, 4줄마다 한 번씩 때린다
        const rows = DRILL_ROWS[tier];
        d.drillRows(rows);
        d.onDrill?.(rows, tier);
        const hits = tier >= 3 ? DRILL_TIER3_HITS : rows / 4;
        const unit = lineBase(4, false, 0, d.baseLevels) + familyDamage(d.levels, 'TETRIS');
        const perfect = tier >= 3 ? DAMAGE.PERFECT_CLEAR : 0;
        const dmg = Math.round((unit * hits + perfect) * DRILL_DAMAGE_MULT[tier] * damageMultiplier(now));
        d.hitEnemy(dmg);
        if (tier >= 3) setFx({ stunUntil: now + DRILL_STUN_MS[tier], stunBoost: tier >= 4 });
        d.showFlash(tier >= 3 ? tt(`${name}! 퍼펙트 클리어, 적 기절`, `${name}! Perfect clear, stunned`) : `${name}!`);
        break;
      }
      case 'CHRONO':
        setFx({ frozenUntil: Math.max(f.frozenUntil, now) + FREEZE_MS[tier], chronoTier: tier });
        d.showFlash(`${name}!`);
        break;
      case 'GUARD':
        setFx({
          shields: f.shields + GUARD_SHIELDS[tier],
          counter: Math.max(f.counter, GUARD_REFLECT[tier]),
          keepGuard: Math.max(f.keepGuard, GUARD_TOP_OUTS[tier]),
        });
        d.showFlash(tt(`${name}! 보호막 +${GUARD_SHIELDS[tier]}`, `${name}! +${GUARD_SHIELDS[tier]} shields`));
        break;
      case 'BERSERK':
        setFx({ frenzyUntil: now + FRENZY_MS[tier], berserkTier: tier, rampagePending: tier >= 3 });
        d.showFlash(`${name}!`);
        break;
      case 'ALCHEMY': {
        const cells = d.convertGarbage();
        // 극의 단계는 회복과 골드가 두 배고, 바꾼 칸만큼 적을 때린다
        const boost = tier >= 4 ? ALCHEMY_MASTERY_MULT : 1;
        const healed = cells * ALCHEMY_HEAL_PER_CELL * boost;
        const gold = cells * ALCHEMY_GOLD_PER_CELL * boost;
        if (tier >= 2 && cells > 0) d.healPlayer(healed);
        if (tier >= 3 && cells > 0) d.addGold(gold);
        if (tier >= 4 && cells > 0) d.hitEnemy(cells * ALCHEMY_DAMAGE_PER_CELL);
        const extra = [
          tier >= 2 ? tt(`체력 +${healed}`, `+${healed} HP`) : '',
          tier >= 3 ? tt(`골드 +${gold}`, `+${gold}G`) : '',
          tier >= 4 ? tt(`데미지 ${cells * ALCHEMY_DAMAGE_PER_CELL}`, `${cells * ALCHEMY_DAMAGE_PER_CELL} dmg`) : '',
        ].filter(Boolean).join(', ');
        d.showFlash(`${name}! ${tt(`${cells}칸 변환`, `${cells} cells`)}${extra ? ` (${extra})` : ''}`);
        break;
      }
    }
  }, [damageMultiplier, setCharges, setFx]);

  /** 전투 틱마다 호출: 폭주 연격 마무리 */
  const tick = useCallback((now: number) => {
    const f = fxRef.current;
    if (f.rampagePending && now >= f.frenzyUntil) {
      setFx({ rampagePending: false });
      const d = depsRef.current;
      const combo = Math.max(0, d.currentCombo());
      const burst = Math.floor(combo / 10) * RAMPAGE_PER_10_COMBO[f.berserkTier];
      if (burst > 0) {
        d.hitEnemy(burst);
        d.showFlash(d.lang === 'KR' ? `폭주 연격 ${combo}콤보, ${burst}!` : `Rampage ${combo} combo, ${burst}!`);
      }
    }
  }, [setFx]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      // 개발용 치트: F8 = 스킬 게이지 가득
      if (import.meta.env.DEV && e.key === 'F8') {
        const { levels } = depsRef.current;
        setCharges(Object.fromEntries(FAMILIES.map(f => [f, skillCharge(f, tierOf(levels[f]))])) as Charges);
        return;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setCharges]);

  return {
    fx, charges, computeDamage, chargeFrom, keepCombo, absorbGarbage, guardTopOut,
    activateSkill, isReady, tick, isFrozen, isStunned, isFrenzied,
  };
};
