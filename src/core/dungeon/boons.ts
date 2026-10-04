import type { BaseLevels, Levels } from '../battle/upgrades';

export type BoonId = 'GOLD' | 'WEAK' | 'RISK';

type L = { KR: string; EN: string };

/**
 * 런을 시작할 때 고르는 특전 (2026-09-28 개편).
 *
 * 네 칸 중 앞의 두 칸은 늘 같다. 골드 한 뭉치와, 첫 다섯 싸움을 거저 가져가는 특전이다.
 * 뒤의 두 칸은 대가가 따르는 특전에서 무작위로 뽑는다. 무엇을 내주고 무엇을 챙길지 고르게 한다.
 */
export type Boon = {
  id: BoonId;
  name: L;
  desc: L;

  // ── 얻는 것 ──
  gold?: number;
  /** 시작 블록 변화. 음수면 그만큼 덜 가지고 시작한다. */
  blocks?: number;
  tickets?: number;
  /** 무작위 장신구 수 */
  trinkets?: number;
  /** 정해진 장신구 하나 */
  trinket?: string;
  /** 계열 강화를 이 레벨에서 시작한다 */
  levels?: Partial<Levels>;
  /** 기본 강화를 이 레벨에서 시작한다 */
  base?: Partial<BaseLevels>;
  /** 처음 만나는 이만큼의 적이 체력 1로 나온다 */
  weakFoes?: number;

  // ── 대가 ──
  /** 최대 체력 변화 */
  maxHp?: number;
  /** 시작 체력을 최대 체력의 이 비율로 깎는다 */
  hpRatio?: number;
  /** 저주 미노가 섞이는 전투 수 */
  curse?: number;
  /** 상점 값에 곱하는 값 */
  shopMarkup?: number;
  /** 캠프파이어를 쓸 수 없다 */
  noCamp?: boolean;
  /** 모든 전투에서 적의 공격 줄이 이만큼 늘어난다 */
  extraGarbage?: number;
  /** 이 막이 되기 전에는 상점을 쓸 수 없다 */
  noShopUntilAct?: number;
  /** 천장 충돌 피해에 곱하는 값 */
  topOutMult?: number;
  /** 홀드를 쓸 수 없다 */
  lockHold?: boolean;
  /** 다음 블록을 이만큼만 본다 */
  previewLimit?: number;
  /** 낙하 속도에 곱하는 값 (1보다 크면 빨라진다) */
  gravityMult?: number;
};

const b = (
  id: BoonId,
  name: [string, string],
  desc: [string, string],
  rest: Omit<Boon, 'id' | 'name' | 'desc'>,
): Boon => ({ id, name: { KR: name[0], EN: name[1] }, desc: { KR: desc[0], EN: desc[1] }, ...rest });

/** 늘 나오는 두 칸 */
/** 늘 나오는 두 칸 */
export const FIXED_BOONS: Boon[] = [
  b('GOLD', ['상인의 전대', "Merchant's Belt"],
    ['골드 350으로 시작한다', 'Start with 350 gold'],
    { gold: 350 }),
  b('WEAK', ['선대의 가호', "Forebear's Blessing"],
    ['처음 만나는 적 4마리가 체력 1로 나온다', 'The first 4 foes appear at 1 HP'],
    { weakFoes: 4 }),
];

/**
 * 대가가 따르는 특전 (2026-09-30 개편).
 * 뒤의 두 칸에 서로 다른 것 두 개가 뽑힌다.
 */
export const RISK_BOONS: Boon[] = [
  b('RISK', ['도박꾼의 계약', "Gambler's Pact"],
    ['골드 700, 대신 블록 2개를 덜 가진다', '700 gold, but 2 fewer blocks'],
    { gold: 700, blocks: -2 }),

  b('RISK', ['광신도의 맹세', "Zealot's Oath"],
    ['무료 강화권 4장, 대신 최대 체력 -30', '4 free tickets, but -30 max HP'],
    { tickets: 4, maxHp: -30 }),

  b('RISK', ['약탈자의 짐', "Raider's Load"],
    ['블록 8개와 골드 100, 대신 최대 체력 -20', '8 blocks and 100 gold, but -20 max HP'],
    { blocks: 8, gold: 100, maxHp: -20 }),

  b('RISK', ['유물 사냥꾼의 손', "Relic Hunter's Hand"],
    ['장신구 1개, 대신 최대 체력 -15', '1 trinket, but -15 max HP'],
    { trinkets: 1, maxHp: -15 }),

  b('RISK', ['저주받은 유산', 'Cursed Inheritance'],
    ['장신구 2개, 대신 다음 전투 4번에 저주 미노', '2 trinkets, but cursed pieces for 4 fights'],
    { trinkets: 2, curse: 4 }),

  b('RISK', ['연금술사의 가방', "Alchemist's Bag"],
    ['무료 강화권 2장과 골드 70, 대신 최대 체력 -15', '2 tickets and 70 gold, but -15 max HP'],
    { tickets: 2, gold: 70, maxHp: -15 }),

  b('RISK', ['피의 맹약', 'Blood Covenant'],
    ['최대 체력 +60, 대신 절반만 채우고 시작한다', '+60 max HP, but start at half'],
    { maxHp: 60, hpRatio: 0.5 }),

  b('RISK', ['굶주린 개척자', 'Starving Delver'],
    ['블록 12개, 대신 3막까지 상점을 쓸 수 없다', '12 blocks, but no shops until act 4'],
    { blocks: 12, noShopUntilAct: 4 }),

  b('RISK', ['무너진 무릎', 'Broken Knees'],
    ['드릴 계열 Lv5로 시작, 대신 다음 전투 4번에 저주 미노', 'Start Drill at Lv5, but cursed pieces for 4 fights'],
    { levels: { DRILL: 5 }, curse: 4 }),

  b('RISK', ['파산한 상인', 'Bankrupt Merchant'],
    ['상인의 저울과 골드 150, 대신 상점 값이 50% 오른다', "Merchant's Scale and 150 gold, but shops cost 50% more"],
    { trinket: 'merchants_scale', gold: 150, shopMarkup: 1.5 }),

  b('RISK', ['불면의 서약', 'Sleepless Vow'],
    ['무료 강화권 6장, 대신 던전에 캠프파이어가 나오지 않는다', '6 free tickets, but no campfires appear'],
    { tickets: 6, noCamp: true }),

  b('RISK', ['깨진 방벽', 'Broken Rampart'],
    ['장신구 1개와 블록 2개, 골드 150. 대신 모든 전투에서 방해줄 +8',
      '1 trinket, 2 blocks and 150 gold, but +8 garbage lines every fight'],
    { trinkets: 1, blocks: 2, gold: 150, extraGarbage: 8 }),

  b('RISK', ['야윈 몸', 'Wasted Frame'],
    ['기본 강화를 전부 Lv3로 시작, 대신 다음 전투 3번에 저주 미노', 'All base upgrades at Lv3, but cursed pieces for 3 fights'],
    { base: { SINGLE: 3, MULTI: 3, TSPIN: 3, COMBO: 3 }, curse: 3 }),

  b('RISK', ['폭식가의 계약', "Glutton's Pact"],
    ['골드 1000, 대신 최대 체력 -25와 저주 4번', '1000 gold, but -25 max HP and 4 cursed fights'],
    { gold: 1000, maxHp: -25, curse: 4 }),

  b('RISK', ['절름발이 걸음', 'Lame Gait'],
    ['골드 400, 대신 블록 2개를 덜 가지고 최대 체력 -10', '400 gold, but 2 fewer blocks and -10 max HP'],
    { gold: 400, blocks: -2, maxHp: -10 }),

  b('RISK', ['순교자의 길', "Martyr's Road"],
    ['최대 체력 +100, 대신 체력 1로 시작한다', '+100 max HP, but start at 1 HP'],
    { maxHp: 100, hpRatio: 0 }),

  // ── 2026-09-30에 더한 것들 ──
  b('RISK', ['유리 심장', 'Glass Heart'],
    ['최대 체력 +40, 대신 천장 충돌 피해가 두 배가 된다', '+40 max HP, but top-out damage is doubled'],
    { maxHp: 40, topOutMult: 2 }),

  b('RISK', ['굳은 손가락', 'Stiff Fingers'],
    ['골드 250과 블록 4개, 대신 홀드를 쓸 수 없다', '250 gold and 4 blocks, but you cannot hold'],
    { gold: 250, blocks: 4, lockHold: true }),

  b('RISK', ['좁은 시야', 'Narrow Sight'],
    ['골드 300과 무료 강화권 2장, 대신 다음 블록을 2개만 본다', '300 gold and 2 tickets, but you only see 2 next pieces'],
    { gold: 300, tickets: 2, previewLimit: 2 }),

  b('RISK', ['무거운 발', 'Heavy Feet'],
    ['블록 10개와 골드 200, 대신 낙하가 1.5배 빨라진다', '10 blocks and 200 gold, but gravity is 1.5x faster'],
    { blocks: 10, gold: 200, gravityMult: 1.5 }),

  b('RISK', ['울림의 서약', 'Resonant Vow'],
    ['울림돌과 골드 100, 대신 다음 전투 3번에 저주 미노', 'Resonant Stone and 100 gold, but cursed pieces for 3 fights'],
    { trinket: 'resonant_stone', gold: 100, curse: 3 }),

  b('RISK', ['한 방의 맹세', 'Oath of One Blow'],
    ['첫 일격의 반지와 블록 3개, 대신 최대 체력 -20', 'Ring of First Strike and 3 blocks, but -20 max HP'],
    { trinket: 'first_strike_ring', blocks: 3, maxHp: -20 }),

  b('RISK', ['파도를 삼킨 자', 'Wave Swallower'],
    ['대방파제, 대신 최대 체력 -35', 'Great Breakwater, but -35 max HP'],
    { trinket: 'great_breakwater', maxHp: -35 }),

  b('RISK', ['어둠의 계약', 'Pact of Dark'],
    ['장신구 1개와 무료 강화권 3장, 대신 방해줄 +3과 저주 2번',
      '1 trinket and 3 tickets, but +3 garbage lines and 2 cursed fights'],
    { trinkets: 1, tickets: 3, extraGarbage: 3, curse: 2 }),
];

/** 서로 다른 n개를 뽑는다 */
const pickSome = (list: Boon[], n: number): Boon[] => {
  const rest = [...list];
  const out: Boon[] = [];
  for (let i = 0; i < n && rest.length > 0; i++) {
    out.push(...rest.splice(Math.floor(Math.random() * rest.length), 1));
  }
  return out;
};

/** 이번 런에 보여줄 특전 4개. 앞 둘은 고정, 뒤 둘은 대가가 따르는 것들. */
export const rollBoons = (): Boon[] => [...FIXED_BOONS, ...pickSome(RISK_BOONS, 2)];
