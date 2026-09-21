import type { L } from './upgrades';

/**
 * 시련의 방 (2026-09-20).
 *
 * 이벤트 표식과 적이 한 배치에 함께 덮이면 전투가 아니라 시련이 열린다.
 * 적을 때려서 이기는 방이 아니다. 주어진 과제를 제한 시간 안에 풀고 빠져나가는 방이다.
 * 풀면 큰 보상을 받고, 못 풀면 대가를 치른다. 대가는 들어가기 전에 미리 알려 준다.
 */
export type TrialId = 'BOMB' | 'DIG' | 'SPRINT' | 'PUZZLE';

export const TRIALS: TrialId[] = ['BOMB', 'DIG', 'SPRINT', 'PUZZLE'];

/** 못 풀었을 때 치르는 대가 */
export type TrialPenaltyId = 'HP' | 'CURSE' | 'BLOCKS' | 'GOLD';

export const TRIAL_PENALTIES: TrialPenaltyId[] = ['HP', 'CURSE', 'BLOCKS', 'GOLD'];

export type TrialSpec = {
  /** 제한 시간 (초) */
  seconds: number;
  /** 폭탄 해체: 해체해야 하는 폭탄 수 */
  bombGoal: number;
  /** 폭탄 해체: 폭탄 하나가 버티는 블록 수 */
  bombFuse: number;
  /** 폭탄 해체: 블록을 이 수만큼 놓을 때마다 폭탄이 하나 더 생긴다 */
  bombEvery: number;
  /** 폭탄 해체: 이만큼 터지면 실패 */
  bombAllowed: number;
  /** 발굴: 깔리는 방해줄 수 */
  digRows: number;
  /** 발굴: 묻힌 보물 수 (전부 캐야 한다) */
  digTreasures: number;
  /** 질주: 지워야 하는 줄 수 */
  sprintLines: number;
  /** 각인: 성공해야 하는 T-스핀 또는 테트리스 횟수 */
  puzzleGoal: number;
  /** 보상 골드 */
  gold: number;
  /** 보상 블록 수 */
  blocks: number;
  /** 보상 무료 강화권 수 */
  tickets: number;
  /** 대가: 잃는 최대 체력 비율 */
  hpLoss: number;
  /** 대가: 압수당하는 블록 수 */
  blockLoss: number;
  /** 대가: 압수당하는 골드 비율 */
  goldLoss: number;
  /** 대가: 저주가 걸리는 전투 수 */
  curseBattles: number;
};

/** 막이 올라갈수록 과제도 보상도 대가도 커진다 */
export const trialSpec = (act: number): TrialSpec => {
  const a = Math.max(1, Math.min(act, 5));
  return {
    seconds: 70,
    bombGoal: 2 + a,
    bombFuse: Math.max(6, 11 - a),
    bombEvery: Math.max(4, 8 - a),
    bombAllowed: 2,
    digRows: 3 + a,
    digTreasures: 2 + Math.ceil(a / 2),
    sprintLines: 8 + a * 2,
    puzzleGoal: 1 + Math.ceil(a / 2),
    gold: 80 + a * 70,
    blocks: 1 + Math.floor(a / 2),
    tickets: a >= 3 ? 1 : 0,
    hpLoss: 0.2,
    blockLoss: 2,
    goldLoss: 0.3,
    curseBattles: 2,
  };
};

export const TRIAL_META: Record<TrialId, { name: L; goal: (s: TrialSpec) => L }> = {
  BOMB: {
    name: { KR: '폭탄 해체', EN: 'Defuse' },
    goal: s => ({
      KR: `폭탄 ${s.bombGoal}개를 해체하세요. 블록 ${s.bombEvery}개마다 폭탄이 하나 떨어지고, 블록을 놓을 때마다 숫자가 1씩 줄어요. 폭탄이 든 줄을 지우면 해체돼요. ${s.bombAllowed}개가 터지면 실패예요.`,
      EN: `Defuse ${s.bombGoal} bombs. One drops every ${s.bombEvery} pieces and ticks down as you place. Clear its row to defuse. ${s.bombAllowed} explosions and you fail.`,
    }),
  },
  DIG: {
    name: { KR: '발굴', EN: 'Excavation' },
    goal: s => ({
      KR: `방해줄 ${s.digRows}줄에 묻힌 보물 ${s.digTreasures}칸을 모두 캐내세요.`,
      EN: `Dig out all ${s.digTreasures} treasures buried in ${s.digRows} garbage rows.`,
    }),
  },
  SPRINT: {
    name: { KR: '질주', EN: 'Sprint' },
    goal: s => ({
      KR: `${s.sprintLines}줄을 지우세요.`,
      EN: `Clear ${s.sprintLines} rows.`,
    }),
  },
  PUZZLE: {
    name: { KR: '각인', EN: 'Sigil' },
    goal: s => ({
      KR: `T-스핀이나 테트리스를 ${s.puzzleGoal}번 성공하세요.`,
      EN: `Land ${s.puzzleGoal} T-spins or Tetrises.`,
    }),
  },
};

export const PENALTY_META: Record<TrialPenaltyId, { name: L; desc: (s: TrialSpec) => L }> = {
  HP: {
    name: { KR: '쇠약', EN: 'Withering' },
    desc: s => ({
      KR: `최대 체력의 ${Math.round(s.hpLoss * 100)}%를 잃어요`,
      EN: `Lose ${Math.round(s.hpLoss * 100)}% of your max HP`,
    }),
  },
  CURSE: {
    name: { KR: '저주', EN: 'Curse' },
    desc: s => ({
      KR: `다음 전투 ${s.curseBattles}번에 저주 미노가 섞여요`,
      EN: `Cursed pieces appear in your next ${s.curseBattles} fights`,
    }),
  },
  BLOCKS: {
    name: { KR: '압수', EN: 'Seizure' },
    desc: s => ({
      KR: `손에 든 블록 ${s.blockLoss}개를 빼앗겨요`,
      EN: `Lose ${s.blockLoss} blocks from your hand`,
    }),
  },
  GOLD: {
    name: { KR: '강탈', EN: 'Robbery' },
    desc: s => ({
      KR: `가진 골드의 ${Math.round(s.goldLoss * 100)}%를 빼앗겨요`,
      EN: `Lose ${Math.round(s.goldLoss * 100)}% of your gold`,
    }),
  },
};
