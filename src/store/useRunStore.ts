import { create } from 'zustand';
import type { DungeonMap, DungeonModal, EventOutcome, GainItem, Marker, Rarity, RewardOption, ShopItemId, TileCard } from '../types/dungeon';
import type { Encounter } from '../core/battle/encounters';
import { battleGoldFor, createEncounter, gradeBattle } from '../core/battle/encounters';
import { ascensionRules, clampAscension } from '../core/battle/ascension';
import { START_BLOCKS, createRewardCard, createStarterDeck, rollGainCard } from '../core/dungeon/cards';
import { drawCards } from '../core/dungeon/lineReward';
import { rollBoons } from '../core/dungeon/boons';
import type { Boon } from '../core/dungeon/boons';
import { findEvent, DUNGEON_EVENTS, scaleEffect, scaledCost } from '../core/dungeon/events';
import type { EventEffect, L } from '../core/dungeon/events';
import { colsOf, generateMap } from '../core/dungeon/mapGen';
import {
  applyPlacement, canPlaceAnywhere, checkPlacement, findNewFullColumns,
  getPlacementCells, isPerfectClear, isPerfectFit,
} from '../core/dungeon/rules';
import type { PlacementError } from '../core/dungeon/rules';
import { pick, randInt, uid } from '../core/random';
import { rollTrinketChoices } from '../core/items/trinketDrops';
import { TIPS } from '../core/tips';
import { TRINKETS, TRINKET_BY_ID } from '../core/items/trinkets';
import { HAND_SOFT_CAP, trinketEffects } from '../core/items/effects';
export { HAND_SOFT_CAP };
import {
  BASE_META, BASE_STATS, FAMILIES, FAMILY_META, MASTERY_LEVEL, MAX_LEVEL, TIER_STEP, baseCapForAct, baseUpgradeCost, emptyBaseLevels, emptyLevels, maxLevelFor, upgradeCost,
} from '../core/battle/upgrades';
import type { BaseLevels, BaseStat, Family, Levels } from '../core/battle/upgrades';
import { PENALTY_META, TRIALS, TRIAL_META, TRIAL_PENALTIES, rollTrialRewards, trialSpec } from '../core/battle/trial';
import type { TrialId } from '../core/battle/trial';
import { useGameStore } from './useGameStore';
import { useStatsStore } from './useStatsStore';
import { totalLevel } from '../core/battle/upgrades';

export const FINAL_ACT = 5;

/** 이 모드는 막이 끝나지 않는다 */
export const isEndless = (mode: RunMode) => mode === 'ENDLESS';

/**
 * 화면에 보여줄 막 이름.
 * 정해진 다섯 막은 그대로 쓰고, 그 뒤로는 심연 몇 층인지로 센다.
 */
export const actLabel = (act: number, lang: 'KR' | 'EN') => {
  if (act <= FINAL_ACT) return lang === 'KR' ? `${act}막` : `Act ${act}`;
  const floor = act - FINAL_ACT;
  return lang === 'KR' ? `심연 ${floor}층` : `Abyss ${floor}`;
};
export const START_MAX_HP = 100;
export const CAMP_HEAL = 30;
/** 일반 몬스터가 블록을 떨어뜨릴 확률 */
/** 일반 몬스터가 블록을 떨어뜨릴 확률 (2026-09-19 상향) */
export const BLOCK_DROP_CHANCE = 0.95;

/** 손이 가득 찼을 때의 블록 드랍 확률 */
export const OVERFULL_DROP_CHANCE = 0.005;
/** 그중 블록을 하나 더 떨어뜨릴 확률 */
export const BLOCK_DROP_EXTRA_CHANCE = 0.25;
export const PERFECT_CLEAR_GOLD = 100;
export const SHOP_PRICES: Record<ShopItemId, number> = {
  BLOCK_MINO: 30, BLOCK_SMALL: 45, BLOCK_BIG: 60,
  TRINKET_A: 0, TRINKET_B: 0,
};
export const SHOP_HEAL = 20;
export const SHOP_DISCOUNT = 0.7;

/**
 * 블록 매입가 (2026-09-24).
 * 손에 든 블록을 상인에게 팔아 골드를 메운다. 등급이 높을수록 비싸게 쳐준다.
 */
export const SELL_PRICES: Record<Rarity, number> = { COMMON: 20, RARE: 28, EPIC: 36, LEGENDARY: 40 };

export type LogTone = 'info' | 'good' | 'bad' | 'gold';
export type LogEntry = { id: string; text: L; tone: LogTone };

export type ClearBanner = { id: string; cols: number[]; label: string; perfectFit: boolean };

export type RunStats = { turns: number; battlesWon: number; topOuts: number; columnsCleared: number };

export type BattleResult = { won: boolean; timeMs: number; topOuts: number };

/** 런 모드. NORMAL만 열려 있다 */
export type RunMode = 'NORMAL' | 'ENDLESS' | 'HARD';

/** 배치 연출: 블록이 내려앉고, 덮은 표식이 반짝인 뒤에 사건이 시작된다. */
export type PlaceAnim = {
  id: string;
  cells: { r: number; c: number }[];
  triggers: { r: number; c: number; marker: Marker }[];
  title: L | null;
  /** 관문을 뚫은 배치 */
  breached: boolean;
};

export interface RunData {
  act: number;
  turn: number;
  hp: number;
  maxHp: number;
  gold: number;
  /** 계열별 강화 레벨 */
  levels: Levels;
  /** 이 런에서 Lv20까지 열린 계열. 가장 먼저 Lv15에 닿은 계열 하나뿐이다. */
  mastery: Family | null;
  /** 시련에서 저주를 받으면 이 수만큼의 전투에 저주 미노가 섞인다 */
  cursedBattles: number;
  /** 던전 화면 아래에 띄우는 팁. 방을 하나 겪을 때마다 다음 팁으로 넘어간다. */
  tipIndex: number;
  /** 고립되어 런이 끝났다. 화면에서 정적과 문구를 보여준 뒤 결과로 넘어간다. */
  stranded: boolean;
  /** 지니고 있는 장신구. 런이 끝날 때까지 남는다. */
  trinkets: string[];
  /** 지도의 표식이 전부 보이는가 (정찰병의 지도) */
  revealed: boolean;
  /** 체력 1로 나오는 적이 몇 마리 남았는가 (선대의 가호) */
  weakFoes: number;
  /** 상점 값에 곱하는 값 (파산한 상인) */
  shopMarkup: number;
  /** 캠프파이어를 쓸 수 없다 (불면의 서약) */
  noCamp: boolean;
  /** 모든 전투에서 적 공격에 더해지는 방해줄 (깨진 방벽) */
  extraGarbage: number;
  /** 이 막이 되기 전에는 상점이 나오지 않는다 (굶주린 개척자) */
  noShopUntilAct: number;
  /** 천장 충돌 피해 배수 (유리 심장) */
  topOutMult: number;
  /** 홀드 봉인 (굳은 손가락) */
  lockHold: boolean;
  /** 다음 블록을 이만큼만 본다. 0이면 제한 없음 (좁은 시야) */
  previewLimit: number;
  /** 낙하 속도 배수 (무거운 발) */
  gravityMult: number;
  /** 새 막에 들어섰다는 연출을 띄울 막 번호. 연출이 끝나면 비운다. */
  actIntro: number | null;
  /** 기본 데미지 강화 레벨 */
  baseLevels: BaseLevels;
  /** 무료 강화권. 골드 대신 강화 1회에 쓴다 */
  tickets: number;
  /** 런 모드 */
  mode: RunMode;
  /** 난이도 모드 단계 (1~10). 다른 모드에서는 0이다. */
  ascension: number;
  /** 시작 특전 후보 4개. 하나를 고르면 런이 시작된다 */
  boons: Boon[];
  /** 고른 시작 특전 */
  boon: Boon | null;
  /** 런을 시작한 시각 (통계용) */
  startedAt: number;
  /** 이번 캠프파이어에서 무료 강화를 이미 썼는가 */
  campFreeUsed: boolean;
  /** 이 막에서 몇 번째 전투인가 (1부터). 스테이지가 오를수록 적이 세진다. */
  stage: number;
  clearCount: number;
  clearCombo: number;
  perfectClearClaimed: boolean;
  bossQueued: boolean;
  map: DungeonMap;
  gateRows: number[];
  purified: boolean[];
  /**
   * 모은 블록. 블록은 1회용이라 놓으면 사라지고, 전투·열 클리어·보상·상점으로 모은다.
   */
  hand: TileCard[];
  encounterQueue: Encounter[];
  currentEncounter: Encounter | null;
  modals: DungeonModal[];
  log: LogEntry[];
  banner: ClearBanner | null;
  stats: RunStats;
  placeAnim: PlaceAnim | null;
  /** 연출이 끝난 뒤 시작할 전투와 창 */
  deferredEncounters: Encounter[];
  deferredModals: DungeonModal[];
}

interface RunStore extends RunData {
  /** 모드를 고르고 시작 특전 화면으로 간다. 난이도 모드면 단계(1~10)도 함께 넘긴다. */
  startRun: (mode?: RunMode, ascension?: number) => void;
  /** 시작 특전을 고르고 던전으로 들어간다 */
  chooseBoon: (index: number) => void;
  abandonRun: () => void;
  placeCard: (cardId: string, rotation: number, row: number, col: number) => PlacementError | 'BUSY' | null;
  chooseReward: (modalId: string, index: number) => void;
  chooseEvent: (modalId: string, index: number) => void;
  buyShopItem: (modalId: string, item: ShopItemId) => void;
  /** 손에 든 블록을 상인에게 판다 */
  sellBlock: (modalId: string, cardId: string) => void;
  campRest: (modalId: string) => void;
  leaveFacility: (modalId: string) => void;
  damagePlayer: (amount: number) => number;
  finishEncounter: (result: BattleResult) => void;
  /** 시련을 끝낸다. 풀었으면 보상을, 못 풀었으면 대가를 준다. 런은 이어진다. */
  finishTrial: (cleared: boolean) => void;
  finishPlacement: (animId: string) => void;
  /** 획득 알림 창 닫기 */
  dismissModal: (modalId: string) => void;
  /** 골드로 계열 강화. 턴을 쓰지 않는다. */
  upgradeFamily: (family: Family) => boolean;
  /** 골드로 기본 데미지 강화 */
  upgradeBase: (stat: BaseStat) => boolean;
  healPlayer: (amount: number) => void;
  addGold: (amount: number) => void;
  /** 고립 연출이 끝나면 결과 화면으로 넘어간다 */
  endStrandedRun: () => void;
  /** 막 안내 연출이 끝났다 */
  clearActIntro: () => void;
  /** 라인 클리어 보상 뽑기에서 카드 하나를 고른다 */
  chooseDraw: (modalId: string, index: number) => void;
  /** 장신구 고르기 창에서 하나를 고른다 */
  pickTrinket: (modalId: string, index: number) => void;
  /** 저장해 둔 런을 불러와 던전으로 들어간다 */
  resumeRun: (data: RunData) => void;
}

const SAVE_KEY = 'overstack.run.v1';
/** 저장 형식이 바뀌면 이 수를 올린다. 예전 저장은 버린다. */
const SAVE_VERSION = 1;

export type SavedRun = { version: number; savedAt: number; data: RunData };

/**
 * 진행 중인 런을 브라우저에 남긴다.
 *
 * 한 런이 20~30분이라 탭을 닫으면 그대로 사라졌다. 던전 화면에서 조용한 순간마다
 * (전투도, 배치 연출도 없을 때) 지금 상태를 통째로 적어 둔다. 전투 도중에는 적지 않으므로,
 * 전투 중에 창을 닫으면 그 전투를 시작하기 직전으로 돌아간다.
 */
export const loadSavedRun = (): SavedRun | null => {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedRun>;
    if (parsed.version !== SAVE_VERSION || !parsed.data || !parsed.data.map) return null;
    return parsed as SavedRun;
  } catch {
    return null;
  }
};

export const clearSavedRun = () => {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // 저장소를 못 써도 게임은 그대로 진행한다
  }
};

const writeSavedRun = (data: RunData) => {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ version: SAVE_VERSION, savedAt: Date.now(), data }));
  } catch {
    // 저장 실패는 무시한다
  }
};

const t = (KR: string, EN: string): L => ({ KR, EN });

const initialPurified = (map: DungeonMap) => Array.from({ length: colsOf(map) }, () => false);

const emptyData = (): RunData => {
  const { map, gateRows } = generateMap(1);
  return {
    act: 1, turn: 1, hp: START_MAX_HP, maxHp: START_MAX_HP, gold: 0, levels: emptyLevels(), mastery: null, cursedBattles: 0, tipIndex: randInt(0, TIPS.length - 1), stranded: false, trinkets: [], revealed: false, weakFoes: 0, shopMarkup: 1, noCamp: false, extraGarbage: 0, noShopUntilAct: 0, topOutMult: 1, lockHold: false, previewLimit: 0, gravityMult: 1, actIntro: null, baseLevels: emptyBaseLevels(), tickets: 0,
    mode: 'NORMAL', ascension: 0, boons: [], boon: null, startedAt: 0, campFreeUsed: true, stage: 1,
    clearCount: 0, clearCombo: 0,
    perfectClearClaimed: false, bossQueued: false,
    map, gateRows, purified: initialPurified(map),
    hand: [],
    encounterQueue: [], currentEncounter: null, modals: [], log: [], banner: null,
    stats: { turns: 0, battlesWon: 0, topOuts: 0, columnsCleared: 0 },
    placeAnim: null, deferredEncounters: [], deferredModals: [],
  };
};

// ---- draft helpers: RunData 복사본을 직접 수정한다 ----

const snapshot = (s: RunData): RunData => ({
  act: s.act, turn: s.turn, hp: s.hp, maxHp: s.maxHp, gold: s.gold, levels: { ...s.levels }, mastery: s.mastery, cursedBattles: s.cursedBattles, tipIndex: s.tipIndex, stranded: s.stranded, trinkets: [...s.trinkets], revealed: s.revealed, weakFoes: s.weakFoes, shopMarkup: s.shopMarkup, noCamp: s.noCamp, extraGarbage: s.extraGarbage, noShopUntilAct: s.noShopUntilAct, topOutMult: s.topOutMult, lockHold: s.lockHold, previewLimit: s.previewLimit, gravityMult: s.gravityMult, actIntro: s.actIntro, baseLevels: { ...s.baseLevels }, tickets: s.tickets,
  mode: s.mode, ascension: s.ascension, boons: s.boons, boon: s.boon, startedAt: s.startedAt, campFreeUsed: s.campFreeUsed, stage: s.stage,
  clearCount: s.clearCount, clearCombo: s.clearCombo,
  perfectClearClaimed: s.perfectClearClaimed, bossQueued: s.bossQueued,
  map: s.map, gateRows: s.gateRows, purified: [...s.purified],
  hand: [...s.hand],
  encounterQueue: [...s.encounterQueue], currentEncounter: s.currentEncounter,
  modals: [...s.modals], log: [...s.log], banner: s.banner, stats: { ...s.stats },
  placeAnim: s.placeAnim, deferredEncounters: [...s.deferredEncounters], deferredModals: [...s.deferredModals],
});

/** 던전 화면의 팁을 다음 것으로 넘긴다. 같은 팁이 연달아 나오지 않게 한다. */
const nextTip = (d: RunData) => {
  if (TIPS.length < 2) return;
  let next = d.tipIndex;
  while (next === d.tipIndex) next = randInt(0, TIPS.length - 1);
  d.tipIndex = next;
};

const addLog = (d: RunData, text: L, tone: LogTone = 'info') => {
  d.log = [{ id: uid('log'), text, tone }, ...d.log].slice(0, 30);
};

/** 지금 지니고 있는 장신구를 합친 수치 */
const fxOf = (d: RunData) => trinketEffects(d.trinkets);

/**
 * 아직 지니지 않은 장신구 중에서 고를 거리를 뽑는다.
 * 막이 깊을수록 높은 등급이 잘 나온다 (core/items/trinketDrops.ts).
 */
const trinketChoices = (d: RunData, act = d.act): string[] => rollTrinketChoices(d.trinkets, act);

/**
 * 장신구를 고르는 창을 연다 (엘리트·보스·이벤트·시련·시작 특전 모두 여기로 온다).
 * 후보가 모자라면 남은 것만 깔고, 하나도 없으면 창을 열지 않는다.
 * actBonus만큼 위 막의 등급 가중치를 쓴다 (보스는 1).
 */
const pushTrinketPick = (d: RunData, times: number, actBonus = 0) => {
  const act = d.act + actBonus;
  const ids = trinketChoices(d, act);
  if (ids.length === 0 || times <= 0) return;
  d.modals.push({ type: 'PICK_TRINKET', id: uid('modal'), ids, left: times, total: times, act });
};

/**
 * 장신구를 하나 얻는다.
 * 최대 체력처럼 그 자리에서 값이 바뀌는 것은 여기에서 한 번만 반영한다.
 * 나머지는 fxOf가 읽어 간다.
 */
const gainTrinket = (d: RunData, id: string, announce = true) => {
  const trinket = TRINKET_BY_ID[id];
  if (!trinket) return;
  const before = fxOf(d);
  d.trinkets.push(id);
  const after = fxOf(d);
  const hpGap = after.maxHp - before.maxHp;
  if (hpGap !== 0) {
    d.maxHp = Math.max(20, d.maxHp + hpGap);
    d.hp = hpGap > 0 ? d.hp + hpGap : Math.min(d.hp, d.maxHp);
  }
  // 측량사의 줄자처럼 얻는 순간 블록을 주는 장신구
  const blockGap = after.gainBlocks - before.gainBlocks;
  for (let i = 0; i < blockGap; i++) d.hand.push(rollRewardCard(d));
  // 정찰병의 지도는 이 막의 표식을 바로 밝힌다
  if (!before.revealMap && after.revealMap) d.revealed = true;
  // 오만의 왕관: 강화 하나가 곧바로 만렙이 된다
  if (!before.maxOneUpgrade && after.maxOneUpgrade) maxRandomUpgrade(d);
  addLog(d, t(`${trinket.name.KR}을(를) 손에 넣었다`, `Gained ${trinket.name.EN}`), 'good');
  // 셋 중에서 직접 고른 것은 이미 효과를 보고 골랐으니 다시 알리지 않는다
  if (!announce) return;
  // 어디에서 얻었든 무엇을 얻었는지 창으로 보여준다. 상점이나 뽑기 위에 바로 뜨도록 맨 앞에 넣는다.
  d.modals.unshift({
    type: 'GAIN',
    id: uid('modal'),
    title: { KR: '장신구를 얻었다', EN: 'Trinket gained' },
    items: [{ kind: 'TRINKET', id }],
  });
};

/**
 * 오만의 왕관 (2026-09-30).
 * 아직 만렙이 아닌 강화 하나를 골라 상한까지 올린다. 계열 강화와 기본 강화를 모두 본다.
 */
const maxRandomUpgrade = (d: RunData) => {
  const endless = isEndless(d.mode);
  const baseCap = baseCapForAct(d.act, endless);
  const families = FAMILIES.filter(f => d.levels[f] < maxLevelFor(f, d.mastery, endless));
  const stats = BASE_STATS.filter(st => d.baseLevels[st] < baseCap);
  const picks: (Family | BaseStat)[] = [...families, ...stats];
  if (picks.length === 0) return;
  const target = pick(picks);
  if ((FAMILIES as string[]).includes(target)) {
    const family = target as Family;
    d.levels[family] = maxLevelFor(family, d.mastery, endless);
    // 이 강화로 Lv15를 넘었으면 극의도 같이 가져간다
    if (d.mastery === null && d.levels[family] >= MAX_LEVEL) d.mastery = family;
    const name = FAMILY_META[family].name;
    addLog(d, t(
      `오만의 왕관: ${name.KR}이(가) Lv${d.levels[family]}이 되었다`,
      `Crown of Hubris: ${name.EN} jumps to Lv${d.levels[family]}`,
    ), 'good');
  } else {
    const stat = target as BaseStat;
    d.baseLevels[stat] = baseCap;
    const name = BASE_META[stat].name;
    addLog(d, t(
      `오만의 왕관: ${name.KR}이(가) Lv${baseCap}이 되었다`,
      `Crown of Hubris: ${name.EN} jumps to Lv${baseCap}`,
    ), 'good');
  }
  addLog(d, t('대신 앞으로 모든 전투가 엘리트가 된다', 'But every fight becomes an elite fight'), 'bad');
};

/**
 * 보상 블록 하나를 뽑는다.
 * 석공의 정은 메우기 조각을, 무게추는 펜토미노를 두 배로 자주 내놓는다.
 */
const rollRewardCard = (d: RunData) => {
  const e = fxOf(d);
  if (e.favorSmall && Math.random() < 0.5) return createRewardCard('RARE');
  if (e.favorBig && Math.random() < 0.5) return createRewardCard('EPIC');
  return rollGainCard();
};

/** 무작위 블록을 하나 모은다. */
const grantBlock = (d: RunData, items: GainItem[]) => {
  const card = rollRewardCard(d);
  d.hand.push(card);
  items.push({ kind: 'CARD', card });
};

/**
 * 엘리트·보스 드랍 개수. 기본 1개, 10%로 2개, 1%로 3개.
 * jackpot을 주면 그 확률(0.1%)로 그 개수까지 나온다 (무료 강화권).
 */
const rollDropCount = (jackpot?: { chance: number; count: number }) => {
  const r = Math.random();
  if (jackpot && r < jackpot.chance) return jackpot.count;
  if (r < 0.01) return 3;
  if (r < 0.1) return 2;
  return 1;
};

const grantTickets = (d: RunData, items: GainItem[], count: number) => {
  if (count <= 0) return;
  d.tickets += count;
  items.push({ kind: 'TICKET', count });
};

/** 선택 없이 받은 보상을 알림 창으로 보여준다. 선택 보상 창보다 먼저 뜬다. */
const pushGain = (d: RunData, title: L, items: GainItem[], at = d.modals.length) => {
  if (items.length === 0) return;
  d.modals.splice(at, 0, { type: 'GAIN', id: uid('modal'), title, items });
};

/** 손에 블록이 너무 많은가. 빈 배낭을 지니면 한도가 올라간다. */
const handFull = (d: RunData) => d.hand.length >= fxOf(d).handCap;

/** 보상 블록 드랍 확률. 손이 가득 차 있으면 거의 나오지 않는다. */
const dropChance = (d: RunData, base: number) => (handFull(d) ? OVERFULL_DROP_CHANCE : base);

/** 회복하고 실제로 채운 양을 돌려준다 */
const heal = (d: RunData, amount: number) => {
  const before = d.hp;
  d.hp = Math.min(d.maxHp, d.hp + amount);
  return d.hp - before;
};

const CLEAR_LABELS = ['', 'LINE CLEAR', 'DOUBLE', 'TRIPLE', 'TETRIS'];

/** 골드 항목은 하나로 합친다 */
const mergeGold = (items: GainItem[]): GainItem[] => {
  const gold = items.reduce((sum, it) => sum + (it.kind === 'GOLD' ? it.amount : 0), 0);
  const rest = items.filter(it => it.kind !== 'GOLD');
  return gold > 0 ? [{ kind: 'GOLD', amount: gold }, ...rest] : rest;
};

/** 지금 상태로 뽑기 카드 세 장을 깐다 */
/** 카드에 블록이 함께 들어 있을 확률 */
export const DRAW_BLOCK_CHANCE = 0.5;

/**
 * 뽑기 카드 세 장을 깐다.
 * 절반쯤은 블록이 함께 들어 있다. 무엇이 들었는지는 상자를 열어야 알 수 있다.
 */
const dealCards = (d: RunData, lines: number) =>
  drawCards(lines, { ownedTrinkets: d.trinkets })
    .map(card => (Math.random() < DRAW_BLOCK_CHANCE ? { ...card, block: rollRewardCard(d) } : card));

/**
 * 새로 가득 찬 열을 정화하고 보상 뽑기를 연다 (2026-09-28 개편).
 *
 * 예전에는 채운 열 수에 따라 정해진 묶음을 바로 줬다. 이제는 지운 줄 수만큼 뽑기를 하고,
 * 뽑기마다 카드 세 장 중 하나를 고른다. 줄을 많이 지울수록 좋은 카드가 깔린다.
 * 클리어된 열 목록을 반환한다.
 */
const resolveClears = (d: RunData, perfectFit: boolean): number[] => {
  const cols = findNewFullColumns(d.map, d.purified);
  if (cols.length === 0) return cols;

  const n = cols.length;
  const modalAt = d.modals.length;
  cols.forEach(c => { d.purified[c] = true; });
  d.stats.columnsCleared += n;
  addLog(d, t(`라인 클리어 ${n}줄! 보상 뽑기 ${n}회`, `${n} line(s) cleared! ${n} reward draw(s)`), 'good');

  d.clearCount += n;

  // 뽑기 창을 연다. 한 번 고를 때마다 다음 카드가 깔린다.
  d.modals.splice(modalAt, 0, {
    type: 'DRAW',
    id: uid('modal'),
    lines: n,
    left: n,
    total: n,
    cards: dealCards(d, n),
  });

  if (!d.perfectClearClaimed && isPerfectClear(d.map)) {
    d.perfectClearClaimed = true;
    d.gold += PERFECT_CLEAR_GOLD;
    addLog(d, t(`퍼펙트 클리어! 골드 +${PERFECT_CLEAR_GOLD}`, `Perfect Clear! +${PERFECT_CLEAR_GOLD}G`), 'gold');
  }

  d.banner = { id: uid('banner'), cols, label: CLEAR_LABELS[Math.min(n, 4)], perfectFit };
  return cols;
};

const queueBoss = (d: RunData) => {
  if (d.bossQueued) return;
  d.bossQueued = true;
  d.encounterQueue.push(createEncounter('BOSS', d.act, { extraLines: d.extraGarbage, ascension: d.ascension }));
};

/** 런이 끝나면 통계에 남긴다 */
const recordRun = (d: RunData, won: boolean) => {
  useStatsStore.getState().recordRun({
    at: Date.now(),
    mode: d.mode,
    ascension: d.ascension,
    won,
    act: d.act,
    turns: d.stats.turns,
    battlesWon: d.stats.battlesWon,
    columnsCleared: d.stats.columnsCleared,
    topOuts: d.stats.topOuts,
    gold: d.gold,
    upgradeLevel: totalLevel(d.levels),
    durationMs: d.startedAt ? Date.now() - d.startedAt : 0,
  });
};

const endTurn = (d: RunData) => {
  d.turn += 1;
  d.stats.turns += 1;
  // 이자 주머니: 턴이 끝날 때 가진 골드에 이자가 붙는다
  const e = fxOf(d);
  if (e.interestRate > 0 && d.gold > 0) {
    const interest = Math.min(e.interestCap, Math.floor(d.gold * e.interestRate));
    if (interest > 0) {
      d.gold += interest;
      addLog(d, t(`이자 주머니: 골드 +${interest}`, `Interest Purse: +${interest}G`), 'gold');
    }
  }
};

/**
 * 블록을 다 쓰면 보급 블록 1개를 준다 (보스로 보내지 않는다).
 * 남은 블록을 어디에도 놓을 수 없을 때만 길이 막힌 것으로 보고 보스에게 보낸다.
 */
/** 블록이 떨어지거나 놓을 곳이 없으면 고립되어 런이 끝난다 */
const ensurePlayable = (d: RunData): boolean => {
  if (d.hand.length === 0) {
    addLog(d, t('블록이 다 떨어져 고립되었습니다', 'Out of blocks. You are stranded'), 'bad');
    return false;
  }
  if (d.hand.some(card => canPlaceAnywhere(d.map, d.gateRows, card))) return true;
  addLog(d, t('남은 블록을 놓을 곳이 없어 고립되었습니다', 'No room left for your blocks. You are stranded'), 'bad');
  return false;
};

/**
 * 고립으로 런을 끝낸다.
 * 바로 결과 화면으로 넘기지 않는다. 던전 화면에 잠깐 정적을 두고 문구를 띄운 뒤에 넘어간다.
 */
const strandRun = (d: RunData) => {
  if (d.stranded) return;
  d.stranded = true;
  d.currentEncounter = null;
  d.encounterQueue = [];
  d.deferredEncounters = [];
  d.deferredModals = [];
  d.modals = [];
  d.placeAnim = null;
  recordRun(d, false);
};

/**
 * 던전으로 돌아왔을 때 더 나아갈 수 있는지 본다.
 * 블록이 떨어져도 아직 치를 전투나 열어 볼 창이 남아 있으면 판단을 미룬다.
 * 그 전투에서 블록이 나올 수 있기 때문이다. 다 끝내고도 블록이 없을 때만 고립이다.
 */
const checkStranded = (d: RunData) => {
  if (d.stranded || d.bossQueued) return;
  if (d.currentEncounter || d.encounterQueue.length > 0 || d.modals.length > 0) return;
  if (d.deferredEncounters.length > 0 || d.deferredModals.length > 0 || d.placeAnim) return;
  if (!ensurePlayable(d)) strandRun(d);
};

/** 새 막에 들어가면 무작위 블록 3개를 받는다. 측량사의 줄자가 있으면 더 받는다. */
const topUpBlocks = (d: RunData) => {
  const count = START_BLOCKS;
  for (let i = 0; i < count; i++) d.hand.push(rollRewardCard(d));
  addLog(d, t(`새 막을 위해 블록 ${count}개를 받았다`, `Received ${count} blocks for the new act`), 'good');
};

type Covered = { monsters: number; elites: number; shop: boolean; camp: boolean; events: number };

/** 합쳐진 방 이름. 기획안 2-7 조합표. */
const roomTitle = ({ monsters, elites, shop, camp, events }: Covered): L => {
  const foes = monsters + elites;
  if (foes > 0) {
    if (shop) return t('상인 구출', 'Merchant Rescue');
    if (camp) return t('야습', 'Night Raid');
    if (events) return t('매복', 'Ambush');
    if (elites >= 2) return t('엘리트 연합', 'Elite Alliance');
    if (elites && monsters) return t('엘리트와 부하들', 'Elite and Minions');
    if (elites) return t('엘리트', 'Elite');
    if (monsters >= 2) return t(`몬스터 무리 x${monsters}`, `Monster Pack x${monsters}`);
    return t('몬스터', 'Monster');
  }
  if (shop && camp) return t('여관', 'Inn');
  if ((shop || camp) && events) return t('떠돌이 야영지', 'Wanderer Camp');
  if (shop) return t('상점', 'Shop');
  if (camp) return t('캠프파이어', 'Campfire');
  if (events >= 2) return t('기묘한 교차로', 'Strange Crossroads');
  return t('이벤트', 'Event');
};

/**
 * 한 번의 배치로 덮은 표식들을 하나의 사건으로 합친다.
 * - 몬스터·엘리트는 전투 한 번으로 묶이고, 수만큼 적이 강해지고 보상도 커진다.
 * - 상점·캠프·이벤트는 전투가 끝난 뒤 이어서 열린다.
 */
const resolveCovered = (d: RunData, markers: { marker: Marker; c: number }[], clearedCols: number[]): L | null => {
  if (markers.length === 0) return null;
  const count = (m: Marker) => markers.filter(x => x.marker === m).length;
  const covered: Covered = {
    monsters: count('MONSTER'),
    elites: count('ELITE'),
    shop: count('SHOP') > 0,
    camp: count('CAMP') > 0,
    events: count('EVENT'),
  };
  const foes = covered.monsters + covered.elites;
  const inResonance = (m: Marker) => markers.some(x => x.marker === m && (clearedCols.includes(x.c) || d.purified[x.c]));
  const ambush = markers.some(x => (x.marker === 'MONSTER' || x.marker === 'ELITE') && clearedCols.includes(x.c));
  const title = roomTitle(covered);
  // 이벤트와 적이 한 배치에 덮이면 시련의 방이 된다.
  // 시련이 이벤트를 대신하므로, 시련이 열리면 이벤트 창은 따로 띄우지 않는다.
  let trial: TrialId | null = null;

  if (foes > 0) {
    const extra = foes - 1;
    /**
     * 합쳐진 방 보정 (2026-09-28 완화).
     *
     * 엘리트는 기본 공격이 이미 한 줄 더 세다. 3막부터 엘리트가 많아지면서
     * 엘리트와 몬스터가 겹친 방의 방해줄이 감당할 수 없을 만큼 쌓였다.
     * 그래서 3막부터는 머릿수로 붙는 방해줄을 줄이고, 그만큼 공격 간격도 늘린다.
     * 체력과 보상은 그대로라 방의 값어치는 유지된다.
     */
    const eliteRoom = covered.elites > 0 || fxOf(d).allElite;
    const heavy = eliteRoom && d.act >= 3;
    const hpBonus = extra * (eliteRoom ? 0.35 : 0.7);
    const extraLines = heavy ? (extra >= 2 ? 1 : 0) : Math.min(extra, 2);
    // 머릿수가 붙은 엘리트 방은 공격이 조금 느리게 온다
    const intervalMul = heavy && extra > 0 ? 1.1 : 1;
    // 전투 시작 전에 보여줄 방 효과
    const notes: L[] = [];
    if (extra > 0) {
      notes.push(extraLines > 0
        ? t(`적 ${foes}마리: 체력 +${Math.round(hpBonus * 100)}%, 공격 +${extraLines}줄`, `${foes} foes: +${Math.round(hpBonus * 100)}% HP, +${extraLines} attack line(s)`)
        : t(`적 ${foes}마리: 체력 +${Math.round(hpBonus * 100)}%`, `${foes} foes: +${Math.round(hpBonus * 100)}% HP`));
      notes.push(t(`보상 강화: 골드 ${foes}배, 블록 ${foes}개`, `Boosted loot: ${foes}x gold, ${foes} blocks`));
    }
    if (ambush) notes.push(t('기습: 적 체력 -30%로 시작', 'Ambush: foes start at -30% HP'));
    if (covered.shop) notes.push(t('승리하면 상점 (30% 할인)', 'Win to open a shop (30% off)'));
    if (covered.camp) notes.push(t('승리하면 캠프파이어 (회복 2배)', 'Win to rest at a campfire (double healing)'));
    // 이벤트와 적이 한 배치에 덮이면 전투 대신 시련이 열린다.
    // 적을 때려서 이기는 방이 아니라, 과제를 풀고 빠져나가는 방이다.
    trial = covered.events > 0 ? pick(TRIALS) : null;
    const trialPenalty = trial ? pick(TRIAL_PENALTIES) : null;
    const spec = trialSpec(d.act);
    if (trial && trialPenalty) {
      notes.length = 0;
      notes.push(t(`과제: ${TRIAL_META[trial].goal(spec).KR}`, `Task: ${TRIAL_META[trial].goal(spec).EN}`));
      const seconds = spec.seconds + fxOf(d).trialSeconds;
      notes.push(t(`제한 시간 ${seconds}초. 천장에 닿아도 실패예요.`, `${seconds}s limit. A top out also fails.`));
      notes.push(t('클리어 시 랜덤으로 보상 제공', 'Random rewards on clear'));
      notes.push(t(`실패하면 ${PENALTY_META[trialPenalty].name.KR}: ${PENALTY_META[trialPenalty].desc(spec).KR}`,
        `Fail and suffer ${PENALTY_META[trialPenalty].name.EN}: ${PENALTY_META[trialPenalty].desc(spec).EN}`));
    }
    // 오만의 왕관을 지녔으면 모든 전투가 엘리트가 된다
    const kind = covered.elites > 0 || fxOf(d).allElite ? 'ELITE' : 'NORMAL';
    d.encounterQueue.push(createEncounter(kind, d.act, {
      stage: d.stage,
      weakened: ambush,
      hpBonus,
      extraLines: extraLines + d.extraGarbage,
      intervalMul,
      rewardMult: foes,
      title: trial ? t('시련의 방', 'Trial Room') : title,
      roomNotes: notes,
      trial,
      trialPenalty,
      cursed: d.cursedBattles > 0 && !trial,
      ascension: d.ascension,
    }));
    if (trial) addLog(d, t('시련의 방이 열렸다', 'A trial room opens'), 'bad');
    if (ambush) addLog(d, t('지운 열이 적을 기습했다! 적 체력 -30%로 시작', 'The cleared column ambushed the foes! They start at -30% HP'), 'good');
  }
  if (covered.shop) {
    d.modals.push(shopModal(foes > 0 || inResonance('SHOP'), false));
  }
  if (covered.camp) {
    d.modals.push({ type: 'CAMP', id: uid('modal'), bonus: foes > 0 || covered.shop || inResonance('CAMP'), endsTurn: false });
    // 불면의 서약을 맺었으면 캠프에서 무료 강화도 주지 않는다
    d.campFreeUsed = d.noCamp;
  }
  // 시련의 방이 열렸으면 이벤트는 시련으로 대신한다
  if (covered.events > 0 && !trial) {
    d.modals.push({ type: 'EVENT', id: uid('modal'), eventId: pick(DUNGEON_EVENTS).id });
    if (covered.events > 1) d.gold += 10 * (covered.events - 1);
  }
  addLog(d, t(`${title.KR} 발견`, `${title.EN} found`), foes > 0 ? 'bad' : 'info');
  return title;
};

/** 목록에서 서로 다른 n개를 뽑는다 */
const pickSome = <T,>(list: T[], n: number): T[] => {
  const rest = [...list];
  const out: T[] = [];
  for (let i = 0; i < n && rest.length > 0; i++) {
    out.push(...rest.splice(Math.floor(Math.random() * rest.length), 1));
  }
  return out;
};

const shopModal = (discount: boolean, endsTurn: boolean): DungeonModal => ({
  type: 'SHOP',
  id: uid('modal'),
  discount,
  bought: [],
  minoCard: createRewardCard('COMMON'),
  card: createRewardCard('RARE'),
  bigCard: createRewardCard('EPIC'),
  trinketIds: pickSome(TRINKETS, 2).map(t => t.id),
  endsTurn,
});

const applyEffect = (d: RunData, effect: EventEffect) => {
  if (effect.maxHp) {
    d.maxHp = Math.max(20, d.maxHp + effect.maxHp);
    d.hp = effect.maxHp > 0 ? d.hp + effect.maxHp : Math.min(d.hp, d.maxHp);
  }
  if (effect.hp) d.hp = Math.max(1, Math.min(d.maxHp, d.hp + effect.hp)); // 이벤트로는 죽지 않는다
  if (effect.gold) d.gold = Math.max(0, d.gold + effect.gold);
  if (effect.tickets) d.tickets = Math.max(0, d.tickets + effect.tickets);
  if (effect.curse) d.cursedBattles = Math.max(0, d.cursedBattles + effect.curse);
  if (effect.blocks) {
    if (effect.blocks > 0) {
      for (let i = 0; i < effect.blocks; i++) d.hand.push(rollRewardCard(d));
    } else {
      // 빼앗기는 블록은 손에서 무작위로 고른다
      for (let i = 0; i < -effect.blocks && d.hand.length > 0; i++) {
        d.hand.splice(Math.floor(Math.random() * d.hand.length), 1);
      }
    }
  }
  if (effect.trinkets) pushTrinketPick(d, effect.trinkets);
  // 이벤트에서 적이 튀어나왔다. 이벤트 화면을 나서면 이 전투가 바로 시작된다.
  if (effect.fight) {
    const elite = effect.fight === 'ELITE';
    d.encounterQueue.push(createEncounter(effect.fight, d.act, {
      stage: d.stage,
      extraLines: d.extraGarbage,
      ascension: d.ascension,
      cursed: d.cursedBattles > 0,
      title: elite ? t('어둠 속의 강적', 'Lurking Terror') : t('어둠 속의 습격', 'Ambush in the Dark'),
      roomNotes: [elite
        ? t('이벤트에서 깨어난 강적이에요. 이기면 엘리트 보상을 받아요.', 'Woken by the event. Beat it for elite rewards.')
        : t('이벤트에서 튀어나온 적이에요. 이기면 보통 전투 보상을 받아요.', 'It sprang out of the event. Beat it for the usual rewards.')],
    }));
  }
};

const applyRewardOption = (d: RunData, option: RewardOption) => {
  switch (option.kind) {
    case 'CARD':
      d.hand.push(option.card);
      addLog(d, t('새 블록을 얻었다', 'New block acquired'), 'good');
      break;
    case 'GOLD':
      d.gold += option.amount;
      break;
    case 'TICKET':
      d.tickets += option.count;
      addLog(d, t(`무료 강화권 ${option.count}장을 얻었다`, `Got ${option.count} free upgrade ticket(s)`), 'good');
      break;
    case 'MAX_HP':
      d.maxHp += option.amount;
      d.hp += option.amount;
      break;
  }
};

/**
 * 이번 막에서 쓸 수 없는 시설 표식을 몬스터로 바꾼다 (2026-09-30).
 *
 * 불면의 서약을 맺으면 캠프파이어가, 굶주린 개척자를 고르면 정해진 막까지 상점이 나오지 않는다.
 * 표식을 남겨 두고 방문만 막으면 지도를 잘못 읽게 되므로, 아예 다른 방으로 바꾼다.
 */
const stripBlockedFacilities = (d: RunData) => {
  const noShop = d.noShopUntilAct > 0 && d.act < d.noShopUntilAct;
  if (!d.noCamp && !noShop) return;
  d.map = d.map.map(row => row.map(cell => {
    if (cell.marker === 'CAMP' && d.noCamp) return { ...cell, marker: 'MONSTER' as Marker };
    if (cell.marker === 'SHOP' && noShop) return { ...cell, marker: 'MONSTER' as Marker };
    return cell;
  }));
};

const startAct = (d: RunData, act: number) => {
  const generated = generateMap(act);
  d.act = act;
  d.turn = 1;
  d.stage = 1;
  d.map = generated.map;
  d.gateRows = generated.gateRows;
  d.purified = initialPurified(d.map);
  d.clearCount = 0;
  d.clearCombo = 0;
  d.perfectClearClaimed = false;
  d.bossQueued = false;
  d.encounterQueue = [];
  d.currentEncounter = null;
  d.banner = null;
  d.placeAnim = null;
  d.deferredEncounters = [];
  d.deferredModals = [];
  // 1막은 시작 특전 화면이 있어서 따로 알리지 않는다. 2막부터 막 이름을 크게 띄운다.
  d.actIntro = act > 1 ? act : null;
  // 쓸 수 없는 시설은 지도에서 빼고 몬스터로 바꾼다
  stripBlockedFacilities(d);
  // 정찰병의 지도를 지니면 새 막의 표식이 처음부터 전부 보인다
  d.revealed = fxOf(d).revealMap;
  // 1막은 시작 블록만으로 출발한다. 보급은 2막부터 준다.
  if (act > 1) topUpBlocks(d);
};

/** goldMult는 장신구가 주는 전투 골드 배수 (행운의 동전, 피의 계약) */
export const battleGold = (enc: Encounter, timeMs: number, topOuts: number, goldMult = 1) => {
  const grade = gradeBattle(enc, timeMs, topOuts);
  return { grade, gold: Math.round(battleGoldFor(enc, grade) * goldMult) };
};

/** 그 칸에 놓인 물건의 정가. 장신구는 무엇이 나왔느냐에 따라 달라진다. */
export const shopFullPrice = (item: ShopItemId, trinketIds: string[] = []) => {
  if (item === 'TRINKET_A' || item === 'TRINKET_B') {
    return TRINKET_BY_ID[trinketIds[item === 'TRINKET_A' ? 0 : 1]]?.cost ?? 0;
  }
  return SHOP_PRICES[item];
};

export const shopPrice = (
  item: ShopItemId, discount: boolean, trinketIds: string[] = [], trinkets: string[] = [], markup = 1,
) => Math.round(
  shopFullPrice(item, trinketIds) * (discount ? SHOP_DISCOUNT : 1) * trinketEffects(trinkets).shopMult * markup,
);

/** 블록 매입가. 상인의 저울을 지니면 더 쳐준다. */
export const sellPrice = (rarity: Rarity, trinkets: string[] = []) =>
  Math.round(SELL_PRICES[rarity] * trinketEffects(trinkets).sellMult);

export const useRunStore = create<RunStore>((set, get) => {
  /** draft를 커밋하고, 대기 중인 전투가 있으면 전투 화면으로 전환한다. */
  const commit = (d: RunData) => {
    if (!d.currentEncounter && d.encounterQueue.length > 0) {
      d.currentEncounter = d.encounterQueue.shift()!;
      // 선대의 가호: 처음 만나는 적 몇 마리가 체력 1로 나온다. 보스와 시련은 빼고 센다.
      const enc = d.currentEncounter;
      if (d.weakFoes > 0 && !enc.trial && enc.kind !== 'BOSS') {
        d.weakFoes -= 1;
        d.currentEncounter = { ...enc, maxHp: 1 };
        addLog(d, t(`선대의 가호가 ${enc.enemy.name.KR}의 숨통을 쥐었다`, `The blessing holds ${enc.enemy.name.EN} by the throat`), 'good');
      }
    }
    checkStranded(d);
    set(d);
    const game = useGameStore.getState();
    if (d.currentEncounter) {
      if (game.status !== 'BATTLE') game.setStatus('BATTLE');
    } else if (game.status === 'BATTLE') {
      game.setStatus('DUNGEON');
    }
  };

  const isBusy = (s: RunData) => s.currentEncounter !== null || s.modals.length > 0 || s.placeAnim !== null;

  return {
    ...emptyData(),

    startRun: (mode = 'NORMAL', ascension = 0) => {
      const d = emptyData();
      d.mode = mode;
      if (mode === 'HARD') {
        d.ascension = Math.max(1, clampAscension(ascension));
        // 단계가 오를수록 천장에 닿았을 때 더 아프다. 시작 특전의 배수가 여기에 곱해진다.
        d.topOutMult = ascensionRules(d.ascension).topOutMul;
      }
      d.hand = createStarterDeck();
      d.boons = rollBoons();
      startAct(d, 1);
      set(d);
      useGameStore.getState().setStatus('BOON');
    },

    chooseBoon: (index) => {
      const s = get();
      const boon = s.boons[index];
      if (!boon) return;
      const d = snapshot(s);
      d.startedAt = Date.now();
      d.boon = boon;
      d.boons = [];
      if (boon.gold) d.gold += boon.gold;
      if (boon.tickets) d.tickets += boon.tickets;
      // 블록은 더 받을 수도, 덜 가지고 시작할 수도 있다
      const blocks = boon.blocks ?? 0;
      if (blocks > 0) {
        for (let i = 0; i < blocks; i++) d.hand.push(rollGainCard());
      } else if (blocks < 0) {
        for (let i = 0; i < -blocks && d.hand.length > 1; i++) {
          d.hand.splice(Math.floor(Math.random() * d.hand.length), 1);
        }
      }
      if (boon.maxHp) {
        d.maxHp = Math.max(20, d.maxHp + boon.maxHp);
        d.hp = boon.maxHp > 0 ? d.hp + boon.maxHp : Math.min(d.hp, d.maxHp);
      }
      // 강화를 미리 올려 주는 특전
      if (boon.levels) for (const [family, lv] of Object.entries(boon.levels)) {
        d.levels[family as Family] = Math.max(d.levels[family as Family], lv);
      }
      if (boon.base) for (const [stat, lv] of Object.entries(boon.base)) {
        d.baseLevels[stat as BaseStat] = Math.max(d.baseLevels[stat as BaseStat], lv);
      }
      // 장신구. 정해진 것은 그대로 주고, 무작위인 것은 세 개 중에서 고르게 한다.
      if (boon.trinket) gainTrinket(d, boon.trinket);
      if (boon.trinkets) pushTrinketPick(d, boon.trinkets);
      // 대가와 덤으로 붙는 규칙들
      if (boon.curse) d.cursedBattles += boon.curse;
      if (boon.weakFoes) d.weakFoes += boon.weakFoes;
      if (boon.shopMarkup) d.shopMarkup *= boon.shopMarkup;
      if (boon.noCamp) d.noCamp = true;
      if (boon.extraGarbage) d.extraGarbage += boon.extraGarbage;
      if (boon.noShopUntilAct) d.noShopUntilAct = Math.max(d.noShopUntilAct, boon.noShopUntilAct);
      if (boon.topOutMult) d.topOutMult *= boon.topOutMult;
      if (boon.lockHold) d.lockHold = true;
      if (boon.previewLimit) d.previewLimit = d.previewLimit > 0 ? Math.min(d.previewLimit, boon.previewLimit) : boon.previewLimit;
      if (boon.gravityMult) d.gravityMult *= boon.gravityMult;
      // 시작 체력은 장신구까지 반영한 최대 체력을 기준으로 정한다
      if (boon.hpRatio !== undefined) d.hp = Math.max(1, Math.round(d.maxHp * boon.hpRatio));
      // 1막 지도는 특전을 고르기 전에 만들어졌다. 쓸 수 없는 시설을 이제 뺀다.
      stripBlockedFacilities(d);
      addLog(d, t(`시작 특전: ${boon.name.KR} (${boon.desc.KR})`, `Boon: ${boon.name.EN} (${boon.desc.EN})`), 'good');
      addLog(d, t('1막 시작. 밝혀진 칸에 블록을 놓아 오른쪽 끝 보스 관문까지 개척하세요. 관문에 블록이 닿으면 보스전이 시작돼요.', 'Act 1. Place blocks on lit cells toward the boss gate. Touch the gate with a block to start the boss fight.'));
      set(d);
      useGameStore.getState().setStatus('DUNGEON');
    },

    resumeRun: (data) => {
      // 옛 버전의 저장에는 나중에 생긴 값이 없다. 새 런의 기본값을 깔고 그 위에 저장을 덮어,
      // 업데이트 뒤에도 이어하기가 빈 값 때문에 깨지지 않게 한다.
      set({ ...emptyData(), ...data, ascension: data.ascension ?? 0, placeAnim: null });
      useGameStore.getState().setStatus('DUNGEON');
    },

    abandonRun: () => {
      set({ currentEncounter: null, encounterQueue: [], modals: [] });
      useGameStore.getState().setStatus('MENU');
    },

    placeCard: (cardId, rotation, row, col) => {
      const s = get();
      if (isBusy(s)) return 'BUSY';
      const card = s.hand.find(c => c.id === cardId);
      if (!card) return 'BUSY';
      const cells = getPlacementCells(card, rotation, row, col);
      const err = checkPlacement(s.map, cells, s.gateRows);
      if (err) return err;

      const d = snapshot(s);
      const perfectFit = isPerfectFit(s.map, cells);
      // 나침반을 지니면 블록을 놓을 때 한 칸 더 넓게 밝혀진다
      const placed = applyPlacement(s.map, card, cells, s.gateRows, fxOf(d).lightRadius);
      d.map = placed.map;
      // 블록은 1회용: 쓴 블록은 사라진다
      d.hand = d.hand.filter(c => c.id !== cardId);

      if (perfectFit) {
        // 도굴꾼 장갑을 지니면 퍼펙트 핏이 더 값나간다
        const bonus = fxOf(d).perfectFitGold;
        d.gold += bonus;
        addLog(d, t(`퍼펙트 핏! 빈틈 없이 딱 맞았다 (골드 +${bonus})`, `Perfect Fit! (+${bonus}G)`), 'gold');
      }

      const clearedCols = resolveClears(d, perfectFit);
      if (clearedCols.length > 0) {
        d.clearCombo += 1;
        if (d.clearCombo > 1) {
          const bonus = 5 * (d.clearCombo - 1);
          d.gold += bonus;
          addLog(d, t(`${d.clearCombo} 콤보! 골드 +${bonus}`, `${d.clearCombo} Combo! +${bonus}G`), 'gold');
        }
      } else {
        d.clearCombo = 0;
        if (perfectFit) d.banner = { id: uid('banner'), cols: [], label: 'PERFECT FIT', perfectFit: true };
      }

      // 보스 관문을 부수면 그 방의 표식 효과는 무시하고 보스전만 치른다
      const toBoss = placed.breached && !d.bossQueued;
      let title = toBoss ? null : resolveCovered(d, placed.markers, clearedCols);

      endTurn(d);
      if (toBoss) {
        addLog(d, t('보스 관문을 부수고 들어갔다! 이 방의 다른 효과는 넘어간다', 'You smashed through the boss gate! Other room effects are skipped'), 'bad');
        queueBoss(d);
        title = t('관문 돌파', 'Gate Breached');
      }
      // 여기에서는 고립을 판정하지 않는다.
      // 마지막 블록이 몬스터나 상점 표식을 덮었으면 그 상호작용에서 블록이 더 나올 수 있다.
      // 전투와 창을 모두 마치고 나서도 블록이 없을 때만 고립이다 (commit 안의 checkStranded).
      // 연출이 끝날 때까지 전투와 창을 보류한다
      d.deferredEncounters = d.encounterQueue;
      d.deferredModals = d.modals;
      d.encounterQueue = [];
      d.modals = [];
      d.placeAnim = {
        id: uid('anim'),
        cells: cells.map(({ r, c }) => ({ r, c })),
        triggers: placed.markers,
        title,
        breached: placed.breached,
      };
      commit(d);
      return null;
    },

    upgradeFamily: (family) => {
      const s = get();
      const next = s.levels[family] + 1;
      // 극의를 가진 계열만 Lv20까지, 나머지는 Lv15에서 멈춘다
      if (next > maxLevelFor(family, s.mastery, isEndless(s.mode))) return false;
      const campFree = !s.campFreeUsed;
      const free = campFree || s.tickets > 0;
      const cost = upgradeCost(next);
      if (!free && s.gold < cost) return false;
      const d = snapshot(s);
      if (campFree) d.campFreeUsed = true;
      else if (free) d.tickets -= 1;
      else d.gold -= cost;
      d.levels[family] = next;
      // 가장 먼저 Lv15에 닿은 계열이 극의를 가져간다
      if (next >= MAX_LEVEL && d.mastery === null) {
        d.mastery = family;
        addLog(d, t(
          `${FAMILY_META[family].name.KR} 극의 개방! 이 계열만 Lv${MASTERY_LEVEL}까지 올릴 수 있다`,
          `${FAMILY_META[family].name.EN} mastery unlocked! Only this family can reach Lv${MASTERY_LEVEL}`,
        ), 'good');
      }
      const name = FAMILY_META[family].name;
      if (free) {
        const reason = campFree ? t('캠프파이어 무료 강화', 'campfire free upgrade') : t('무료 강화권 사용', 'free upgrade ticket');
        addLog(d, t(`${name.KR} Lv${next} (${reason.KR})`, `${name.EN} Lv${next} (${reason.EN})`), 'good');
      } else if (next % TIER_STEP === 0) {
        const skill = FAMILY_META[family].skills[next / TIER_STEP - 1];
        addLog(d, t(`${name.KR} Lv${next} 전직! 스킬 [${skill.KR}]`, `${name.EN} Lv${next} advanced! Skill [${skill.EN}]`), 'good');
      } else {
        addLog(d, t(`${name.KR} 강화 Lv${next} (-${cost}G)`, `${name.EN} upgraded to Lv${next} (-${cost}G)`), 'gold');
      }
      set(d);
      return true;
    },

    upgradeBase: (stat) => {
      const s = get();
      const next = s.baseLevels[stat] + 1;
      // 3막까지는 Lv5까지만, 4막부터 Lv10까지 올릴 수 있다
      if (next > baseCapForAct(s.act, isEndless(s.mode))) return false;
      const campFree = !s.campFreeUsed;
      const free = campFree || s.tickets > 0;
      const cost = baseUpgradeCost(next);
      if (!free && s.gold < cost) return false;
      const d = snapshot(s);
      if (campFree) d.campFreeUsed = true;
      else if (free) d.tickets -= 1;
      else d.gold -= cost;
      d.baseLevels[stat] = next;
      const name = BASE_META[stat].name;
      const reason = campFree ? t('캠프파이어 무료 강화', 'campfire free upgrade') : t('무료 강화권 사용', 'free upgrade ticket');
      addLog(d, free
        ? t(`${name.KR} Lv${next} (${reason.KR})`, `${name.EN} Lv${next} (${reason.EN})`)
        : t(`${name.KR} Lv${next} (-${cost}G)`, `${name.EN} Lv${next} (-${cost}G)`), 'gold');
      set(d);
      return true;
    },

    healPlayer: (amount) => set(state => ({ hp: Math.min(state.maxHp, state.hp + amount) })),

    addGold: (amount) => set(state => ({ gold: Math.max(0, state.gold + amount) })),

    endStrandedRun: () => {
      if (!get().stranded) return;
      useGameStore.getState().setStatus('GAMEOVER');
    },

    clearActIntro: () => {
      if (get().actIntro === null) return;
      set({ actIntro: null });
    },

    chooseDraw: (modalId, index) => {
      const s = get();
      const modal = s.modals.find(m => m.id === modalId);
      if (!modal || modal.type !== 'DRAW') return;
      const card = modal.cards[index];
      if (!card) return;
      const d = snapshot(s);
      const got: GainItem[] = [];

      switch (card.kind) {
        case 'GOLD': {
          // 측심추를 지니면 라인 클리어 골드가 더 나온다
          const gold = Math.round((card.amount ?? 0) * fxOf(d).resonanceGold);
          d.gold += gold;
          addLog(d, t(`라인 클리어 보상: 골드 +${gold}`, `Line clear reward: +${gold}G`), 'gold');
          break;
        }
        case 'TICKET': {
          const count = card.amount ?? 1;
          d.tickets += count;
          addLog(d, t(`라인 클리어 보상: 무료 강화권 ${count}장`, `Line clear reward: ${count} ticket(s)`), 'good');
          break;
        }
        case 'TRINKET':
          if (card.itemId) gainTrinket(d, card.itemId);
          break;
      }

      // 카드에 붙어 있던 블록이 함께 들어온다
      if (card.block) {
        d.hand.push(card.block);
        got.push({ kind: 'CARD', card: card.block });
      }

      const left = modal.left - 1;
      d.modals = left > 0
        ? d.modals.map(m => (m.id === modalId && m.type === 'DRAW'
          ? { ...m, left, cards: dealCards(d, m.lines) }
          : m))
        : d.modals.filter(m => m.id !== modalId);
      commit(d);
    },

    pickTrinket: (modalId, index) => {
      const s = get();
      const modal = s.modals.find(m => m.id === modalId);
      if (!modal || modal.type !== 'PICK_TRINKET') return;
      const id = modal.ids[index];
      if (!id || !TRINKET_BY_ID[id]) return;
      const d = snapshot(s);
      gainTrinket(d, id, false);
      // 고를 차례가 남았으면 새 후보를 깔고, 아니면 창을 닫는다
      const left = modal.left - 1;
      const next = left > 0 ? trinketChoices(d, modal.act ?? d.act) : [];
      d.modals = left > 0 && next.length > 0
        ? d.modals.map(m => (m.id === modalId && m.type === 'PICK_TRINKET' ? { ...m, left, ids: next } : m))
        : d.modals.filter(m => m.id !== modalId);
      commit(d);
    },

    dismissModal: (modalId) => {
      const s = get();
      if (!s.modals.some(m => m.id === modalId)) return;
      const d = snapshot(s);
      d.modals = d.modals.filter(m => m.id !== modalId);
      commit(d);
    },

    finishPlacement: (animId) => {
      const s = get();
      if (s.placeAnim?.id !== animId) return;
      const d = snapshot(s);
      d.encounterQueue.push(...d.deferredEncounters);
      d.modals.push(...d.deferredModals);
      d.deferredEncounters = [];
      d.deferredModals = [];
      d.placeAnim = null;
      commit(d);
    },

    chooseReward: (modalId, index) => {
      const s = get();
      const modal = s.modals.find(m => m.id === modalId);
      if (!modal || modal.type !== 'REWARD') return;
      const d = snapshot(s);
      const option = modal.options[index];
      if (option) applyRewardOption(d, option);
      d.modals = d.modals.filter(m => m.id !== modalId);
      set(d);
    },

    chooseEvent: (modalId, index) => {
      const s = get();
      const modal = s.modals.find(m => m.id === modalId);
      if (!modal || modal.type !== 'EVENT') return;
      const choice = findEvent(modal.eventId).choices[index];
      // 비용과 효과는 1막 기준이라 지금 막의 값으로 바꿔서 쓴다
      const cost = choice ? scaledCost(choice, s.act) : undefined;
      if (!choice || (cost && s.gold < cost)) return;
      const d = snapshot(s);
      // 무엇이 얼마나 바뀌었는지 보여주려고 고르기 전 값을 적어 둔다
      const before = {
        hp: d.hp, maxHp: d.maxHp, gold: d.gold,
        blocks: d.hand.length, tickets: d.tickets,
        trinkets: d.trinkets.length, curse: d.cursedBattles,
      };
      // 도박이 아니면 무엇을 골랐는지 그대로 보여준다
      let text = choice.label;
      let good = true;
      let fight = choice.effect?.fight;
      if (choice.effect) applyEffect(d, scaleEffect(choice.effect, d.act));
      if (choice.gamble) {
        const win = Math.random() < choice.gamble.chance;
        const result = win ? choice.gamble.win : choice.gamble.lose;
        fight = result.fight;
        applyEffect(d, scaleEffect(result, d.act));
        addLog(d, win ? choice.gamble.winText : choice.gamble.loseText, win ? 'good' : 'bad');
        text = win ? choice.gamble.winText : choice.gamble.loseText;
        good = win;
      }
      const changes: EventOutcome['changes'] = [];
      const diff = (now: number, was: number, KR: string, EN: string) => {
        if (now === was) return;
        const gap = now - was;
        const sign = gap > 0 ? '+' : '';
        changes.push({ text: t(`${KR} ${sign}${gap}`, `${EN} ${sign}${gap}`), good: gap > 0 });
      };
      diff(d.gold, before.gold, '골드', 'Gold');
      diff(d.maxHp, before.maxHp, '최대 체력', 'Max HP');
      diff(d.hp, before.hp, '체력', 'HP');
      diff(d.hand.length, before.blocks, '블록', 'Blocks');
      diff(d.tickets, before.tickets, '무료 강화권', 'Tickets');
      diff(d.trinkets.length, before.trinkets, '장신구', 'Trinkets');
      // 저주는 늘어나는 쪽이 나쁜 일이라 따로 적는다
      if (d.cursedBattles !== before.curse) {
        const gap = d.cursedBattles - before.curse;
        changes.push({
          text: t(`저주 전투 ${gap > 0 ? '+' : ''}${gap}`, `Cursed fights ${gap > 0 ? '+' : ''}${gap}`),
          good: gap < 0,
        });
      }
      if (fight) {
        good = false;
        changes.unshift({ text: fight === 'ELITE' ? t('엘리트 전투가 시작된다', 'An elite fight begins') : t('전투가 시작된다', 'A fight begins'), good: false });
      }
      if (changes.length === 0) changes.push({ text: t('바뀐 것은 없다', 'Nothing changed'), good: true });
      d.modals = d.modals.map(m => (m.id === modalId && m.type === 'EVENT' ? { ...m, outcome: { text, good, changes, fight } } : m));
      set(d);
    },

    buyShopItem: (modalId, item) => {
      const s = get();
      const modal = s.modals.find(m => m.id === modalId);
      if (!modal || modal.type !== 'SHOP' || modal.bought.includes(item)) return;
      const price = shopPrice(item, modal.discount, modal.trinketIds, s.trinkets, s.shopMarkup);
      if (s.gold < price) return;
      const d = snapshot(s);
      d.gold -= price;
      if (item === 'TRINKET_A' || item === 'TRINKET_B') {
        const id = modal.trinketIds[item === 'TRINKET_A' ? 0 : 1];
        if (!id || !TRINKET_BY_ID[id]) return;
        gainTrinket(d, id);
      }
      if (item === 'BLOCK_MINO' && modal.minoCard) applyRewardOption(d, { kind: 'CARD', card: modal.minoCard });
      if (item === 'BLOCK_SMALL' && modal.card) applyRewardOption(d, { kind: 'CARD', card: modal.card });
      if (item === 'BLOCK_BIG' && modal.bigCard) applyRewardOption(d, { kind: 'CARD', card: modal.bigCard });
      d.modals = d.modals.map(m => (m.id === modalId && m.type === 'SHOP' ? { ...m, bought: [...m.bought, item] } : m));
      set(d);
    },

    /**
     * 손에 든 블록을 상인에게 판다.
     * 길이 막히는 판매도 막지 않는다. 대신 화면에서 미리 경고하고, 실제로 막히면 런이 끝난다.
     */
    sellBlock: (modalId, cardId) => {
      const s = get();
      const modal = s.modals.find(m => m.id === modalId);
      if (!modal || modal.type !== 'SHOP') return;
      const card = s.hand.find(c => c.id === cardId);
      if (!card) return;
      const d = snapshot(s);
      const price = sellPrice(card.rarity, s.trinkets);
      d.hand = d.hand.filter(c => c.id !== cardId);
      d.gold += price;
      addLog(d, t(`블록을 팔았다 (+${price}G)`, `Sold a block (+${price}G)`), 'gold');
      // 팔고 나서 놓을 곳이 없으면 그대로 고립이다
      if (!ensurePlayable(d)) strandRun(d);
      set(d);
    },

    campRest: (modalId) => {
      const s = get();
      const modal = s.modals.find(m => m.id === modalId);
      if (!modal || modal.type !== 'CAMP') return;
      const d = snapshot(s);
      // 불면의 서약: 불 앞에 앉아도 아무 일도 일어나지 않는다
      const amount = d.noCamp ? 0 : CAMP_HEAL * (modal.bonus ? 2 : 1);
      heal(d, amount);
      addLog(d, d.noCamp
        ? t('불 앞에 앉았지만 잠이 오지 않는다', 'You sit by the fire but cannot rest')
        : t(`캠프파이어에서 휴식. 체력 +${amount}`, `Rested at the campfire. +${amount} HP`), d.noCamp ? 'bad' : 'good');
      nextTip(d);
      d.modals = d.modals.filter(m => m.id !== modalId);
      d.campFreeUsed = true;
      if (modal.endsTurn) endTurn(d);
      commit(d);
    },

    /** 설치된 시설을 따로 방문했을 때만 한 턴을 소모한다. */
    leaveFacility: (modalId) => {
      const s = get();
      const modal = s.modals.find(m => m.id === modalId);
      if (!modal) return;
      const d = snapshot(s);
      d.modals = d.modals.filter(m => m.id !== modalId);
      nextTip(d);
      if (modal.type === 'CAMP') d.campFreeUsed = true;
      if ((modal.type === 'SHOP' || modal.type === 'CAMP') && modal.endsTurn) endTurn(d);
      commit(d);
    },

    damagePlayer: (amount) => {
      const hp = Math.max(0, get().hp - amount);
      set(state => ({ hp, stats: { ...state.stats, topOuts: state.stats.topOuts + 1 } }));
      return hp;
    },

    /**
     * 시련을 끝낸다.
     * 풀었으면 골드와 블록을, 못 풀었으면 미리 알려 준 대가를 치른다.
     * 전투가 아니므로 실패해도 런은 끝나지 않는다.
     */
    finishTrial: (cleared) => {
      const s = get();
      const enc = s.currentEncounter;
      if (!enc || !enc.trial) return;
      const d = snapshot(s);
      const spec = trialSpec(d.act);
      d.currentEncounter = null;
      nextTip(d);
      const name = TRIAL_META[enc.trial].name;
      if (cleared) {
        const items: GainItem[] = [];
        // 보상은 매번 다르게 굴린다. 시련의 징표를 지니면 골드와 블록 수가 늘어난다.
        const boost = fxOf(d).trialReward;
        let gold = 0;
        for (const reward of rollTrialRewards(d.act, { cursed: d.cursedBattles > 0 })) {
          switch (reward.kind) {
            case 'GOLD':
              gold = Math.round(reward.amount * boost);
              d.gold += gold;
              items.push({ kind: 'GOLD', amount: gold });
              break;
            case 'BLOCKS':
              for (let i = 0; i < Math.round(reward.count * boost); i++) grantBlock(d, items);
              break;
            case 'LARGE_BLOCK': {
              const big = createRewardCard('EPIC');
              d.hand.push(big);
              items.push({ kind: 'CARD', card: big });
              break;
            }
            case 'TICKET':
              grantTickets(d, items, reward.count);
              break;
            case 'TRINKET':
              // 장신구는 보상 공개가 끝난 뒤 셋 중 하나를 고른다
              pushTrinketPick(d, 1);
              break;
            case 'HEAL': {
              const healed = heal(d, Math.round(d.maxHp * reward.ratio));
              if (healed > 0) items.push({ kind: 'HEAL', amount: healed });
              break;
            }
            case 'MAX_HP':
              d.maxHp += reward.amount;
              d.hp += reward.amount;
              items.push({ kind: 'MAX_HP', amount: reward.amount });
              break;
            case 'CLEANSE':
              if (d.cursedBattles > 0) {
                items.push({ kind: 'CLEANSE', count: d.cursedBattles });
                d.cursedBattles = 0;
              }
              break;
          }
        }
        addLog(d, t(`${name.KR} 돌파! 골드 +${gold}`, `${name.EN} cleared! +${gold}G`), 'good');
        pushGain(d, t(`${name.KR} 돌파`, `${name.EN} cleared`), mergeGold(items), 0);
      } else if (enc.trialPenalty) {
        const penalty = PENALTY_META[enc.trialPenalty].name;
        switch (enc.trialPenalty) {
          case 'HP': {
            const lost = Math.max(1, Math.round(d.maxHp * spec.hpLoss));
            d.maxHp = Math.max(20, d.maxHp - lost);
            d.hp = Math.min(d.hp, d.maxHp);
            addLog(d, t(`${penalty.KR}! 최대 체력 -${lost}`, `${penalty.EN}! -${lost} max HP`), 'bad');
            break;
          }
          case 'CURSE':
            d.cursedBattles += spec.curseBattles;
            addLog(d, t(`${penalty.KR}! 다음 전투 ${spec.curseBattles}번에 저주 미노가 섞인다`,
              `${penalty.EN}! Cursed pieces for ${spec.curseBattles} fights`), 'bad');
            break;
          case 'BLOCKS': {
            const taken = Math.min(spec.blockLoss, d.hand.length);
            for (let i = 0; i < taken; i++) d.hand.splice(Math.floor(Math.random() * d.hand.length), 1);
            addLog(d, t(`${penalty.KR}! 블록 ${taken}개를 빼앗겼다`, `${penalty.EN}! Lost ${taken} block(s)`), 'bad');
            break;
          }
          case 'GOLD': {
            const taken = Math.round(d.gold * spec.goldLoss);
            d.gold = Math.max(0, d.gold - taken);
            addLog(d, t(`${penalty.KR}! 골드 -${taken}`, `${penalty.EN}! -${taken}G`), 'bad');
            break;
          }
        }
      }
      commit(d);
      if (!d.stranded) useGameStore.getState().setStatus('DUNGEON');
    },

    finishEncounter: ({ won, timeMs, topOuts }) => {
      const s = get();
      const enc = s.currentEncounter;
      if (!enc) return;
      if (!won) {
        recordRun(s, false);
        set({ currentEncounter: null, encounterQueue: [] });
        useGameStore.getState().setStatus('GAMEOVER');
        return;
      }

      const d = snapshot(s);
      d.currentEncounter = null;
      const { grade, gold } = battleGold(enc, timeMs, topOuts, fxOf(d).goldMult);
      d.gold += gold;
      d.stats.battlesWon += 1;
      nextTip(d);
      // 야전 고약: 이긴 전투마다 조금 회복한다
      const winHeal = fxOf(d).winHeal;
      if (winHeal > 0) {
        const healed = heal(d, winHeal);
        if (healed > 0) addLog(d, t('야전 고약으로 상처를 덮었다. 체력 +' + healed, 'Field Poultice heals ' + healed + ' HP'), 'good');
      }
      if (d.cursedBattles > 0) d.cursedBattles -= 1;
      // 다음 전투는 한 단계 위 스테이지다 (보스는 막의 끝이라 올리지 않는다)
      if (enc.kind !== 'BOSS') d.stage += 1;
      addLog(d, t(`${enc.enemy.name.KR} 처치! 등급 ${grade}, 골드 +${gold}`, `Defeated ${enc.enemy.name.EN}! Grade ${grade}, +${gold}G`), 'gold');
      // 전투 보상은 선택 없이 바로 받는다. 무리(적 N마리)는 골드 N배, 드랍도 N번 굴린다.
      const items: GainItem[] = [{ kind: 'GOLD', amount: gold }];
      const rolls = Math.max(1, Math.round(enc.rewardMult));
      for (let i = 0; i < rolls; i++) {
        if (enc.kind === 'NORMAL') {
          // 일반 몬스터: 블록을 확률로 떨어뜨린다
          if (Math.random() < dropChance(d, BLOCK_DROP_CHANCE)) {
            grantBlock(d, items);
            if (Math.random() < dropChance(d, BLOCK_DROP_EXTRA_CHANCE)) grantBlock(d, items);
          }
        } else {
          // 엘리트·보스: 블록 1개 확정, 10%로 2개, 1%로 3개.
          // 손이 가득 차 있으면 확정 지급도 낮은 확률로 바뀐다.
          const count = handFull(d) ? (Math.random() < OVERFULL_DROP_CHANCE ? 1 : 0) : rollDropCount();
          for (let n = 0; n < count; n++) grantBlock(d, items);
          // 무료 강화권 1개 확정, 10%로 2개, 1%로 3개, 0.1%로 5개
          grantTickets(d, items, rollDropCount({ chance: 0.001, count: 5 }));
        }
      }
      // 광부의 곡괭이: 이긴 전투마다 블록을 더 준다
      for (let i = 0; i < fxOf(d).extraWinBlocks; i++) grantBlock(d, items);
      // 엘리트와 보스는 장신구를 떨어뜨린다
      // 보스는 한 막 위의 등급 가중치로 후보를 뽑는다
      if (enc.kind !== 'NORMAL') pushTrinketPick(d, 1, enc.kind === 'BOSS' ? 1 : 0);
      // 엘리트·보스는 대형 블록을 하나 더 준다
      if (enc.kind !== 'NORMAL') {
        const big = createRewardCard('EPIC');
        d.hand.push(big);
        items.push({ kind: 'CARD', card: big });
      }
      const gainTitle = enc.title && enc.rewardMult > 1
        ? t(`${enc.title.KR} 승리 (등급 ${grade})`, `${enc.title.EN} won (grade ${grade})`)
        : t(`${enc.enemy.name.KR} 처치 (등급 ${grade})`, `${enc.enemy.name.EN} defeated (grade ${grade})`);

      // 전투 보상을 먼저 받고, 그다음 같은 방의 상점·캠프·이벤트로 넘어간다
      if (enc.kind !== 'BOSS') pushGain(d, gainTitle, mergeGold(items), 0);
      if (enc.kind === 'BOSS') {
        // 무한 모드는 마지막 막이 없다. 쓰러질 때까지 다음 막으로 이어진다.
        if (d.act >= FINAL_ACT && !isEndless(d.mode)) {
          recordRun(d, true);
          set(d);
          useGameStore.getState().setStatus('VICTORY');
          return;
        }
        const nextAct = d.act + 1;
        startAct(d, nextAct);
        // 보스 처치 보상만은 회복을 남긴다. 다음 막을 맨몸으로 시작하지 않게 한다.
        const healed = heal(d, Math.round(d.maxHp * 0.3));
        pushGain(d, gainTitle, mergeGold(items), 0);
        addLog(d, t(`${actLabel(nextAct, 'KR')} 시작! 체력 +${healed}`, `${actLabel(nextAct, 'EN')} begins! +${healed} HP`), 'good');
        if (isEndless(d.mode) && nextAct > FINAL_ACT) {
          addLog(d, t('적이 한 단계 더 세졌다', 'The foes grow stronger'), 'bad');
        }
      }
      commit(d);
    },
  };
});

/**
 * 저장할 만한 순간인지 보고, 그렇다면 지금 상태를 적는다.
 * 던전 화면이면서 전투도 배치 연출도 없고, 고립으로 끝나지도 않은 때만 적는다.
 */
const maybeSaveRun = () => {
  const s = useRunStore.getState();
  if (useGameStore.getState().status !== 'DUNGEON') return;
  if (s.currentEncounter || s.placeAnim || s.stranded || s.startedAt === 0) return;
  writeSavedRun(snapshot(s));
};

useRunStore.subscribe(maybeSaveRun);

useGameStore.subscribe((game, prev) => {
  if (game.status === prev.status) return;
  // 런이 끝났거나 메뉴로 돌아왔으면 저장을 지운다
  if (game.status === 'GAMEOVER' || game.status === 'VICTORY' || game.status === 'MENU') {
    clearSavedRun();
    return;
  }
  maybeSaveRun();
});
