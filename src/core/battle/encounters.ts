import { pick, randInt, shuffle, uid } from '../random';
import type { TrialId, TrialPenaltyId } from './trial';
import { ascensionRules } from './ascension';

export type EncounterKind = 'NORMAL' | 'ELITE' | 'BOSS';

export type ModifierId =
  | 'PREVIEW_LOCK' | 'HOLD_LOCK' | 'HASTE' | 'MIRROR' | 'ARMOR'
  | 'STICKY' | 'T_ARMOR' | 'HEX';

type L = { KR: string; EN: string };

/** 막별 변형 규칙 수치 (기획안 1-3-2) */
export type ModifierParams = {
  /** 예지 봉인: 보이는 미리보기 수 */
  previewCount: number;
  /** 가속: 낙하 속도 배수 */
  hasteMul: number;
  /** 거울: 반전 간격 [최소, 최대] */
  mirrorMs: [number, number];
  /** 주술사: 미노 n개마다 저주 미노 1개 */
  hexEvery: number;
};

// 2026-09-30 강화: 예지 봉인과 가속을 훨씬 매섭게 잡았다
const PARAMS_BY_ACT: ModifierParams[] = [
  { previewCount: 1, hasteMul: 3.0, mirrorMs: [25000, 25000], hexEvery: 10 },
  { previewCount: 1, hasteMul: 4.0, mirrorMs: [15000, 20000], hexEvery: 10 },
  { previewCount: 1, hasteMul: 4.5, mirrorMs: [10000, 20000], hexEvery: 10 },
  { previewCount: 0, hasteMul: 5.0, mirrorMs: [10000, 15000], hexEvery: 10 },
  { previewCount: 0, hasteMul: 5.5, mirrorMs: [10000, 10000], hexEvery: 7 },
];

export const modifierParams = (act: number): ModifierParams =>
  PARAMS_BY_ACT[Math.max(1, Math.min(act, PARAMS_BY_ACT.length)) - 1];

/** 이 막부터 무작위 변형 규칙으로 나올 수 있다 */
const MODIFIER_FROM_ACT: Record<ModifierId, number> = {
  PREVIEW_LOCK: 1, HOLD_LOCK: 1, HASTE: 1, MIRROR: 1, ARMOR: 1,
  STICKY: 3, T_ARMOR: 4, HEX: 4,
};

/** 보스 전용 (엘리트에게는 나오지 않음) */
const BOSS_ONLY: ModifierId[] = ['T_ARMOR', 'HEX'];

/** 함께 나오면 안 되는 조합 */
const CONFLICTS: [ModifierId, ModifierId][] = [['T_ARMOR', 'ARMOR'], ['T_ARMOR', 'STICKY']];

const seconds = (ms: number) => Math.round(ms / 1000);

export const MODIFIERS: Record<ModifierId, { name: L; desc: (p: ModifierParams) => L }> = {
  PREVIEW_LOCK: {
    name: { KR: '예지 봉인', EN: 'Blind Sight' },
    desc: p => (p.previewCount > 0
      ? { KR: `다음 미노 ${p.previewCount}개만 보임`, EN: `Only ${p.previewCount} next piece(s) shown` }
      : { KR: '다음 미노가 보이지 않음', EN: 'Next pieces hidden' }),
  },
  HOLD_LOCK: {
    name: { KR: '홀드 봉인', EN: 'Hold Seal' },
    desc: () => ({ KR: '홀드 사용 불가', EN: 'Hold disabled' }),
  },
  HASTE: {
    name: { KR: '가속', EN: 'Haste' },
    desc: p => ({ KR: `낙하 속도 ×${p.hasteMul}`, EN: `Gravity ×${p.hasteMul}` }),
  },
  MIRROR: {
    name: { KR: '거울', EN: 'Mirror' },
    desc: p => {
      const [a, b] = p.mirrorMs.map(seconds);
      const span = a === b ? `${a}` : `${a}~${b}`;
      return { KR: `${span}초마다 보드 좌우 반전`, EN: `Board flips every ${span}s` };
    },
  },
  ARMOR: {
    name: { KR: '갑옷', EN: 'Armor' },
    desc: () => ({ KR: '싱글·더블 데미지 0', EN: 'Singles & doubles deal 0' }),
  },
  STICKY: {
    name: { KR: '접착제', EN: 'Glue' },
    desc: () => ({ KR: '바닥에 닿는 즉시 고정', EN: 'Pieces lock on contact' }),
  },
  T_ARMOR: {
    name: { KR: 'T갑옷', EN: 'T-Armor' },
    desc: () => ({ KR: 'T-스핀으로만 줄 데미지 (스킬 데미지는 들어감)', EN: 'Only T-spins deal line damage (skills still hit)' }),
  },
  HEX: {
    name: { KR: '주술사', EN: 'Hex' },
    desc: p => ({ KR: `미노 ${p.hexEvery}개마다 5칸 저주 미노`, EN: `A 5-cell cursed piece every ${p.hexEvery} pieces` }),
  },
};

/** 무작위 변형 규칙 n개. 막 제한과 금지 조합을 지킨다 */
export const rollModifiers = (act: number, count: number, opts: { bossOnly?: boolean; fixed?: ModifierId[] } = {}): ModifierId[] => {
  const picked = [...(opts.fixed ?? [])];
  const pool = shuffle((Object.keys(MODIFIER_FROM_ACT) as ModifierId[]).filter(m =>
    MODIFIER_FROM_ACT[m] <= act && (opts.bossOnly || !BOSS_ONLY.includes(m))));
  for (const m of pool) {
    if (picked.length >= count + (opts.fixed?.length ?? 0)) break;
    if (picked.includes(m)) continue;
    if (CONFLICTS.some(([x, y]) => (m === x && picked.includes(y)) || (m === y && picked.includes(x)))) continue;
    picked.push(m);
  }
  return picked;
};

/** UI에서 아이콘으로 매핑한다 (components/common/GameIcons.tsx) */
export type EnemyIconId =
  | 'slime' | 'goblin' | 'skeleton' | 'orc' | 'knight' | 'gargoyle' | 'apostle' | 'golem' | 'wraith'
  | 'troll' | 'warden' | 'hunter' | 'slimeKing' | 'commander' | 'sovereign';

/** 보스 변형 규칙: 고정 목록, 또는 random개를 막 규칙 안에서 뽑는다 */
type BossDef = EnemyDef & { mods: ModifierId[]; random?: number; phase2?: ModifierId[] };

/**
 * 일반 몬스터 유형. 막이 오를수록 강한 유형이 추가된다.
 * - hpMul, intervalMul: 막 기본값에 곱한다
 * - lines: 공격 줄 수 [최소, 최대]에 더한다
 */
export type Archetype = 'STANDARD' | 'TANK' | 'SWIFT' | 'STRIKER' | 'REGEN' | 'FRENZY' | 'IRONCLAD' | 'BOMBER';

export type ArchetypeDef = {
  name: { KR: string; EN: string };
  desc: { KR: string; EN: string };
  /** 처음 나오는 막 */
  fromAct: number;
  hpMul: number;
  intervalMul: number;
  lines: [number, number];
  /** 3초간 맞지 않으면 초당 최대 체력의 이 비율만큼 회복 */
  regenPerSec?: number;
  /** 체력이 이 비율 이하가 되면 공격 주기에 frenzyMul을 곱한다 */
  frenzyBelow?: number;
  frenzyMul?: number;
  /** 줄 제거 데미지를 한 번에 이만큼 깎는다 (스킬 데미지는 그대로) */
  flatArmor?: number;
  /** n번째 공격마다 방해줄 2배 */
  bombardEvery?: number;
};

export const ARCHETYPES: Record<Archetype, ArchetypeDef> = {
  STANDARD: {
    name: { KR: '보통', EN: 'Standard' }, desc: { KR: '특별한 점 없음', EN: 'Nothing special' },
    fromAct: 1, hpMul: 1, intervalMul: 1, lines: [0, 0],
  },
  TANK: {
    name: { KR: '튼튼함', EN: 'Tank' }, desc: { KR: '체력 높음, 공격 약함', EN: 'High HP, weak attacks' },
    fromAct: 1, hpMul: 1.4, intervalMul: 1.1, lines: [-1, -1],
  },
  SWIFT: {
    name: { KR: '재빠름', EN: 'Swift' }, desc: { KR: '체력 낮음, 공격이 잦음', EN: 'Low HP, frequent attacks' },
    fromAct: 1, hpMul: 0.8, intervalMul: 0.65, lines: [0, -1],
  },
  STRIKER: {
    name: { KR: '강타', EN: 'Striker' }, desc: { KR: '공격이 느리지만 무거움', EN: 'Slow but heavy attacks' },
    fromAct: 2, hpMul: 0.9, intervalMul: 1.2, lines: [1, 1],
  },
  REGEN: {
    name: { KR: '재생', EN: 'Regen' }, desc: { KR: '3초간 안 맞으면 초당 체력 2% 회복', EN: 'Heals 2%/s after 3s without damage' },
    fromAct: 3, hpMul: 1, intervalMul: 1, lines: [0, 0], regenPerSec: 0.02,
  },
  FRENZY: {
    name: { KR: '광란', EN: 'Frenzy' }, desc: { KR: '체력 50% 이하에서 공격 속도 1.7배', EN: 'Attacks 1.7x faster below 50% HP' },
    fromAct: 4, hpMul: 1, intervalMul: 1, lines: [0, 0], frenzyBelow: 0.5, frenzyMul: 0.6,
  },
  IRONCLAD: {
    name: { KR: '철벽', EN: 'Ironclad' }, desc: { KR: '줄 제거 데미지 -2 (한 번에 크게 지울수록 유리)', EN: 'Line damage -2 per hit, big clears win' },
    fromAct: 4, hpMul: 1.1, intervalMul: 1, lines: [0, 0], flatArmor: 2,
  },
  BOMBER: {
    name: { KR: '폭격', EN: 'Bomber' }, desc: { KR: '3번째 공격마다 방해줄 2배', EN: 'Every 3rd attack sends double lines' },
    fromAct: 5, hpMul: 0.9, intervalMul: 1, lines: [0, 0], bombardEvery: 3,
  },
};

/** 막마다 유형 특성이 조금씩 강해진다 (1막 1.0 → 5막 1.2) */
export const archetypeStrength = (act: number) => 1 + 0.05 * (Math.max(1, act) - 1);

export interface EnemyDef {
  name: { KR: string; EN: string };
  icon: EnemyIconId;
  hp: number;
  archetype?: Archetype;
}

export interface Encounter {
  id: string;
  kind: EncounterKind;
  act: number;
  enemy: EnemyDef;
  maxHp: number;
  attackIntervalMs: number;
  attackLines: [number, number];
  modifiers: ModifierId[];
  weakened: boolean;
  /** 합쳐진 방 이름 (몬스터 무리, 야습 등) */
  title: { KR: string; EN: string } | null;
  /** 골드 보상 배수 (무리일수록 커진다) */
  rewardMult: number;
  /** 이 시간이 지나면 광폭화 (보스만) */
  enrageMs: number | null;
  /** 이 막에서 몇 번째 전투인가 (1부터) */
  stage: number;
  /** 일반 몬스터 유형 */
  archetype: Archetype | null;
  /** 체력 50% 이하에서 추가되는 변형 규칙 (최종 보스) */
  phase2Modifiers: ModifierId[];
  /** 합쳐진 방에서 이 전투가 주는 결과 (시작 전 설명에 표시) */
  roomNotes: { KR: string; EN: string }[];
  /** 시련의 방이면 과제 종류. 전투가 아니라 과제를 풀고 빠져나간다. */
  trial: TrialId | null;
  /** 시련을 못 풀었을 때 치르는 대가 */
  trialPenalty: TrialPenaltyId | null;
}

/** 2페이즈가 시작되는 체력 비율 */
export const PHASE2_HP_RATIO = 0.5;

/** 광폭화: 공격 간격 절반, 방해줄 +2. 막이 올라갈수록 더 빨리 광폭화한다. */
export const ENRAGE_MS_BY_ACT = [180000, 150000, 120000, 90000, 60000];

/** 그 막의 보스가 광폭화하기까지 걸리는 시간 */
export const enrageMsForAct = (act: number) => {
  const base = ENRAGE_MS_BY_ACT[Math.max(1, Math.min(act, ENRAGE_MS_BY_ACT.length)) - 1];
  // 무한 막에서는 보스가 더 빨리 광폭화한다
  return Math.max(ENDLESS_ENRAGE_MIN, base - ENDLESS_ENRAGE_STEP * endlessTier(act));
};
export const ENRAGE_INTERVAL_MULT = 0.5;
export const ENRAGE_EXTRA_LINES = 2;

const e = (KR: string, EN: string, icon: EnemyIconId, hp: number): EnemyDef => ({ name: { KR, EN }, icon, hp });

/** 막별 일반 몬스터 기본 체력. 유형 배수가 곱해진다 */
/** 2026-09-17 기본 데미지 하향에 맞춰 파밍 기준 처치 시간이 유지되도록 낮춤 (이전 70 / 195 / 320 / 450 / 580) */
// 2026-09-19: 1막 몬스터가 너무 빨리 죽어서 기본값을 올렸다 (스테이지 배수와 함께 적용된다)
// 2026-09-19 밸런스 패치: 3막부터 체력을 크게 올렸다 (이전 130 / 190 / 260)
const NORMAL_BASE_HP = [24, 70, 300, 440, 600];

const n = (KR: string, EN: string, icon: EnemyIconId, archetype: Archetype): EnemyDef =>
  ({ name: { KR, EN }, icon, hp: 0, archetype });

const NORMAL_ENEMIES: EnemyDef[][] = [
  [
    n('해골 병사', 'Skeleton', 'skeleton', 'STANDARD'),
    n('슬라임', 'Slime', 'slime', 'TANK'),
    n('고블린 척후병', 'Goblin Scout', 'goblin', 'SWIFT'),
  ],
  [
    n('저주받은 기사', 'Cursed Knight', 'knight', 'TANK'),
    n('가고일', 'Gargoyle', 'gargoyle', 'SWIFT'),
    n('오크 전사', 'Orc Warrior', 'orc', 'STRIKER'),
  ],
  [
    n('심연 골렘', 'Abyss Golem', 'golem', 'TANK'),
    n('그림자 암살자', 'Shadow Assassin', 'wraith', 'SWIFT'),
    n('망령 마법사', 'Wraith Mage', 'wraith', 'STRIKER'),
    n('공허의 사도', 'Void Apostle', 'apostle', 'REGEN'),
  ],
  [
    n('심연 박쥐떼', 'Abyss Bats', 'gargoyle', 'SWIFT'),
    n('해골 마법사', 'Bone Mage', 'skeleton', 'STRIKER'),
    n('미친 오우거', 'Mad Ogre', 'orc', 'FRENZY'),
    n('타락한 성기사', 'Fallen Paladin', 'knight', 'IRONCLAD'),
  ],
  [
    n('밤의 망령', 'Night Wraith', 'wraith', 'SWIFT'),
    n('고대 골렘', 'Ancient Golem', 'golem', 'REGEN'),
    n('공허 파수꾼', 'Void Sentinel', 'apostle', 'IRONCLAD'),
    n('피의 광신도', 'Blood Zealot', 'goblin', 'FRENZY'),
    n('공허 포격수', 'Void Bombardier', 'gargoyle', 'BOMBER'),
  ],
];

// 3막부터는 일반 몬스터 강화에 맞춰 엘리트도 함께 올렸다 (이전 210 / 305 / 360)
const ELITE_ENEMIES: EnemyDef[] = [
  e('트롤 대장', 'Troll Chief', 'troll', 58),
  e('흑철 수호자', 'Black Iron Warden', 'warden', 140),
  e('공허 사냥꾼', 'Void Hunter', 'hunter', 420),
  e('심연 군주', 'Abyss Lord', 'troll', 620),
  e('공허 집행자', 'Void Executioner', 'hunter', 840),
];

const b = (KR: string, EN: string, icon: EnemyIconId, mods: ModifierId[], extra: Partial<BossDef> = {}): BossDef =>
  ({ name: { KR, EN }, icon, hp: 0, mods, ...extra });

/** 막별 보스 후보. 막마다 한 명이 무작위로 나온다 (기획안 1-3-2) */
const BOSSES: BossDef[][] = [
  [
    b('거대 슬라임 왕', 'Slime King', 'slimeKing', ['HOLD_LOCK', 'MIRROR']),
    b('공허 기사단장', 'Void Commander', 'commander', ['ARMOR', 'HASTE']),
    b('심연의 여왕', 'Abyss Queen', 'apostle', ['PREVIEW_LOCK', 'HASTE']),
  ],
  [
    b('망각의 용', 'Oblivion Dragon', 'orc', [], { random: 2 }),
    b('공허의 군주', 'Void Sovereign', 'sovereign', ['ARMOR', 'HOLD_LOCK']),
    b('핏빛 기사', 'Crimson Knight', 'knight', ['MIRROR', 'PREVIEW_LOCK']),
  ],
  [
    b('황혼의 사령관', 'Twilight Marshal', 'commander', [], { random: 3 }),
    b('영혼 수확자', 'Soul Reaper', 'wraith', ['STICKY', 'MIRROR', 'HASTE']),
    b('염화의 골렘', 'Blaze Golem', 'golem', ['PREVIEW_LOCK', 'HOLD_LOCK']),
  ],
  [
    b('뒤틀린 주술사', 'Twisted Hexer', 'apostle', ['HEX', 'PREVIEW_LOCK', 'MIRROR']),
    b('강철 거신', 'Iron Colossus', 'warden', ['ARMOR', 'STICKY', 'HASTE']),
    b('나선의 마녀', 'Spiral Witch', 'wraith', ['T_ARMOR', 'MIRROR']),
  ],
  [
    b('공허의 화신', 'Void Incarnate', 'sovereign', ['HASTE', 'HEX', 'T_ARMOR'], { phase2: ['MIRROR'] }),
  ],
];

/**
 * 파밍한 강화 수준에서 광폭화 전에 잡히도록 맞춘 값. 광폭화까지 걸리는 시간은 막마다 다르다 (ENRAGE_MS_BY_ACT).
 * 2026-09-17 기본 데미지 하향과 처치 시간 모델 보정에 맞춰 낮춤 (이전 420 / 760 / 1150 / 1400 / 1600).
 */
// 2026-09-19 밸런스 패치: 1막 보스가 너무 쉬워서 크게 올렸고, 나머지 막도 몬스터 강화에 맞춰 올렸다
// (이전 120 / 240 / 370 / 505 / 580)
const BOSS_HP = [200, 300, 480, 620, 780];

const ATTACK_BY_ACT: { interval: number; lines: [number, number] }[] = [
  { interval: 11000, lines: [1, 2] },
  { interval: 9000, lines: [1, 3] },
  { interval: 8000, lines: [2, 3] },
  { interval: 7500, lines: [2, 3] },
  { interval: 7000, lines: [2, 4] },
];


export const WEAKEN_RATIO = 0.7;

/**
 * 무한 모드 (2026-09-29).
 *
 * 정해진 막은 5막에서 끝난다. 그 뒤로는 5막의 자료를 그대로 쓰되,
 * 막이 하나 지날 때마다 적이 조금씩 더 세진다. 보상도 같이 오르지만 적이 더 가파르다.
 * 언젠가는 막히는 것이 이 모드의 목적이다.
 */
export const ENDLESS_FROM_ACT = 5;

/** 6막이면 1, 7막이면 2. 정해진 막 안에서는 0이다. */
export const endlessTier = (act: number) => Math.max(0, act - ENDLESS_FROM_ACT);

/** 무한 막마다 적 체력에 더해지는 비율 */
export const ENDLESS_HP_STEP = 0.35;
/** 무한 막마다 공격 간격에 곱하는 값 */
export const ENDLESS_INTERVAL_STEP = 0.95;
/** 공격 간격이 더는 짧아지지 않는 하한 */
export const ENDLESS_INTERVAL_MIN = 0.6;
/** 두 막마다 방해줄이 한 줄 늘어난다 */
export const ENDLESS_LINES_EVERY = 2;
/** 무한 막마다 골드에 더해지는 비율 */
export const ENDLESS_GOLD_STEP = 0.3;
/** 무한 막의 보스가 광폭화하기까지 줄어드는 시간 */
export const ENDLESS_ENRAGE_STEP = 5000;
export const ENDLESS_ENRAGE_MIN = 30000;

/** 스테이지 1당 일반·엘리트 체력 배수 */
export const STAGE_HP_STEP = 0.22;
/** 스테이지 1당 공격 간격이 짧아지는 비율 (최대 30%까지) */
export const STAGE_INTERVAL_STEP = 0.05;
export const STAGE_INTERVAL_MIN = 0.7;
/** 이 스테이지 수마다 공격 줄이 1줄 늘어난다 */
export const STAGE_LINES_EVERY = 4;

type EncounterOptions = {
  weakened?: boolean;
  /** 시련의 방이면 과제와 대가를 함께 넘긴다 */
  trial?: TrialId | null;
  trialPenalty?: TrialPenaltyId | null;
  /** 저주에 걸린 상태면 이 전투에 저주 미노가 섞인다 */
  cursed?: boolean;
  /** 이 막에서 몇 번째 전투인가 (1부터) */
  stage?: number;
  hpBonus?: number;
  extraLines?: number;
  /** 공격 간격에 곱하는 값. 1보다 크면 느려진다. */
  intervalMul?: number;
  rewardMult?: number;
  title?: { KR: string; EN: string } | null;
  roomNotes?: { KR: string; EN: string }[];
  /** 난이도 모드 단계 (0이면 난이도 모드가 아니다) */
  ascension?: number;
};

export const createEncounter = (kind: EncounterKind, act: number, opts: EncounterOptions = {}): Encounter => {
  const a = Math.max(1, Math.min(BOSSES.length, act)) - 1;
  let phase2Modifiers: ModifierId[] = [];
  const base = ATTACK_BY_ACT[a];
  let enemy: EnemyDef;
  let hpMul = 1;
  let interval = base.interval;
  let lines: [number, number] = base.lines;
  let modifiers: ModifierId[] = [];
  let archetype: Archetype | null = null;
  const asc = ascensionRules(opts.ascension ?? 0);

  switch (kind) {
    case 'NORMAL': {
      enemy = pick(NORMAL_ENEMIES[a]);
      archetype = enemy.archetype ?? 'STANDARD';
      const def = ARCHETYPES[archetype];
      const k = archetypeStrength(act);
      // 특성은 막이 오를수록 1에서 더 멀어진다 (체력이 높은 유형은 더 높게, 빠른 유형은 더 빠르게)
      const scale = (m: number) => 1 + (m - 1) * k;
      hpMul = scale(def.hpMul);
      enemy = { ...enemy, hp: NORMAL_BASE_HP[a] };
      interval = Math.round(interval * scale(def.intervalMul));
      const min = Math.max(1, lines[0] + def.lines[0]);
      lines = [min, Math.max(min, lines[1] + def.lines[1] + (def.lines[1] > 0 && act >= 4 ? 1 : 0))];
      break;
    }
    case 'ELITE':
      enemy = ELITE_ENEMIES[a];
      interval = Math.round(interval * 0.9);
      lines = [lines[0] + 1, lines[1] + 1];
      // 엘리트는 막과 상관없이 변형 규칙 하나만 건다 (2026-09-28)
      modifiers = rollModifiers(act, 1 + asc.eliteMods);
      // 난이도 모드 8단계부터 엘리트가 저주 미노까지 던진다
      if (asc.eliteHex && !modifiers.includes('HEX')) modifiers = [...modifiers, 'HEX'];
      break;
    case 'BOSS': {
      const boss = pick(BOSSES[a]);
      enemy = { name: boss.name, icon: boss.icon, hp: BOSS_HP[a] };
      interval = Math.round(interval * 0.85);
      lines = [lines[0] + 1, lines[1] + 1];
      // 보스마다 변형 규칙이 고정이고, 일부는 막 규칙 안에서 무작위로 뽑는다.
      // 심연에서는 층수만큼 규칙이 하나씩 더 붙는다.
      const extraMods = (boss.random ?? 0) + endlessTier(act) + asc.bossMods;
      modifiers = extraMods > 0
        ? rollModifiers(act, extraMods, { bossOnly: true, fixed: boss.mods })
        : [...boss.mods];
      phase2Modifiers = boss.phase2 ?? [];
      break;
    }
  }

  // 같은 막 안에서 전투를 거듭할수록 체력과 공격이 오른다 (보스는 제외)
  const stage = Math.max(1, opts.stage ?? 1);
  if (kind !== 'BOSS' && stage > 1) {
    const steps = stage - 1;
    hpMul *= 1 + STAGE_HP_STEP * steps;
    interval = Math.round(interval * Math.max(STAGE_INTERVAL_MIN, 1 - STAGE_INTERVAL_STEP * steps));
    const add = Math.floor(steps / STAGE_LINES_EVERY);
    if (add > 0) lines = [lines[0] + add, lines[1] + add];
  }

  // 시련에서 저주를 받았으면 다음 전투들에 저주 미노가 섞인다
  if (opts.cursed && !modifiers.includes('HEX')) modifiers = [...modifiers, 'HEX'];

  // 무한 막: 막이 지날수록 체력과 공격이 오르고 간격이 줄어든다
  const endless = endlessTier(act);
  if (endless > 0) {
    hpMul *= 1 + ENDLESS_HP_STEP * endless;
    interval = Math.round(interval * Math.max(ENDLESS_INTERVAL_MIN, ENDLESS_INTERVAL_STEP ** endless));
    const add = Math.floor(endless / ENDLESS_LINES_EVERY);
    if (add > 0) lines = [lines[0] + add, lines[1] + add];
  }

  // 난이도 모드: 단계마다 체력이 오르고 공격이 잦고 무거워진다
  if (asc.level > 0) {
    hpMul *= asc.hpMul;
    interval = Math.round(interval * asc.intervalMul);
    if (asc.extraLines > 0) lines = [lines[0] + asc.extraLines, lines[1] + asc.extraLines];
  }

  hpMul *= 1 + (opts.hpBonus ?? 0);
  if (opts.extraLines) lines = [lines[0] + opts.extraLines, lines[1] + opts.extraLines];
  if (opts.intervalMul) interval = Math.round(interval * opts.intervalMul);
  if (opts.weakened) hpMul *= WEAKEN_RATIO;

  return {
    id: uid('enc'),
    kind,
    act,
    enemy,
    maxHp: Math.max(1, Math.round(enemy.hp * hpMul)),
    attackIntervalMs: interval,
    attackLines: lines,
    modifiers,
    weakened: !!opts.weakened,
    title: opts.title ?? null,
    rewardMult: opts.rewardMult ?? 1,
    roomNotes: opts.roomNotes ?? [],
    enrageMs: kind === 'BOSS' ? enrageMsForAct(act) : null,
    stage,
    archetype,
    phase2Modifiers,
    trial: opts.trial ?? null,
    trialPenalty: opts.trialPenalty ?? null,
  };
};

export const rollAttackLines = (enc: Encounter) => randInt(enc.attackLines[0], enc.attackLines[1]);

export type BattleGrade = 'S' | 'A' | 'B';

/** 이 시간 안에, 천장 충돌 없이 이기면 S (강화 수준과 상관없이 고정) */
export const S_GRADE_MS: Record<EncounterKind, number> = { NORMAL: 40000, ELITE: 55000, BOSS: 70000 };

export const gradeBattle = (enc: Encounter, timeMs: number, topOuts: number): BattleGrade => {
  if (topOuts > 0) return 'B';
  return timeMs <= S_GRADE_MS[enc.kind] ? 'S' : 'A';
};

export const GOLD_BY_KIND: Record<EncounterKind, number> = { NORMAL: 20, ELITE: 50, BOSS: 100 };
export const GRADE_MULTIPLIER: Record<BattleGrade, number> = { S: 1.5, A: 1.2, B: 1 };

/**
 * 막이 오를수록 골드가 커진다 (2026-09-19).
 * 강화 비용은 레벨마다 30G씩 오르는데 보상이 그대로라서, 뒤로 갈수록 강화가 밀렸다.
 */
export const ACT_GOLD_MULT = [1, 1.4, 1.9, 2.5, 3.2];
/** 같은 막 안에서도 스테이지 1당 골드가 조금씩 오른다 */
export const STAGE_GOLD_STEP = 0.08;

/** 이 전투가 주는 골드 */
export const battleGoldFor = (enc: Encounter, grade: BattleGrade) => {
  const actMult = ACT_GOLD_MULT[Math.max(1, Math.min(enc.act, ACT_GOLD_MULT.length)) - 1]
    * (1 + ENDLESS_GOLD_STEP * endlessTier(enc.act));
  const stageMult = 1 + STAGE_GOLD_STEP * Math.max(0, enc.stage - 1);
  return Math.round(GOLD_BY_KIND[enc.kind] * GRADE_MULTIPLIER[grade] * enc.rewardMult * actMult * stageMult);
};
