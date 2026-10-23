import { useCallback, useEffect, useRef, useState } from 'react';
import type { ClearInfo, KindCounts } from '../../core/TetrisEngine';
import { DAMAGE_PER_GARBAGE_LINE, calcDamage, clearKindOf, familyDamage, lineBase, perfectBonus } from '../../core/battle/damage';
import {
  FAMILIES, FAMILY_FOR_KIND, FAMILY_META, FAMILY_OF, isPlacementCharge, skillCharge, tierOf,
} from '../../core/battle/upgrades';
import type { BaseLevels, ClearKind, Family, Levels } from '../../core/battle/upgrades';
import type { Language } from '../../types/game';
import { TOTAL_HEIGHT } from '../../core/constants';
import { OPENING_BUFF_MS, flatWithLevels } from '../../core/items/effects';
import type { TrinketEffects } from '../../core/items/effects';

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
  /** 지니고 있는 장신구를 합친 수치 */
  trinkets: TrinketEffects;
  /** 내 체력 비율 0~1. 도살자의 앞치마가 쓴다. */
  playerHpRatio: () => number;
  /** 적 체력 비율 0~1. 처형인의 낙인이 쓴다. */
  enemyHpRatio: () => number;
  /** 지금 쌓인 높이 (줄 수). 산악 측연선이 쓴다. */
  stackHeight: () => number;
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
  /** 첫 일격의 반지: 이번 전투에서 아직 한 줄도 지우지 않았는가 */
  const firstClearRef = useRef(true);
  /** 흉갑 조각: 이번 전투의 첫 방해줄 공격을 아직 막지 않았는가 */
  /** 이번 전투에서 아직 무효로 만들 수 있는 방해줄 공격 수 (흉갑 조각, 망루) */
  const negateRef = useRef(0);
  /** 개전 버프가 풀리는 시각 (첫 숨의 부싯돌 계열) */
  const openingUntil = useRef(0);
  /** 쌓이는 앙금: 상쇄로 모은 추가 데미지 */
  const cancelStackRef = useRef(0);
  /** 휘도는 축: 이번 전투에서 성공한 T-스핀 횟수 */
  const tspinCountRef = useRef(0);

  const setFx = useCallback((patch: Partial<SkillFx>) => {
    fxRef.current = { ...fxRef.current, ...patch };
    setFxState(fxRef.current);
  }, []);

  const setCharges = useCallback((next: Charges) => {
    chargesRef.current = next;
    setChargesState(next);
  }, []);

  /** 스킬 하나를 쓰는 데 필요한 게이지. 울림돌이 하나 깎아 준다. */
  const needOf = useCallback((family: Family) => {
    const need = skillCharge(family, tierOf(depsRef.current.levels[family]));
    if (need <= 0) return 0;
    return Math.max(1, need - depsRef.current.trinkets.chargeCut);
  }, []);

  /**
   * 전투가 시작될 때 장신구가 미리 주는 것들.
   * 방파제는 보호막을, 마중물은 스킬 게이지 절반을 깔아 준다.
   */
  useEffect(() => {
    const tr = depsRef.current.trinkets;
    negateRef.current = tr.negateGarbageHits;
    // 개전 버프는 전투가 시작되는 순간부터 잰다
    if (tr.openingMult > 1) openingUntil.current = Date.now() + OPENING_BUFF_MS;
    if (tr.startShields > 0) setFx({ shields: tr.startShields });
    if (tr.startCharge > 0) {
      setCharges(Object.fromEntries(
        FAMILIES.map(f => [f, Math.floor(needOf(f) * tr.startCharge)]),
      ) as Charges);
    }
    // 전투가 시작될 때 한 번만 건다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** 게이지가 가득 찬 계열. 그 계열 블록을 놓으면 스킬이 자동으로 발동한다. */
  const isReady = useCallback((family: Family) => {
    const need = needOf(family);
    return need > 0 && chargesRef.current[family] >= need;
  }, [needOf]);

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

  /**
   * 장신구가 데미지에 곱하는 값.
   * 첫 일격은 한 번만 쓰고, 나머지는 조건이 맞을 때마다 걸린다.
   */
  const itemMultiplier = useCallback((scoring: boolean) => {
    const d = depsRef.current;
    const tr = d.trinkets;
    let mult = tr.allDamageMult;
    // 개전 버프: 전투가 막 시작된 동안만 걸린다
    if (Date.now() < openingUntil.current) mult *= tr.openingMult;
    if (firstClearRef.current) mult *= tr.firstStrikeMult;
    if (d.playerHpRatio() < 0.5) mult *= tr.lowHpMult;
    if (d.enemyHpRatio() < 0.25) mult *= tr.executeMult;
    // 산악 측연선: 위험하게 높이 쌓고 있을 때만 걸린다
    if (tr.highStackRows > 0 && d.stackHeight() >= tr.highStackRows) mult *= tr.highStackMult;
    // 퍼펙트 클리어 계열: 줄을 지운 뒤 판이 낮게 남아 있을 때 걸린다
    if (scoring && tr.lowStackRows > 0 && d.stackHeight() <= tr.lowStackRows) mult *= tr.lowStackMult;
    if (scoring) firstClearRef.current = false;
    return mult;
  }, []);

  /**
   * 전투 중에 쌓인 몫까지 더한 공격 종류별 추가 데미지.
   * 상쇄로 모은 앙금은 모든 공격에, 휘도는 축은 T-스핀에만 붙는다.
   */
  const extraFlat = useCallback((tr: TrinketEffects): Record<ClearKind, number> => {
    const stack = cancelStackRef.current;
    const ramp = tr.tspinRampAt > 0 && tspinCountRef.current >= tr.tspinRampAt ? tr.tspinRampBonus : 0;
    // 장신구 세트: 그 공격을 맡은 블록 계열의 강화 레벨만큼 더한다
    const flat = flatWithLevels(tr, depsRef.current.levels);
    return {
      SINGLE: flat.SINGLE + stack,
      DOUBLE: flat.DOUBLE + stack,
      TRIPLE: flat.TRIPLE + stack,
      TETRIS: flat.TETRIS + stack,
      TSPIN: flat.TSPIN + stack + ramp,
    };
  }, []);

  /** useTetris에 넘기는 데미지 계산 */
  const computeDamage = useCallback((info: ClearInfo) => {
    const now = Date.now();
    const f = fxRef.current;
    const { levels, baseLevels, armor, tArmor, trinkets } = depsRef.current;
    const forced = now < f.frozenUntil ? CHRONO_FORCE_LINES[f.chronoTier] : null;
    return calcDamage(info, levels, {
      base: baseLevels,
      armor,
      tArmor,
      flat: extraFlat(trinkets),
      comboBonus: trinkets.comboRate,
      perfectBonus: trinkets.perfectBonus,
      perfectMult: trinkets.perfectMult,
      multiplier: damageMultiplier(now) * itemMultiplier(info.lines > 0),
      forceTSpinLines: forced ?? undefined,
    });
  }, [damageMultiplier, extraFlat, itemMultiplier]);

  /**
   * 줄을 지울 때마다 장신구가 세는 것들을 갱신한다.
   * T-스핀 횟수는 휘도는 축이, 상쇄 횟수는 쌓이는 앙금과 되받아치는 쐐기가 쓴다.
   */
  const countClear = useCallback((info: ClearInfo, canceled: number) => {
    const tr = depsRef.current.trinkets;
    if (info.isTSpin && !info.isTSpinMini && info.lines > 0) tspinCountRef.current += 1;
    if (canceled > 0) {
      if (tr.cancelStack > 0) {
        cancelStackRef.current = Math.min(tr.cancelStackMax, cancelStackRef.current + tr.cancelStack);
      }
      // 되받아치는 쐐기: 막아 낸 김에 한 대 더 친다
      if (tr.cancelBonus > 0) depsRef.current.hitEnemy(tr.cancelBonus);
    }
  }, []);

  /** 그 계열의 게이지를 1 올린다 */
  const addCharge = useCallback((family: Family) => {
    const need = needOf(family);
    if (!need || chargesRef.current[family] >= need) return;
    const next = Math.min(need, chargesRef.current[family] + 1);
    setCharges({ ...chargesRef.current, [family]: next });
  }, [needOf, setCharges]);

  /**
   * 블록을 놓을 때마다 게이지를 채운다.
   * 대부분은 그 계열이 맡은 공격을 성공해야 오른다.
   * 테트리스는 드릴, T-스핀은 시공, 더블은 수호, 싱글은 광전사가 맡는다.
   * 연금술만 예외로, 줄을 지웠는지와 상관없이 L·J 블록을 놓은 횟수로 오른다.
   */
  const chargeFrom = useCallback((info: ClearInfo) => {
    // 퍼클 루프 도해: 판을 비우면 모든 게이지가 가득 찬다
    if (info.isPerfectClear && depsRef.current.trinkets.perfectCharge) {
      setCharges(Object.fromEntries(FAMILIES.map(f => [f, needOf(f)])) as Charges);
      depsRef.current.showFlash(depsRef.current.lang === 'KR' ? '퍼클 루프! 스킬 게이지 충전' : 'Perfect loop! Skills charged');
      return;
    }
    const placed = info.pieceType !== 'CURSE' ? FAMILY_OF[info.pieceType] : null;
    if (placed && isPlacementCharge(placed)) addCharge(placed);
    if (info.lines <= 0) return;
    const tspin = info.isTSpin && !info.isTSpinMini;
    const family = FAMILY_FOR_KIND[clearKindOf(info.lines, tspin)];
    if (isPlacementCharge(family)) return;
    addCharge(family);
  }, [addCharge, needOf, setCharges]);

  const keepCombo = (now: number) => now < fx.frenzyUntil;

  /** 방해줄이 올라오기 직전 보호막으로 막는다. 반격 단계면 막은 만큼 되돌려준다. */
  const absorbGarbage = useCallback((lines: number) => {
    const f = fxRef.current;
    // 흉갑 조각·망루: 이번 전투의 처음 몇 번의 방해줄 공격은 통째로 막는다
    if (negateRef.current > 0 && lines > 0) {
      negateRef.current -= 1;
      depsRef.current.showFlash(depsRef.current.lang === 'KR' ? '갑옷이 방해줄 공격을 막았다' : 'Your armor negated the attack');
      return lines;
    }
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
    const need = needOf(family);
    if (!need || chargesRef.current[family] < need) return;
    // 잔향의 종: 가끔 게이지를 쓰지 않는다
    const keep = d.trinkets.keepChargeChance > 0 && Math.random() < d.trinkets.keepChargeChance;
    if (!keep) setCharges({ ...chargesRef.current, [family]: 0 });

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
        const perfect = tier >= 3 ? perfectBonus(d.trinkets.perfectBonus) : 0;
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
    // 게이지가 남았으면 바로 알려 준다. 다음 블록으로 한 번 더 쓸 수 있다.
    if (keep) window.setTimeout(() => d.showFlash(tt('잔향의 종! 게이지가 그대로 남았다', 'Echo Bell! The gauge held')), 600);
  }, [damageMultiplier, needOf, setCharges, setFx]);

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
        setCharges(Object.fromEntries(FAMILIES.map(f => [f, needOf(f)])) as Charges);
        return;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [needOf, setCharges]);

  return {
    fx, charges, computeDamage, chargeFrom, countClear, keepCombo, absorbGarbage, guardTopOut,
    activateSkill, isReady, tick, isFrozen, isStunned, isFrenzied,
    needOf, setFx,
  };
};
