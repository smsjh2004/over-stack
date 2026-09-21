import { create } from 'zustand';
import type { DungeonMap, DungeonModal, EventOutcome, GainItem, Marker, RewardOption, ShopItemId, TileCard } from '../types/dungeon';
import type { Encounter } from '../core/battle/encounters';
import { battleGoldFor, createEncounter, gradeBattle } from '../core/battle/encounters';
import { START_BLOCKS, createRewardCard, createStarterDeck, rollGainCard } from '../core/dungeon/cards';
import { resonanceSpec, rollBlocks, rollGold, rollTickets } from '../core/dungeon/resonance';
import { rollBoons } from '../core/dungeon/boons';
import type { Boon } from '../core/dungeon/boons';
import { findEvent, DUNGEON_EVENTS } from '../core/dungeon/events';
import type { EventEffect, L } from '../core/dungeon/events';
import { colsOf, generateMap } from '../core/dungeon/mapGen';
import {
  applyPlacement, canPlaceAnywhere, checkPlacement, findNewFullColumns,
  getPlacementCells, isPerfectClear, isPerfectFit,
} from '../core/dungeon/rules';
import type { PlacementError } from '../core/dungeon/rules';
import { pick, uid } from '../core/random';
import {
  BASE_META, FAMILY_META, MASTERY_LEVEL, MAX_LEVEL, TIER_STEP, baseCapForAct, baseUpgradeCost, emptyBaseLevels, emptyLevels, maxLevelFor, upgradeCost,
} from '../core/battle/upgrades';
import type { BaseLevels, BaseStat, Family, Levels } from '../core/battle/upgrades';
import { PENALTY_META, TRIALS, TRIAL_META, TRIAL_PENALTIES, trialSpec } from '../core/battle/trial';
import { useGameStore } from './useGameStore';
import { useStatsStore } from './useStatsStore';
import { totalLevel } from '../core/battle/upgrades';

export const FINAL_ACT = 5;
export const START_MAX_HP = 100;
export const CAMP_HEAL = 30;
/** 일반 몬스터가 블록을 떨어뜨릴 확률 */
/** 일반 몬스터가 블록을 떨어뜨릴 확률 (2026-09-19 상향) */
export const BLOCK_DROP_CHANCE = 0.95;
/** 손에 이만큼 쌓이면 보상 블록이 거의 나오지 않는다 */
export const HAND_SOFT_CAP = 12;
/** 손이 가득 찼을 때의 블록 드랍 확률 */
export const OVERFULL_DROP_CHANCE = 0.005;
/** 그중 블록을 하나 더 떨어뜨릴 확률 */
export const BLOCK_DROP_EXTRA_CHANCE = 0.25;
export const PERFECT_CLEAR_GOLD = 100;
export const SHOP_PRICES: Record<ShopItemId, number> = { HEAL: 25, RARE_CARD: 40, BIG_CARD: 60 };
export const SHOP_HEAL = 20;
export const SHOP_DISCOUNT = 0.7;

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

interface RunData {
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
  /** 기본 데미지 강화 레벨 */
  baseLevels: BaseLevels;
  /** 무료 강화권. 골드 대신 강화 1회에 쓴다 */
  tickets: number;
  /** 런 모드. 무한·난이도 모드는 아직 잠겨 있다 */
  mode: RunMode;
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
  /** 모드를 고르고 시작 특전 화면으로 간다 */
  startRun: (mode?: RunMode) => void;
  /** 시작 특전을 고르고 던전으로 들어간다 */
  chooseBoon: (index: number) => void;
  abandonRun: () => void;
  placeCard: (cardId: string, rotation: number, row: number, col: number) => PlacementError | 'BUSY' | null;
  chooseReward: (modalId: string, index: number) => void;
  chooseEvent: (modalId: string, index: number) => void;
  buyShopItem: (modalId: string, item: ShopItemId) => void;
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
}

const t = (KR: string, EN: string): L => ({ KR, EN });

const initialPurified = (map: DungeonMap) => Array.from({ length: colsOf(map) }, () => false);

const emptyData = (): RunData => {
  const { map, gateRows } = generateMap(1);
  return {
    act: 1, turn: 1, hp: START_MAX_HP, maxHp: START_MAX_HP, gold: 0, levels: emptyLevels(), mastery: null, cursedBattles: 0, baseLevels: emptyBaseLevels(), tickets: 0,
    mode: 'NORMAL', boons: [], boon: null, startedAt: 0, campFreeUsed: true, stage: 1,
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
  act: s.act, turn: s.turn, hp: s.hp, maxHp: s.maxHp, gold: s.gold, levels: { ...s.levels }, mastery: s.mastery, cursedBattles: s.cursedBattles, baseLevels: { ...s.baseLevels }, tickets: s.tickets,
  mode: s.mode, boons: s.boons, boon: s.boon, startedAt: s.startedAt, campFreeUsed: s.campFreeUsed, stage: s.stage,
  clearCount: s.clearCount, clearCombo: s.clearCombo,
  perfectClearClaimed: s.perfectClearClaimed, bossQueued: s.bossQueued,
  map: s.map, gateRows: s.gateRows, purified: [...s.purified],
  hand: [...s.hand],
  encounterQueue: [...s.encounterQueue], currentEncounter: s.currentEncounter,
  modals: [...s.modals], log: [...s.log], banner: s.banner, stats: { ...s.stats },
  placeAnim: s.placeAnim, deferredEncounters: [...s.deferredEncounters], deferredModals: [...s.deferredModals],
});

const addLog = (d: RunData, text: L, tone: LogTone = 'info') => {
  d.log = [{ id: uid('log'), text, tone }, ...d.log].slice(0, 30);
};

/** 무작위 테트로미노 블록을 하나 모은다. */
const grantBlock = (d: RunData, items: GainItem[]) => {
  const card = rollGainCard();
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

/** 손에 블록이 너무 많은가 */
const handFull = (d: RunData) => d.hand.length >= HAND_SOFT_CAP;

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

/** 새로 가득 찬 열을 정화하고 보상을 지급한다. 클리어된 열 목록을 반환한다. */
const resolveClears = (d: RunData, perfectFit: boolean): number[] => {
  const cols = findNewFullColumns(d.map, d.purified);
  if (cols.length === 0) return cols;

  const n = cols.length;
  const modalAt = d.modals.length;
  cols.forEach(c => { d.purified[c] = true; });
  d.stats.columnsCleared += n;
  addLog(d, t(`열 ${n}개 공명!`, `${n} column(s) resonated!`), 'good');

  // 채운 열 수에 따라 골드, 블록, 강화권을 바로 받는다
  const spec = resonanceSpec(n);
  const items: GainItem[] = [];
  const gold = rollGold(spec);
  d.gold += gold;
  items.push({ kind: 'GOLD', amount: gold });
  const blocks = rollBlocks(spec);
  for (let i = 0; i < blocks; i++) {
    // 손이 가득 차 있으면 공명 블록도 거의 나오지 않는다
    if (handFull(d) && Math.random() >= OVERFULL_DROP_CHANCE) continue;
    grantBlock(d, items);
  }
  const tickets = rollTickets(spec);
  if (tickets > 0) {
    d.tickets += tickets;
    items.push({ kind: 'TICKET', count: tickets });
    addLog(d, t(`무료 강화권 ${tickets}장!`, `${tickets} free upgrade ticket(s)!`), 'good');
  }

  d.clearCount += n;

  if (!d.perfectClearClaimed && isPerfectClear(d.map)) {
    d.perfectClearClaimed = true;
    d.gold += PERFECT_CLEAR_GOLD;
    items.push({ kind: 'GOLD', amount: PERFECT_CLEAR_GOLD });
    addLog(d, t(`퍼펙트 클리어! 골드 +${PERFECT_CLEAR_GOLD}`, `Perfect Clear! +${PERFECT_CLEAR_GOLD}G`), 'gold');
  }

  const label = n >= 4 ? t('테트리스', 'Tetris') : n > 1 ? t(`열 ${n}개 공명`, `${n} columns resonated`) : t('열 공명', 'Column resonance');
  pushGain(d, t(`${label.KR} 보상`, `${label.EN} reward`), mergeGold(items), modalAt);

  d.banner = { id: uid('banner'), cols, label: CLEAR_LABELS[Math.min(n, 4)], perfectFit };
  return cols;
};

const queueBoss = (d: RunData) => {
  if (d.bossQueued) return;
  d.bossQueued = true;
  d.encounterQueue.push(createEncounter('BOSS', d.act));
};

/** 런이 끝나면 통계에 남긴다 */
const recordRun = (d: RunData, won: boolean) => {
  useStatsStore.getState().recordRun({
    at: Date.now(),
    mode: d.mode,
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

/** 새 막에 들어가면 무작위 테트로미노 3개를 받는다. */
const topUpBlocks = (d: RunData) => {
  for (let i = 0; i < START_BLOCKS; i++) d.hand.push(rollGainCard());
  addLog(d, t(`새 막을 위해 블록 ${START_BLOCKS}개를 받았다`, `Received ${START_BLOCKS} blocks for the new act`), 'good');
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

  if (foes > 0) {
    const extra = foes - 1;
    const hpBonus = extra * (covered.elites > 0 ? 0.4 : 0.7);
    const extraLines = Math.min(extra, 2);
    // 전투 시작 전에 보여줄 방 효과
    const notes: L[] = [];
    if (extra > 0) {
      notes.push(t(`적 ${foes}마리: 체력 +${Math.round(hpBonus * 100)}%, 공격 +${extraLines}줄`, `${foes} foes: +${Math.round(hpBonus * 100)}% HP, +${extraLines} attack line(s)`));
      notes.push(t(`보상 강화: 골드 ${foes}배, 블록 ${foes}개`, `Boosted loot: ${foes}x gold, ${foes} blocks`));
    }
    if (ambush) notes.push(t('공명 기습: 적 체력 -30%로 시작', 'Resonance ambush: foes start at -30% HP'));
    if (covered.shop) notes.push(t('승리하면 상점 (30% 할인)', 'Win to open a shop (30% off)'));
    if (covered.camp) notes.push(t('승리하면 캠프파이어 (회복 2배)', 'Win to rest at a campfire (double healing)'));
    if (covered.events > 0) notes.push(t('승리하면 이벤트', 'Win to trigger an event'));
    // 이벤트와 적이 한 배치에 덮이면 전투 대신 시련이 열린다.
    // 적을 때려서 이기는 방이 아니라, 과제를 풀고 빠져나가는 방이다.
    const trial = covered.events > 0 ? pick(TRIALS) : null;
    const trialPenalty = trial ? pick(TRIAL_PENALTIES) : null;
    const spec = trialSpec(d.act);
    if (trial && trialPenalty) {
      notes.length = 0;
      notes.push(t(`과제: ${TRIAL_META[trial].goal(spec).KR}`, `Task: ${TRIAL_META[trial].goal(spec).EN}`));
      notes.push(t(`제한 시간 ${spec.seconds}초. 천장에 닿아도 실패예요.`, `${spec.seconds}s limit. A top out also fails.`));
      notes.push(t(
        `성공하면 골드 ${spec.gold}, 블록 ${spec.blocks}개${spec.tickets > 0 ? `, 무료 강화권 ${spec.tickets}장` : ''}`,
        `Clear it for ${spec.gold} gold and ${spec.blocks} block(s)${spec.tickets > 0 ? ` and ${spec.tickets} ticket(s)` : ''}`,
      ));
      notes.push(t(`실패하면 ${PENALTY_META[trialPenalty].name.KR}: ${PENALTY_META[trialPenalty].desc(spec).KR}`,
        `Fail and suffer ${PENALTY_META[trialPenalty].name.EN}: ${PENALTY_META[trialPenalty].desc(spec).EN}`));
    }
    d.encounterQueue.push(createEncounter(covered.elites > 0 ? 'ELITE' : 'NORMAL', d.act, {
      stage: d.stage,
      weakened: ambush,
      hpBonus,
      extraLines,
      rewardMult: foes,
      title: trial ? t('시련의 방', 'Trial Room') : title,
      roomNotes: notes,
      trial,
      trialPenalty,
      cursed: d.cursedBattles > 0 && !trial,
    }));
    if (trial) addLog(d, t('시련의 방이 열렸다', 'A trial room opens'), 'bad');
    if (ambush) addLog(d, t('열 공명이 적을 기습했다! 적 체력 -30%로 시작', 'Resonance ambushed the foes! They start at -30% HP'), 'good');
  }
  if (covered.shop) {
    d.modals.push(shopModal(foes > 0 || inResonance('SHOP'), false));
  }
  if (covered.camp) {
    d.modals.push({ type: 'CAMP', id: uid('modal'), bonus: foes > 0 || covered.shop || inResonance('CAMP'), endsTurn: false });
    d.campFreeUsed = false;
  }
  if (covered.events > 0) {
    d.modals.push({ type: 'EVENT', id: uid('modal'), eventId: pick(DUNGEON_EVENTS).id });
    if (covered.events > 1) d.gold += 10 * (covered.events - 1);
  }
  addLog(d, t(`${title.KR} 발견`, `${title.EN} found`), foes > 0 ? 'bad' : 'info');
  return title;
};

const shopModal = (discount: boolean, endsTurn: boolean): DungeonModal => ({
  type: 'SHOP',
  id: uid('modal'),
  discount,
  bought: [],
  card: createRewardCard('RARE'),
  bigCard: createRewardCard('EPIC'),
  endsTurn,
});

const applyEffect = (d: RunData, effect: EventEffect) => {
  if (effect.maxHp) {
    d.maxHp += effect.maxHp;
    d.hp += effect.maxHp;
  }
  if (effect.hp) d.hp = Math.max(1, Math.min(d.maxHp, d.hp + effect.hp)); // 이벤트로는 죽지 않는다
  if (effect.gold) d.gold = Math.max(0, d.gold + effect.gold);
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
  // 1막은 시작 블록만으로 출발한다. 보급은 2막부터 준다.
  if (act > 1) topUpBlocks(d);
};

export const battleGold = (enc: Encounter, timeMs: number, topOuts: number) => {
  const grade = gradeBattle(enc, timeMs, topOuts);
  return { grade, gold: battleGoldFor(enc, grade) };
};

export const shopPrice = (item: ShopItemId, discount: boolean) =>
  Math.round(SHOP_PRICES[item] * (discount ? SHOP_DISCOUNT : 1));

export const useRunStore = create<RunStore>((set, get) => {
  /** draft를 커밋하고, 대기 중인 전투가 있으면 전투 화면으로 전환한다. */
  const commit = (d: RunData) => {
    if (!d.currentEncounter && d.encounterQueue.length > 0) {
      d.currentEncounter = d.encounterQueue.shift()!;
    }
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

    startRun: (mode = 'NORMAL') => {
      const d = emptyData();
      d.mode = mode;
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
      for (let i = 0; i < (boon.blocks ?? 0); i++) d.hand.push(rollGainCard());
      if (boon.maxHp) {
        d.maxHp = Math.max(20, d.maxHp + boon.maxHp);
        d.hp = Math.min(d.hp, d.maxHp);
      }
      addLog(d, t(`시작 특전: ${boon.name.KR} (${boon.desc.KR})`, `Boon: ${boon.name.EN} (${boon.desc.EN})`), 'good');
      addLog(d, t('1막 시작. 밝혀진 칸에 블록을 놓아 오른쪽 끝 보스 관문까지 개척하세요. 관문에 블록이 닿으면 보스전이 시작돼요.', 'Act 1. Place blocks on lit cells toward the boss gate. Touch the gate with a block to start the boss fight.'));
      set(d);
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
      const placed = applyPlacement(s.map, card, cells, s.gateRows);
      d.map = placed.map;
      // 블록은 1회용: 쓴 블록은 사라진다
      d.hand = d.hand.filter(c => c.id !== cardId);

      if (perfectFit) {
        d.gold += 8;
        addLog(d, t('퍼펙트 핏! 빈틈 없이 딱 맞았다 (골드 +8)', 'Perfect Fit! (+8G)'), 'gold');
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
      const stranded = !d.bossQueued && !ensurePlayable(d);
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
      if (stranded) {
        recordRun(d, false);
        set({ ...d, currentEncounter: null, encounterQueue: [], deferredEncounters: [], deferredModals: [], placeAnim: null });
        useGameStore.getState().setStatus('GAMEOVER');
        return null;
      }
      commit(d);
      return null;
    },

    upgradeFamily: (family) => {
      const s = get();
      const next = s.levels[family] + 1;
      // 극의를 가진 계열만 Lv20까지, 나머지는 Lv15에서 멈춘다
      if (next > maxLevelFor(family, s.mastery)) return false;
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
      if (next > baseCapForAct(s.act)) return false;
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
      if (!choice || (choice.cost && s.gold < choice.cost)) return;
      const d = snapshot(s);
      // 무엇이 얼마나 바뀌었는지 보여주려고 고르기 전 값을 적어 둔다
      const before = { hp: d.hp, maxHp: d.maxHp, gold: d.gold };
      // 도박이 아니면 무엇을 골랐는지 그대로 보여준다
      let text = choice.label;
      let good = true;
      if (choice.effect) applyEffect(d, choice.effect);
      if (choice.gamble) {
        const win = Math.random() < choice.gamble.chance;
        applyEffect(d, win ? choice.gamble.win : choice.gamble.lose);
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
      if (changes.length === 0) changes.push({ text: t('바뀐 것은 없다', 'Nothing changed'), good: true });
      d.modals = d.modals.map(m => (m.id === modalId && m.type === 'EVENT' ? { ...m, outcome: { text, good, changes } } : m));
      set(d);
    },

    buyShopItem: (modalId, item) => {
      const s = get();
      const modal = s.modals.find(m => m.id === modalId);
      if (!modal || modal.type !== 'SHOP' || modal.bought.includes(item)) return;
      const price = shopPrice(item, modal.discount);
      if (s.gold < price) return;
      const d = snapshot(s);
      d.gold -= price;
      if (item === 'HEAL') heal(d, SHOP_HEAL);
      if (item === 'RARE_CARD' && modal.card) applyRewardOption(d, { kind: 'CARD', card: modal.card });
      if (item === 'BIG_CARD' && modal.bigCard) applyRewardOption(d, { kind: 'CARD', card: modal.bigCard });
      d.modals = d.modals.map(m => (m.id === modalId && m.type === 'SHOP' ? { ...m, bought: [...m.bought, item] } : m));
      set(d);
    },

    campRest: (modalId) => {
      const s = get();
      const modal = s.modals.find(m => m.id === modalId);
      if (!modal || modal.type !== 'CAMP') return;
      const d = snapshot(s);
      const amount = CAMP_HEAL * (modal.bonus ? 2 : 1);
      heal(d, amount);
      addLog(d, t(`캠프파이어에서 휴식. 체력 +${amount}`, `Rested at the campfire. +${amount} HP`), 'good');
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
      const name = TRIAL_META[enc.trial].name;
      if (cleared) {
        const items: GainItem[] = [];
        d.gold += spec.gold;
        items.push({ kind: 'GOLD', amount: spec.gold });
        for (let i = 0; i < spec.blocks; i++) grantBlock(d, items);
        if (spec.tickets > 0) grantTickets(d, items, spec.tickets);
        addLog(d, t(`${name.KR} 돌파! 골드 +${spec.gold}`, `${name.EN} cleared! +${spec.gold}G`), 'good');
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
      // 블록이 다 털렸으면 더 나아갈 수 없다
      if (!ensurePlayable(d)) {
        recordRun(d, false);
        set(d);
        useGameStore.getState().setStatus('GAMEOVER');
        return;
      }
      commit(d);
      useGameStore.getState().setStatus('DUNGEON');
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
      const { grade, gold } = battleGold(enc, timeMs, topOuts);
      d.gold += gold;
      d.stats.battlesWon += 1;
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
        if (d.act >= FINAL_ACT) {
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
        ensurePlayable(d);
        addLog(d, t(`${nextAct}막 시작! 체력 +${healed}`, `Act ${nextAct} begins! +${healed} HP`), 'good');
      }
      commit(d);
    },
  };
});
