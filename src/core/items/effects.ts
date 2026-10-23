import { FAMILY_FOR_KIND } from '../battle/upgrades';
import type { ClearKind, Levels } from '../battle/upgrades';
import type { TetrominoType } from '../../types/tetromino';
import { applySets } from './sets';

/** 손에 이만큼 쌓이면 보상 블록이 거의 나오지 않는다 */
export const HAND_SOFT_CAP = 12;

/**
 * 장신구 효과 모으기 (2026-09-25).
 *
 * 지니고 있는 장신구를 한 번 훑어서 수치 하나로 합친다.
 * 전투와 던전 곳곳에서 이 값만 읽으면 되도록 해서, 장신구가 늘어도 손볼 곳이 안 늘어나게 한다.
 */
export type TrinketEffects = {
  // ── 개척 ──
  /** 얻는 순간 손에 들어오는 블록 수 */
  gainBlocks: number;
  /** 손에 들 수 있는 블록 수 */
  handCap: number;
  /** 블록을 놓을 때 밝혀지는 범위 */
  lightRadius: number;
  /** 퍼펙트 핏 골드 */
  perfectFitGold: number;
  /** 라인 클리어 골드 보상 배수 */
  resonanceGold: number;
  /** 전투에서 이겼을 때 덤으로 받는 블록 */
  extraWinBlocks: number;
  /** 보상 블록 등급이 이쪽으로 치우친다 */
  favorSmall: boolean;
  favorBig: boolean;
  /** 새 막에서 지도를 전부 밝힌다 */
  revealMap: boolean;

  // ── 공격 ──
  /** 공격 종류별로 더해 주는 데미지 */
  flatDamage: Record<ClearKind, number>;
  /** 공격 종류별로, 그 공격을 맡은 블록 계열 강화 1레벨당 더해 주는 데미지 (장신구 세트) */
  familyFlat: Record<ClearKind, number>;
  /** 콤보 1당 추가 배수 */
  comboRate: number;
  /** 전투 시작 직후 잠깐 걸리는 데미지 배수 */
  openingMult: number;
  /** 퍼펙트 클리어로 지웠을 때 곱하는 값 */
  perfectMult: number;
  /** 방해줄을 상쇄할 때 적에게 더 주는 데미지 */
  cancelBonus: number;
  /** 방해줄을 상쇄할 때마다 쌓이는 데미지 (한 번에 이만큼) */
  cancelStack: number;
  /** 쌓인 데미지의 상한 */
  cancelStackMax: number;
  /** T-스핀을 이 횟수만큼 성공하면 T-스핀 데미지가 오른다 */
  tspinRampAt: number;
  /** 그때 오르는 T-스핀 데미지 */
  tspinRampBonus: number;
  /** 퍼펙트 클리어 보너스 추가 데미지 */
  perfectBonus: number;
  /** 전투에서 처음 지운 줄에 곱하는 값 */
  firstStrikeMult: number;
  /** 내 체력이 절반 아래일 때 곱하는 값 */
  lowHpMult: number;
  /** 적 체력이 25% 아래일 때 곱하는 값 */
  executeMult: number;
  /** 늘 곱해지는 값 (저주 장신구) */
  allDamageMult: number;

  // ── 방어 ──
  /** 최대 체력 추가 */
  maxHp: number;
  /** 천장 충돌 피해 비율 */
  topOutRatio: number;
  /** 전투를 시작할 때 받는 보호막 */
  startShields: number;
  /** 방해줄 1줄을 받을 때마다 적에게 주는 데미지 */
  garbageThorns: number;
  /** 전투마다 처음 이만큼의 방해줄 공격을 무효로 만든다 */
  negateGarbageHits: number;
  /** 전투에서 이기면 회복하는 체력 */
  winHeal: number;

  // ── 스킬 ──
  /** 전투를 시작할 때 게이지를 이 비율만큼 채운다 */
  startCharge: number;
  /** 스킬 충전에 필요한 횟수를 이만큼 줄인다 */
  chargeCut: number;
  /** 스킬을 써도 게이지가 남을 확률 */
  keepChargeChance: number;

  // ── 재물 ──
  /** 상점 값에 곱하는 값 */
  shopMult: number;
  /** 블록 매입가에 곱하는 값 */
  sellMult: number;
  /** 턴이 끝날 때 붙는 이자 비율 */
  interestRate: number;
  /** 이자 상한 */
  interestCap: number;
  /** 시련 제한 시간 추가 (초) */
  trialSeconds: number;
  /** 시련 성공 보상 배수 */
  trialReward: number;
  /** 전투 승리 골드 배수 */
  goldMult: number;

  // ── 저주 ──
  /** 모든 전투가 엘리트 전투로 바뀐다 */
  allElite: boolean;
  /** 얻는 순간 강화 하나가 만렙이 된다 */
  maxOneUpgrade: boolean;
  /** 가방마다 한 개씩 더 들어오는 블록 (긴 미노 교본) */
  bagExtra: TetrominoType | null;
  /** 퍼펙트 클리어를 하면 스킬 게이지가 가득 차는가 (퍼클 루프 도해) */
  perfectCharge: boolean;
  /** 이 줄 수 이상으로 쌓여 있으면 데미지에 곱하는 값 (산악 측연선) */
  highStackRows: number;
  highStackMult: number;
  /** 줄을 지운 뒤 판이 이 줄 수 이하로 낮으면 데미지에 곱하는 값 (퍼펙트 클리어 계열) */
  lowStackRows: number;
  lowStackMult: number;
};

/**
 * 퍼펙트 클리어 계열의 "낮은 판" 기준 (2026-10-23).
 * 퍼펙트 클리어는 한 판에 한 번 나올까 말까라 그 장신구들이 평소에는 쓸모가 없었다.
 * 판을 낮고 깨끗하게 유지하는 플레이에도 보상이 가도록, 지운 뒤 판이 이만큼 이하이면 데미지를 더한다.
 */
export const LOW_STACK_ROWS = 4;

const EMPTY: TrinketEffects = {
  gainBlocks: 0, handCap: HAND_SOFT_CAP, lightRadius: 0, perfectFitGold: 8, resonanceGold: 1,
  extraWinBlocks: 0, favorSmall: false, favorBig: false, revealMap: false,
  flatDamage: { SINGLE: 0, DOUBLE: 0, TRIPLE: 0, TETRIS: 0, TSPIN: 0 },
  familyFlat: { SINGLE: 0, DOUBLE: 0, TRIPLE: 0, TETRIS: 0, TSPIN: 0 },
  comboRate: 0, perfectBonus: 0, firstStrikeMult: 1, lowHpMult: 1, executeMult: 1, allDamageMult: 1,
  openingMult: 1, perfectMult: 1, cancelBonus: 0, cancelStack: 0, cancelStackMax: 0,
  tspinRampAt: 0, tspinRampBonus: 0,
  maxHp: 0, topOutRatio: 0.25, startShields: 0, garbageThorns: 0, negateGarbageHits: 0, winHeal: 0,
  startCharge: 0, chargeCut: 0, keepChargeChance: 0,
  shopMult: 1, sellMult: 1, interestRate: 0, interestCap: 0, trialSeconds: 0, trialReward: 1, goldMult: 1,
  allElite: false, maxOneUpgrade: false,
  bagExtra: null, perfectCharge: false, highStackRows: 0, highStackMult: 1,
  lowStackRows: 0, lowStackMult: 1,
};

/** 전투 시작 직후 버프가 걸려 있는 시간 */
export const OPENING_BUFF_MS = 10000;

/** 장신구 하나가 무엇을 바꾸는지 */
const APPLY: Record<string, (e: TrinketEffects) => void> = {
  // 개척
  measuring_tape: e => { e.gainBlocks += 2; },
  miners_pick: e => { e.extraWinBlocks += 1; },
  empty_pack: e => { e.handCap = Math.max(e.handCap, 16); },
  compass: e => { e.lightRadius += 1; },
  scouts_map: e => { e.revealMap = true; },
  robbers_glove: e => { e.perfectFitGold = 20; },
  masons_chisel: e => { e.favorSmall = true; },
  plumb_weight: e => { e.favorBig = true; },
  sounding_lead: e => { e.resonanceGold *= 1.3; },

  // 공격
  chipped_whetstone: e => { e.flatDamage.SINGLE += 3; },
  honed_whetstone: e => { e.flatDamage.SINGLE += 6; },
  master_whetstone: e => { e.flatDamage.SINGLE += 9; },
  twin_charm: e => { e.flatDamage.DOUBLE += 3; },
  twofold_charm: e => { e.flatDamage.DOUBLE += 6; },
  gemini_charm: e => { e.flatDamage.DOUBLE += 9; },
  // 트리플은 나오는 비중이 작아 (2026-10-23) 다른 계열과 100G당 효율을 맞추려 수치를 올렸다
  triangle_rune: e => { e.flatDamage.TRIPLE += 13; },
  trine_rune: e => { e.flatDamage.TRIPLE += 26; },
  trinity_rune: e => { e.flatDamage.TRIPLE += 40; },
  square_seal: e => { e.flatDamage.TETRIS += 8; },
  solid_seal: e => { e.flatDamage.TETRIS += 17; },
  crown_seal: e => { e.flatDamage.TETRIS += 34; },
  bent_nail: e => { e.flatDamage.TSPIN += 7; },
  crooked_nail: e => { e.flatDamage.TSPIN += 14; },
  spiral_nail: e => { e.flatDamage.TSPIN += 28; },
  chain_link: e => { e.comboRate += 0.08; },
  double_link: e => { e.comboRate += 0.12; },
  endless_link: e => { e.comboRate += 0.16; },
  first_breath_flint: e => { e.openingMult *= 1.2; },
  opening_horn: e => { e.openingMult *= 1.4; },
  vanguard_banner: e => { e.openingMult *= 1.6; },
  riposte_wedge: e => { e.cancelBonus += 8; },
  gathering_spite: e => { e.cancelStack += 2; e.cancelStackMax += 20; },
  whirling_axis: e => { e.tspinRampAt = 3; e.tspinRampBonus += 8; },
  // 퍼펙트 클리어 계열은 낮은 판 보너스도 함께 준다 (2026-10-23)
  clean_hands: e => { e.perfectMult *= 1.5; e.lowStackRows = LOW_STACK_ROWS; e.lowStackMult *= 1.12; },
  spotless_oath: e => { e.perfectMult *= 2; e.lowStackRows = LOW_STACK_ROWS; e.lowStackMult *= 1.18; },
  flawless_constellation: e => { e.perfectMult *= 2.5; e.lowStackRows = LOW_STACK_ROWS; e.lowStackMult *= 1.25; },
  flawless_sigil: e => { e.perfectBonus += 50; e.lowStackRows = LOW_STACK_ROWS; e.lowStackMult *= 1.15; },
  first_strike_ring: e => { e.firstStrikeMult *= 3; },
  butchers_apron: e => { e.lowHpMult *= 1.3; },
  executioners_brand: e => { e.executeMult *= 1.5; },

  // 방어
  steel_ribs: e => { e.maxHp += 30; },
  ashen_charm: e => { e.topOutRatio -= 0.1; },
  breakwater: e => { e.startShields += 10; },
  double_breakwater: e => { e.startShields += 15; },
  great_breakwater: e => { e.startShields += 20; },
  mirror_shard: e => { e.garbageThorns += 1; },
  cuirass_plate: e => { e.negateGarbageHits += 1; },
  field_poultice: e => { e.winHeal += 8; },
  // 2026-10-23 추가
  bandage_roll: e => { e.winHeal += 4; },
  thick_hide: e => { e.maxHp += 50; },
  last_stand: e => { e.topOutRatio -= 0.15; },
  watchtower: e => { e.negateGarbageHits += 2; },
  thorn_mail: e => { e.garbageThorns += 3; e.maxHp += 20; },

  // 스킬
  priming_water: e => { e.startCharge = Math.max(e.startCharge, 0.5); },
  resonant_stone: e => { e.chargeCut += 1; },
  echo_bell: e => { e.keepChargeChance += 0.2; },
  // 2026-10-23 추가
  focus_incense: e => { e.startCharge = Math.max(e.startCharge, 0.25); },
  overflow_cup: e => { e.chargeCut += 1; e.keepChargeChance += 0.15; },
  resonant_core: e => { e.chargeCut += 1; e.startCharge = Math.max(e.startCharge, 0.5); },
  fevered_idol: e => { e.chargeCut += 2; e.maxHp -= 25; },

  // 재물
  merchants_scale: e => { e.shopMult *= 0.8; e.sellMult *= 1.5; },
  interest_purse: e => { e.interestRate += 0.05; e.interestCap = Math.max(e.interestCap, 30); },
  trial_token: e => { e.trialSeconds += 20; e.trialReward *= 1.5; },
  // 2026-10-23 추가
  lucky_coin: e => { e.goldMult *= 1.15; },
  hagglers_tongue: e => { e.shopMult *= 0.9; },
  treasure_sense: e => { e.resonanceGold *= 1.5; },
  gilded_purse: e => { e.interestRate += 0.08; e.interestCap = Math.max(e.interestCap, 50); },
  blood_pact: e => { e.goldMult *= 1.6; e.topOutRatio += 0.1; },
  glass_blade: e => { e.allDamageMult *= 1.35; e.topOutRatio += 0.15; },
  greedy_sack: e => { e.handCap = Math.max(e.handCap, 20); e.shopMult *= 1.25; },
  cursed_skull: e => { e.allDamageMult *= 1.25; e.maxHp -= 35; },
  crown_of_hubris: e => { e.allElite = true; e.maxOneUpgrade = true; },

  // 시작 빌드
  longbar_manual: e => { e.bagExtra = 'I'; },
  loop_chart: e => { e.perfectCharge = true; },
  mountain_line: e => { e.highStackRows = 10; e.highStackMult *= 1.3; },
};

/** 지니고 있는 장신구를 합쳐 하나의 수치로 만든다 */
/** 공격 종류별 고정 데미지에, 세트가 주는 계열 레벨 몫까지 더한 값. 전투와 데미지 표가 함께 쓴다. */
export const flatWithLevels = (e: TrinketEffects, levels: Levels): Record<ClearKind, number> => {
  const out = { ...e.flatDamage };
  for (const kind of Object.keys(out) as ClearKind[]) out[kind] += e.familyFlat[kind] * levels[FAMILY_FOR_KIND[kind]];
  return out;
};

/** 천장 충돌 피해는 장신구를 여럿 겹쳐도 이 아래로 내려가지 않는다 */
const MIN_TOP_OUT_RATIO = 0.05;
/** 스킬 게이지가 남을 확률의 상한 */
const MAX_KEEP_CHARGE = 0.6;

export const trinketEffects = (ids: string[]): TrinketEffects => {
  const e: TrinketEffects = { ...EMPTY, flatDamage: { ...EMPTY.flatDamage }, familyFlat: { ...EMPTY.familyFlat } };
  for (const id of ids) APPLY[id]?.(e);
  // 같은 줄기를 여럿 모으면 세트 보너스가 붙는다 (core/items/sets.ts)
  applySets(ids, e);
  // 더하고 빼는 효과가 겹쳐도 말이 되는 범위에 둔다
  e.topOutRatio = Math.max(MIN_TOP_OUT_RATIO, e.topOutRatio);
  e.keepChargeChance = Math.min(MAX_KEEP_CHARGE, e.keepChargeChance);
  return e;
};

/** 장신구가 없을 때의 기본값 */
export const NO_TRINKETS = trinketEffects([]);
