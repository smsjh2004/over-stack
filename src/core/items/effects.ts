import type { ClearKind } from '../battle/upgrades';
import type { TetrominoType } from '../../types/tetromino';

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
  /** 전투마다 첫 방해줄 공격을 무효로 만든다 */
  negateFirstGarbage: boolean;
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
};

const EMPTY: TrinketEffects = {
  gainBlocks: 0, handCap: HAND_SOFT_CAP, lightRadius: 0, perfectFitGold: 8, resonanceGold: 1,
  extraWinBlocks: 0, favorSmall: false, favorBig: false, revealMap: false,
  flatDamage: { SINGLE: 0, DOUBLE: 0, TRIPLE: 0, TETRIS: 0, TSPIN: 0 },
  comboRate: 0, perfectBonus: 0, firstStrikeMult: 1, lowHpMult: 1, executeMult: 1, allDamageMult: 1,
  openingMult: 1, perfectMult: 1, cancelBonus: 0, cancelStack: 0, cancelStackMax: 0,
  tspinRampAt: 0, tspinRampBonus: 0,
  maxHp: 0, topOutRatio: 0.25, startShields: 0, garbageThorns: 0, negateFirstGarbage: false, winHeal: 0,
  startCharge: 0, chargeCut: 0, keepChargeChance: 0,
  shopMult: 1, sellMult: 1, interestRate: 0, interestCap: 0, trialSeconds: 0, trialReward: 1,
  allElite: false, maxOneUpgrade: false,
  bagExtra: null, perfectCharge: false, highStackRows: 0, highStackMult: 1,
};

/** 전투 시작 직후 버프가 걸려 있는 시간 */
export const OPENING_BUFF_MS = 10000;

/** 장신구 하나가 무엇을 바꾸는지 */
const APPLY: Record<string, (e: TrinketEffects) => void> = {
  // 개척
  measuring_tape: e => { e.gainBlocks += 2; },
  miners_pick: e => { e.extraWinBlocks += 1; },
  empty_pack: e => { e.handCap = 16; },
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
  triangle_rune: e => { e.flatDamage.TRIPLE += 8; },
  trine_rune: e => { e.flatDamage.TRIPLE += 16; },
  trinity_rune: e => { e.flatDamage.TRIPLE += 26; },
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
  clean_hands: e => { e.perfectMult *= 1.5; },
  spotless_oath: e => { e.perfectMult *= 2; },
  flawless_constellation: e => { e.perfectMult *= 2.5; },
  flawless_sigil: e => { e.perfectBonus += 50; },
  first_strike_ring: e => { e.firstStrikeMult *= 3; },
  butchers_apron: e => { e.lowHpMult *= 1.3; },
  executioners_brand: e => { e.executeMult *= 1.5; },

  // 방어
  steel_ribs: e => { e.maxHp += 30; },
  ashen_charm: e => { e.topOutRatio = Math.min(e.topOutRatio, 0.15); },
  breakwater: e => { e.startShields += 10; },
  double_breakwater: e => { e.startShields += 15; },
  great_breakwater: e => { e.startShields += 20; },
  mirror_shard: e => { e.garbageThorns += 1; },
  cuirass_plate: e => { e.negateFirstGarbage = true; },
  field_poultice: e => { e.winHeal += 8; },

  // 스킬
  priming_water: e => { e.startCharge = Math.max(e.startCharge, 0.5); },
  resonant_stone: e => { e.chargeCut += 1; },
  echo_bell: e => { e.keepChargeChance = Math.max(e.keepChargeChance, 0.2); },

  // 재물
  merchants_scale: e => { e.shopMult *= 0.8; e.sellMult *= 1.5; },
  interest_purse: e => { e.interestRate += 0.05; e.interestCap = Math.max(e.interestCap, 30); },
  trial_token: e => { e.trialSeconds += 20; e.trialReward *= 1.5; },
  cursed_skull: e => { e.allDamageMult *= 1.25; e.maxHp -= 35; },
  crown_of_hubris: e => { e.allElite = true; e.maxOneUpgrade = true; },

  // 시작 빌드
  longbar_manual: e => { e.bagExtra = 'I'; },
  loop_chart: e => { e.perfectCharge = true; },
  mountain_line: e => { e.highStackRows = 10; e.highStackMult *= 1.3; },
};

/** 지니고 있는 장신구를 합쳐 하나의 수치로 만든다 */
export const trinketEffects = (ids: string[]): TrinketEffects => {
  const e: TrinketEffects = { ...EMPTY, flatDamage: { ...EMPTY.flatDamage } };
  for (const id of ids) APPLY[id]?.(e);
  return e;
};

/** 장신구가 없을 때의 기본값 */
export const NO_TRINKETS = trinketEffects([]);
