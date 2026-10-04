import type { TetrominoType } from '../../types/tetromino';

/** 강화 계열. 비슷한 모양의 미노는 레벨과 효과를 공유한다. */
export type L = { KR: string; EN: string };

export type Family = 'DRILL' | 'CHRONO' | 'GUARD' | 'BERSERK' | 'ALCHEMY';

export const FAMILIES: Family[] = ['DRILL', 'CHRONO', 'GUARD', 'BERSERK', 'ALCHEMY'];

export const FAMILY_OF: Record<TetrominoType, Family> = {
  I: 'DRILL',
  T: 'CHRONO',
  O: 'GUARD',
  S: 'BERSERK',
  Z: 'BERSERK',
  L: 'ALCHEMY',
  J: 'ALCHEMY',
};

export const FAMILY_MINOS: Record<Family, TetrominoType[]> = {
  DRILL: ['I'],
  CHRONO: ['T'],
  GUARD: ['O'],
  BERSERK: ['S', 'Z'],
  ALCHEMY: ['L', 'J'],
};

/** 계열 색. 해당 미노의 대표 색에 맞춘다 */
export const FAMILY_COLOR: Record<Family, string> = {
  DRILL: '#5fd3e0', CHRONO: '#b884e6', GUARD: '#f0cf4a', BERSERK: '#e0645a', ALCHEMY: '#6fb2ef',
};

export type Levels = Record<Family, number>;


export const emptyLevels = (): Levels => ({ DRILL: 0, CHRONO: 0, GUARD: 0, BERSERK: 0, ALCHEMY: 0 });

export const MAX_LEVEL = 15;

/**
 * 극의 (2026-09-20).
 * 한 런에서 가장 먼저 Lv15에 닿은 계열 하나만 Lv20까지 더 올릴 수 있다.
 * 나머지 계열은 Lv15에서 멈춘다. 어느 계열을 끝까지 밀지 한 번만 고르게 하는 장치다.
 */
export const MASTERY_LEVEL = 20;

/**
 * 그 계열이 이 런에서 올릴 수 있는 상한.
 * 무한 모드에서는 극의를 따지지 않고 모든 계열이 Lv20까지 간다.
 */
export const maxLevelFor = (family: Family, mastery: Family | null, endless = false) =>
  (endless || mastery === family ? MASTERY_LEVEL : MAX_LEVEL);
/** 5레벨마다 전직 */
export const TIER_STEP = 5;

/** 레벨이 오를수록 비용 증가폭이 커진다: 증가폭은 step에서 시작해 두 레벨마다 +20G. */
const steppedCost = (first: number, step: number, nextLevel: number) => {
  let cost = first;
  for (let lv = 2; lv <= nextLevel; lv++) cost += step + 20 * Math.floor((lv - 2) / 2);
  return cost;
};

/**
 * 다음 레벨로 올리는 비용 (골드) (2026-09-21 인상).
 * 50 → 80 → 110 → 160 → 210 → 280 → 350 ... (증가폭 +30, +30, +50, +50, +70, +70 ...)
 * Lv5까지 610G, Lv10까지 2850G, Lv15까지 7960G.
 */
export const upgradeCost = (nextLevel: number) => steppedCost(50, 30, nextLevel);


/** 전직 단계 0~4. Lv20은 극의 단계인 4다. */
export const tierOf = (level: number) => Math.floor(level / TIER_STEP);

/** 줄 제거 종류. 계열 강화는 종류 하나씩을 맡는다. */
export type ClearKind = 'SINGLE' | 'DOUBLE' | 'TRIPLE' | 'TETRIS' | 'TSPIN';

/** 계열이 올려 주는 공격 종류 */
export const FAMILY_BONUS_OF: Record<Family, ClearKind> = {
  DRILL: 'TETRIS',
  CHRONO: 'TSPIN',
  GUARD: 'DOUBLE',
  BERSERK: 'SINGLE',
  ALCHEMY: 'TRIPLE',
};

/** 공격 종류를 맡은 계열 */
export const FAMILY_FOR_KIND: Record<ClearKind, Family> = {
  TETRIS: 'DRILL', TSPIN: 'CHRONO', DOUBLE: 'GUARD', SINGLE: 'BERSERK', TRIPLE: 'ALCHEMY',
};

/** 공격 종류 이름 */
export const CLEAR_KIND_NAME: Record<ClearKind, L> = {
  SINGLE: { KR: '싱글', EN: 'Single' },
  DOUBLE: { KR: '더블', EN: 'Double' },
  TRIPLE: { KR: '트리플', EN: 'Triple' },
  TETRIS: { KR: '테트리스', EN: 'Tetris' },
  TSPIN: { KR: 'T-스핀', EN: 'T-Spin' },
};

/**
 * 계열 레벨이 담당 공격에 더해 주는 데미지.
 * Lv9까지는 레벨당 +1, Lv10부터는 레벨당 +2 (Lv10은 11, Lv15는 21).
 */
export const familyBonus = (level: number) => (level <= 9 ? Math.max(0, level) : 9 + (level - 9) * 2);

export const totalLevel = (levels: Levels) => FAMILIES.reduce((sum, f) => sum + levels[f], 0);

/** 계열 강화와 기본 강화를 모두 더한 합계. 권장 강화 수준은 이 값과 비교한다. */
export const totalUpgradeLevel = (levels: Levels, base: BaseLevels) =>
  totalLevel(levels) + BASE_STATS.reduce((sum, stat) => sum + base[stat], 0);

/**
 * 막별 보스 권장 강화 합계 (계열 레벨 + 기본 강화 레벨).
 * 강화를 계속 사는 자동 플레이 기준 보스 직전 합계는 11 / 25 / 44 / 64 / 83이다 (2026-09-19 시뮬레이션).
 * 권장치는 그 70% 남짓으로 잡았다. 계열 강화와 기본 강화를 모두 센다.
 */
// 4막부터 기본 강화 상한이 Lv10으로 열려서 4·5막 권장치를 함께 올렸다
export const RECOMMENDED_TOTAL_LEVEL = [8, 18, 32, 54, 72];

/** 무한 막에서 한 막마다 오르는 권장 강화 합계 */
export const ENDLESS_RECOMMEND_STEP = 12;

export const recommendedLevelForAct = (act: number) => {
  const last = RECOMMENDED_TOTAL_LEVEL.length;
  const base = RECOMMENDED_TOTAL_LEVEL[Math.max(1, Math.min(act, last)) - 1];
  // 정해진 막을 넘어서면 권장치도 계속 오른다
  return base + ENDLESS_RECOMMEND_STEP * Math.max(0, act - last);
};

/**
 * 기본 강화: 블록 계열과 상관없이 줄 제거 데미지 자체를 올린다.
 * - SINGLE: 싱글 데미지를 레벨별 표로 정함
 * - MULTI: 더블·트리플·테트리스 데미지를 레벨별 표로 정함
 * - TSPIN: T-스핀 데미지를 레벨별 표로 정함
 * - COMBO: 콤보당 보너스 +2%p/레벨 (원래 10%)
 */
export type BaseStat = 'SINGLE' | 'MULTI' | 'TSPIN' | 'COMBO';

export const BASE_STATS: BaseStat[] = ['SINGLE', 'MULTI', 'TSPIN', 'COMBO'];

export type BaseLevels = Record<BaseStat, number>;

export const emptyBaseLevels = (): BaseLevels => ({ SINGLE: 0, MULTI: 0, TSPIN: 0, COMBO: 0 });

export const BASE_MAX_LEVEL = 10;

/** 무한 모드의 기본 강화 상한 */
export const ENDLESS_BASE_MAX_LEVEL = 30;

/** 3막까지의 기본 강화 상한. 4막에 들어가면 BASE_MAX_LEVEL까지 열린다. */
export const BASE_SOFT_CAP = 5;

/** 상한이 열리는 막 */
export const BASE_CAP_ACT = 4;

/**
 * 그 막에서 올릴 수 있는 기본 강화 상한.
 * 무한 모드에서는 4막부터 Lv30까지 열린다.
 */
export const baseCapForAct = (act: number, endless = false) => {
  if (act < BASE_CAP_ACT) return BASE_SOFT_CAP;
  return endless ? ENDLESS_BASE_MAX_LEVEL : BASE_MAX_LEVEL;
};

/**
 * 기본 강화 비용 (2026-09-21 인상): 40 → 80 → 120 → 180 → 240 → 320 → 400 → 500 → 600 → 720
 * (증가폭 +40, +40, +60, +60, +80 ...). Lv5까지 660G, Lv10까지 3200G.
 */
export const baseUpgradeCost = (nextLevel: number) => steppedCost(40, 40, nextLevel);

export const BASE_EFFECT = {
  COMBO_PER_LEVEL: 0.02,
};

/**
 * 기본 강화 레벨별 줄 데미지 표 (2026-09-18 확정).
 * 비율 강화를 없애고 레벨마다 데미지를 직접 정했다.
 */
export const BASE_DAMAGE = {
  /** 싱글 데미지 (강화 레벨 0~10). Lv6부터는 4막에서 열린다. */
  SINGLE: [0, 1, 3, 5, 7, 12, 15, 18, 21, 25, 30],
  /** [더블, 트리플, 테트리스] (강화 레벨 0~10) */
  MULTI: [
    [1, 2, 4],
    [2, 3, 6],
    [3, 4, 8],
    [4, 6, 10],
    [6, 8, 14],
    [10, 12, 18],
    [12, 14, 21],
    [14, 17, 24],
    [16, 20, 28],
    [19, 23, 32],
    [22, 27, 38],
  ],
  /** T-스핀 [싱글, 더블, 트리플] (강화 레벨 0~10) */
  TSPIN: [
    [1, 4, 6],
    [3, 6, 8],
    [5, 8, 10],
    [8, 11, 14],
    [12, 16, 20],
    [16, 24, 30],
    [19, 28, 35],
    [22, 32, 40],
    [26, 37, 46],
    [30, 42, 53],
    [35, 48, 60],
  ],
};

/** 퍼펙트 클리어 기본 보너스 데미지. 장신구로만 더 올린다. */
export const PERFECT_CLEAR_BONUS = 10;

/** 기본 강화 레벨을 쓸 수 있는 범위 안으로 맞춘다 */
export const baseLv = (level = 0) => Math.min(Math.max(level, 0), ENDLESS_BASE_MAX_LEVEL);

/**
 * 표에 없는 레벨의 데미지 (2026-09-29).
 * 무한 모드는 기본 강화가 Lv30까지 열린다. 표는 Lv10까지만 있으므로,
 * 그 뒤로는 마지막 두 레벨의 증가폭을 그대로 이어 간다.
 */
const extend = (table: number[], level: number) => {
  const last = table.length - 1;
  if (level <= last) return table[Math.max(0, level)];
  return table[last] + (table[last] - table[last - 1]) * (level - last);
};

const extendRow = (table: number[][], level: number): number[] => {
  const last = table.length - 1;
  if (level <= last) return table[Math.max(0, level)];
  return table[last].map((v, i) => v + (v - table[last - 1][i]) * (level - last));
};

/** 강화 레벨에 맞는 싱글 데미지 */
export const singleDamage = (level = 0) => extend(BASE_DAMAGE.SINGLE, baseLv(level));
/** 강화 레벨에 맞는 [더블, 트리플, 테트리스] 데미지 */
export const multiDamage = (level = 0) => extendRow(BASE_DAMAGE.MULTI, baseLv(level));
/** 강화 레벨에 맞는 T-스핀 [싱글, 더블, 트리플] 데미지 */
export const tspinDamage = (level = 0) => extendRow(BASE_DAMAGE.TSPIN, baseLv(level));

export const BASE_META: Record<BaseStat, { name: L; desc: (level: number) => L }> = {
  SINGLE: {
    name: { KR: '싱글 강화', EN: 'Single Up' },
    desc: lv => ({ KR: `싱글 데미지 ${singleDamage(lv)}`, EN: `Single damage ${singleDamage(lv)}` }),
  },
  MULTI: {
    name: { KR: '다중 줄 강화', EN: 'Multi-line Up' },
    desc: lv => {
      const [d2, d3, d4] = multiDamage(lv);
      return { KR: `더블 ${d2} · 트리플 ${d3} · 테트리스 ${d4}`, EN: `Double ${d2} · Triple ${d3} · Tetris ${d4}` };
    },
  },
  TSPIN: {
    name: { KR: 'T-스핀 강화', EN: 'T-Spin Up' },
    desc: lv => {
      const [t1, t2, t3] = tspinDamage(lv);
      return { KR: `T-스핀 싱글 ${t1} · 더블 ${t2} · 트리플 ${t3}`, EN: `T-Spin single ${t1} · double ${t2} · triple ${t3}` };
    },
  },
  COMBO: {
    name: { KR: '콤보 강화', EN: 'Combo Up' },
    desc: lv => ({ KR: `콤보당 +${10 + Math.round(lv * BASE_EFFECT.COMBO_PER_LEVEL * 100)}%`, EN: `+${10 + Math.round(lv * BASE_EFFECT.COMBO_PER_LEVEL * 100)}% per combo` }),
  },
};

/**
 * 스킬 충전 조건 (2026-09-19 개편).
 * 그 계열이 맡은 공격을 이 횟수만큼 성공하면 스킬이 준비된다. 인덱스는 전직 단계 0~3.
 * 자주 나오는 공격일수록 요구 횟수가 높다.
 */
export const SKILL_CHARGE: Record<Family, number[]> = {
  DRILL: [0, 3, 2, 6, 8],
  CHRONO: [0, 3, 2, 2, 4],
  GUARD: [0, 5, 4, 3, 6],
  BERSERK: [0, 8, 6, 5, 8],
  ALCHEMY: [0, 8, 8, 8, 10],
};

/**
 * 줄 제거가 아니라 블록을 놓은 횟수로 게이지가 차는 계열.
 * 연금술은 트리플이 잘 안 나와서, L·J 블록을 놓은 횟수로 센다.
 */
export const PLACEMENT_CHARGE: Family[] = ['ALCHEMY'];

/** 이 계열은 블록을 놓은 횟수로 충전하는가 */
export const isPlacementCharge = (family: Family) => PLACEMENT_CHARGE.includes(family);

/** 충전 조건을 한 줄로 적는다 */
export const chargeText = (family: Family, tier: number): L => {
  const n = skillCharge(family, tier);
  if (isPlacementCharge(family)) {
    const minos = FAMILY_MINOS[family].join('·');
    return { KR: `${minos} 블록 ${n}개`, EN: `${n} ${minos} pieces` };
  }
  const kind = CLEAR_KIND_NAME[FAMILY_BONUS_OF[family]];
  return { KR: `${kind.KR} ${n}회`, EN: `${n} ${kind.EN} clears` };
};

/** 그 계열의 지금 전직 단계에서 필요한 공격 횟수 (0이면 스킬 없음) */
export const skillCharge = (family: Family, tier: number) => SKILL_CHARGE[family][Math.max(0, Math.min(tier, 4))];


export const FAMILY_META: Record<Family, {
  name: L;
  concept: L;
  skills: [L, L, L, L];
  skillDesc: [L, L, L, L];
}> = {
  DRILL: {
    name: { KR: '드릴', EN: 'Drill' },
    concept: { KR: '줄 파괴, 퍼펙트 클리어', EN: 'Row breaker, perfect clears' },
    skills: [
      { KR: '드릴 샷', EN: 'Drill Shot' },
      { KR: '관통 드릴', EN: 'Piercing Drill' },
      { KR: '천공포', EN: 'Bore Cannon' },
      { KR: '대천공', EN: 'Great Bore' },
    ],
    skillDesc: [
      { KR: '맨 아래 4줄을 즉시 제거', EN: 'Clear the bottom 4 rows' },
      { KR: '폭발로 맨 아래 8줄 제거, 데미지 1.5배', EN: 'Blast the bottom 8 rows, 1.5x damage' },
      { KR: '필드를 전부 지우고 12줄 제거 판정, 퍼펙트 클리어, 적 기절 10초', EN: 'Wipe the field: counts as 12 rows, perfect clear, stun 10s' },
      { KR: '천공포와 같되 기절 20초, 기절 중 모든 데미지 2배', EN: 'Bore Cannon, but stun 20s and double damage while stunned' },
    ],
  },
  CHRONO: {
    name: { KR: '시공', EN: 'Chrono' },
    concept: { KR: '시간 조작, T-스핀', EN: 'Time and T-spins' },
    skills: [
      { KR: '시간 정지', EN: 'Time Stop' },
      { KR: '시공 회전', EN: 'Chrono Spin' },
      { KR: '시간 붕괴', EN: 'Time Collapse' },
      { KR: '영겁 정지', EN: 'Eternal Halt' },
    ],
    skillDesc: [
      { KR: '3초간 낙하와 적 공격을 멈춤', EN: 'Freeze gravity and enemy for 3s' },
      { KR: '10초 정지, 정지 중 모든 공격이 T-스핀 더블 데미지', EN: 'Freeze 10s, every clear deals T-spin double damage' },
      { KR: '20초 정지, 정지 중 모든 공격이 T-스핀 트리플 데미지', EN: 'Freeze 20s, every clear deals T-spin triple damage' },
      { KR: '30초 정지, 정지 중 모든 공격이 T-스핀 트리플 데미지 1.5배', EN: 'Freeze 30s, every clear deals 1.5x T-spin triple damage' },
    ],
  },
  GUARD: {
    name: { KR: '수호', EN: 'Guard' },
    concept: { KR: '방어, 반격', EN: 'Shields and counters' },
    skills: [
      { KR: '방벽', EN: 'Barrier' },
      { KR: '반격 방벽', EN: 'Counter Barrier' },
      { KR: '불굴의 성채', EN: 'Unyielding Keep' },
      { KR: '천년 요새', EN: 'Eternal Fortress' },
    ],
    skillDesc: [
      { KR: '보호막 4 (방해줄 1줄씩 막음)', EN: '+4 shields, each blocks a garbage row' },
      { KR: '보호막 12, 막을 때마다 2배로 되돌려줌', EN: '+12 shields, reflect double when blocking' },
      { KR: '보호막 30, 3배 반격, 천장 충돌 1회 무효', EN: '+30 shields, reflect triple, ignore one top out' },
      { KR: '보호막 100, 4배 반격, 천장 충돌 2회 무효', EN: '+100 shields, reflect quadruple, ignore two top outs' },
    ],
  },
  BERSERK: {
    name: { KR: '광전사', EN: 'Berserker' },
    concept: { KR: '콤보, 폭발력', EN: 'Combos and bursts' },
    skills: [
      { KR: '연쇄 유지', EN: 'Chain Hold' },
      { KR: '광폭화', EN: 'Frenzy' },
      { KR: '폭주 연격', EN: 'Rampage' },
      { KR: '피의 광란', EN: 'Blood Rampage' },
    ],
    skillDesc: [
      { KR: '10초간 콤보가 끊기지 않음', EN: 'Combo never breaks for 10s' },
      { KR: '20초간 콤보 유지, 데미지 1.5배', EN: 'Hold combo 20s, damage x1.5' },
      { KR: '30초간 콤보 유지, 데미지 2배, 끝날 때 10콤보당 4 폭발', EN: 'Hold combo 30s, damage x2, burst 4 per 10 combo' },
      { KR: '30초간 콤보 유지, 데미지 3배, 끝날 때 10콤보당 10 폭발', EN: 'Hold combo 30s, damage x3, burst 10 per 10 combo' },
    ],
  },
  ALCHEMY: {
    name: { KR: '연금술', EN: 'Alchemy' },
    concept: { KR: '변환, 흡수', EN: 'Transmute and drain' },
    skills: [
      { KR: '변성', EN: 'Transmute' },
      { KR: '흡혈 변성', EN: 'Vampiric Transmute' },
      { KR: '황금 변성', EN: 'Golden Transmute' },
      { KR: '현자의 돌', EN: "Philosopher's Stone" },
    ],
    skillDesc: [
      { KR: '방해줄 칸을 전부 L/J 칸으로 바꿈', EN: 'Turn all garbage cells into L/J cells' },
      { KR: '변성 + 바꾼 칸 1개당 체력 +1', EN: 'Transmute, +1 HP per cell' },
      { KR: '흡혈 변성 + 바꾼 칸 1개당 골드 +2', EN: 'Vampiric, +2 gold per cell' },
      { KR: '황금 변성 + 체력·골드 2배, 바꾼 칸 1개당 적에게 2 데미지', EN: 'Golden Transmute with double HP and gold, plus 2 damage per cell' },
    ],
  },
};

/** 지금 골드로 바로 올릴 수 있는 강화 수 (블록 계열 + 기본 강화) */
export const countAffordable = (gold: number, levels: Levels, base: BaseLevels, mastery: Family | null = null, baseCap = BASE_MAX_LEVEL, endless = false) =>
  FAMILIES.filter(f => levels[f] < maxLevelFor(f, mastery, endless) && upgradeCost(levels[f] + 1) <= gold).length
  + BASE_STATS.filter(s => base[s] < baseCap && baseUpgradeCost(base[s] + 1) <= gold).length;

/** 가장 싼 다음 강화 비용 (모두 최대면 Infinity) */
export const cheapestUpgrade = (levels: Levels, base: BaseLevels, mastery: Family | null = null, baseCap = BASE_MAX_LEVEL, endless = false) => Math.min(
  ...FAMILIES.filter(f => levels[f] < maxLevelFor(f, mastery, endless)).map(f => upgradeCost(levels[f] + 1)),
  ...BASE_STATS.filter(s => base[s] < baseCap).map(s => baseUpgradeCost(base[s] + 1)),
);
