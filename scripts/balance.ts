/**
 * 장신구 전투값 실측.
 *
 * 전투 한 판을 대표하는 줄 제거 묶음을 정해 놓고, 장신구를 하나씩 걸어 데미지 총합이
 * 얼마나 오르는지 센다. 공격과 무관한 장신구는 따로 모아 두고 값만 적는다.
 *
 * 실행: npx vite-node scripts/balance.ts
 */
import { calcDamage } from '../src/core/battle/damage';
import { emptyBaseLevels, emptyLevels, type BaseLevels, type Levels } from '../src/core/battle/upgrades';
import { trinketEffects } from '../src/core/items/effects';
import { TRINKETS } from '../src/core/items/trinkets';
import type { ClearInfo } from '../src/core/TetrisEngine';

/** 3막 즈음의 강화 상태 (계열 합 30, 기본 강화 합 14) */
const LEVELS: Levels = { ...emptyLevels(), DRILL: 8, CHRONO: 8, GUARD: 6, BERSERK: 4, ALCHEMY: 4 };
const BASE: BaseLevels = { ...emptyBaseLevels(), SINGLE: 4, MULTI: 5, TSPIN: 4, COMBO: 1 };

/**
 * 전투 한 판에서 나오는 줄 제거 묶음.
 * 한 판 60초, 블록 60개쯤 놓는다고 보고 잡은 값이다.
 */
type Event = { lines: number; tspin?: boolean; perfect?: boolean; combo: number; count: number };
const PROFILE: Event[] = [
  { lines: 1, combo: 0, count: 6 },
  { lines: 1, combo: 2, count: 4 },
  { lines: 2, combo: 1, count: 5 },
  { lines: 2, combo: 3, count: 3 },
  { lines: 3, combo: 2, count: 2 },
  { lines: 4, combo: 1, count: 3 },
  { lines: 2, tspin: true, combo: 2, count: 3 },
  { lines: 3, tspin: true, combo: 3, count: 1 },
  { lines: 2, perfect: true, combo: 1, count: 0.3 },
];

const info = (e: Event): ClearInfo => ({
  lines: e.lines, treasures: 0, defused: 0, rows: [],
  isTSpin: !!e.tspin, isTSpinMini: false, isPerfectClear: !!e.perfect,
  combo: e.combo, pieceType: e.tspin ? 'T' : 'I', kinds: {},
});

/** 장신구 한 벌을 걸었을 때 이 묶음에서 나오는 총 데미지 */
const totalDamage = (ids: string[]) => {
  const fx = trinketEffects(ids);
  return PROFILE.reduce((sum, e) => {
    const dmg = calcDamage(info(e), LEVELS, {
      base: BASE,
      flat: fx.flatDamage,
      comboBonus: fx.comboRate,
      perfectBonus: fx.perfectBonus,
      perfectMult: fx.perfectMult,
      multiplier: fx.allDamageMult,
    });
    return sum + dmg * e.count;
  }, 0);
};

const BASELINE = totalDamage([]);

type Row = { id: string; name: string; rarity: string; cost: number; gain: number; perGold: number };

const combat: Row[] = [];
const other: Row[] = [];

for (const trinket of TRINKETS) {
  const gain = (totalDamage([trinket.id]) - BASELINE) / BASELINE * 100;
  const row: Row = {
    id: trinket.id,
    name: trinket.name.KR,
    rarity: trinket.rarity,
    cost: trinket.cost,
    gain: Math.round(gain * 10) / 10,
    perGold: Math.round(gain / trinket.cost * 1000) / 10,
  };
  (gain > 0 ? combat : other).push(row);
}

combat.sort((a, b) => b.gain - a.gain);

const pad = (s: string | number, n: number) => String(s).padEnd(n);
console.log(`기준 데미지 총합: ${Math.round(BASELINE)} (3막 강화 기준, 전투 한 판 묶음)`);
console.log('');
console.log('── 전투 데미지에 바로 걸리는 장신구 ──');
console.log(`${pad('이름', 22)}${pad('등급', 11)}${pad('값', 6)}${pad('증가%', 8)}100G당%`);
for (const r of combat) {
  console.log(`${pad(r.name, 22)}${pad(r.rarity, 11)}${pad(r.cost, 6)}${pad(r.gain, 8)}${r.perGold}`);
}

console.log('');
console.log('── 데미지 묶음으로는 재지 못하는 장신구 ──');
for (const r of other) console.log(`${pad(r.name, 22)}${pad(r.rarity, 11)}${r.cost}G`);

// 같은 갈래 안에서 등급이 오르면 효과도 올라야 한다
const LADDERS: [string, string[]][] = [
  ['숫돌', ['chipped_whetstone', 'honed_whetstone', 'master_whetstone']],
  ['부적', ['twin_charm', 'twofold_charm', 'gemini_charm']],
  ['룬', ['triangle_rune', 'trine_rune', 'trinity_rune']],
  ['인장', ['square_seal', 'solid_seal', 'crown_seal']],
  ['못', ['bent_nail', 'crooked_nail', 'spiral_nail']],
  ['고리', ['chain_link', 'double_link', 'endless_link']],
  ['개전', ['first_breath_flint', 'opening_horn', 'vanguard_banner']],
  ['결백', ['clean_hands', 'spotless_oath', 'flawless_constellation']],
  ['방벽', ['breakwater', 'double_breakwater', 'great_breakwater']],
];

console.log('');
console.log('── 등급 사다리 점검 ──');
for (const [name, ids] of LADDERS) {
  const gains = ids.map(id => Math.round((totalDamage([id]) - BASELINE) / BASELINE * 1000) / 10);
  const costs = ids.map(id => TRINKETS.find(t => t.id === id)?.cost ?? 0);
  const climbing = gains.every((g, i) => i === 0 || g >= gains[i - 1]);
  const pricier = costs.every((c, i) => i === 0 || c > costs[i - 1]);
  console.log(`${pad(name, 8)} 효과 ${pad(gains.join(' < '), 22)} 값 ${pad(costs.join(' < '), 20)} ${climbing && pricier ? 'OK' : '어긋남'}`);
}

// 공격 종류마다 고정 데미지 +1이 전체에서 몇 %를 올리는지
console.log('');
console.log('── 고정 데미지 +1의 값어치 ──');
const KINDS = ['SINGLE', 'DOUBLE', 'TRIPLE', 'TETRIS', 'TSPIN'] as const;
for (const kind of KINDS) {
  const flat = { SINGLE: 0, DOUBLE: 0, TRIPLE: 0, TETRIS: 0, TSPIN: 0 };
  flat[kind] = 1;
  const gain = PROFILE.reduce((sum, e) => {
    const dmg = calcDamage(info(e), LEVELS, { base: BASE, flat });
    return sum + dmg * e.count;
  }, 0);
  const share = PROFILE.reduce((sum, e) => {
    const dmg = calcDamage(info(e), LEVELS, { base: BASE });
    const k = e.tspin ? 'TSPIN' : e.lines === 1 ? 'SINGLE' : e.lines === 2 ? 'DOUBLE' : e.lines === 3 ? 'TRIPLE' : 'TETRIS';
    return k === kind ? sum + dmg * e.count : sum;
  }, 0);
  console.log(`${pad(kind, 8)} +1당 ${pad(Math.round((gain - BASELINE) / BASELINE * 1000) / 10 + '%', 8)} 전체 중 비중 ${Math.round(share / BASELINE * 100)}%`);
}

// 퍼펙트 클리어를 노리고 쌓는 사람 기준으로 다시 잰다
const PC_PROFILE: Event[] = [
  { lines: 1, combo: 0, count: 4 },
  { lines: 2, combo: 1, count: 4 },
  { lines: 4, combo: 1, count: 2 },
  { lines: 2, tspin: true, combo: 2, count: 2 },
  { lines: 2, perfect: true, combo: 1, count: 2 },
  { lines: 4, perfect: true, combo: 2, count: 1 },
];

const pcDamage = (ids: string[]) => {
  const fx = trinketEffects(ids);
  return PC_PROFILE.reduce((sum, e) => sum + calcDamage(info(e), LEVELS, {
    base: BASE, flat: fx.flatDamage, comboBonus: fx.comboRate,
    perfectBonus: fx.perfectBonus, perfectMult: fx.perfectMult, multiplier: fx.allDamageMult,
  }) * e.count, 0);
};

const PC_BASE = pcDamage([]);
console.log('');
console.log('── 퍼펙트 클리어 빌드에서의 값어치 ──');
for (const id of ['clean_hands', 'spotless_oath', 'flawless_constellation', 'flawless_sigil', 'master_whetstone']) {
  const t = TRINKETS.find(x => x.id === id)!;
  const gain = Math.round((pcDamage([id]) - PC_BASE) / PC_BASE * 1000) / 10;
  console.log(`${pad(t.name.KR, 22)}${pad(t.rarity, 11)}${pad(t.cost, 6)}${gain}%`);
}

// 퍼펙트 클리어 계열의 낮은 판 보너스 (2026-10-23). 줄 제거의 몇 %가 판 4줄 이하에서 나오느냐에 따라 값이 달라진다.
console.log('');
console.log('── 낮은 판 보너스까지 친 퍼펙트 계열 (평소 빌드, 줄 제거 중 낮은 판 비율별) ──');
for (const id of ['clean_hands', 'flawless_sigil', 'spotless_oath', 'flawless_constellation']) {
  const t = TRINKETS.find(x => x.id === id)!;
  const fx = trinketEffects([id]);
  const perfectPart = (totalDamage([id]) - BASELINE) / BASELINE;
  const cells = [0.25, 0.4, 0.6].map(share => {
    const gain = Math.round(((1 + perfectPart) * (1 + (fx.lowStackMult - 1) * share) - 1) * 1000) / 10;
    return `${Math.round(share * 100)}%→${gain}%`;
  });
  console.log(`${pad(t.name.KR, 22)}${pad(t.rarity, 11)}${pad(t.cost, 6)}${cells.join('  ')}`);
}
