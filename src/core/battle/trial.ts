import type { L } from './upgrades';
import { GRID_HEIGHT } from '../constants';

/**
 * 시련의 방 (2026-09-20, 2026-10-22 개편).
 *
 * 이벤트 표식과 적이 한 배치에 함께 덮이면 전투가 아니라 시련이 열린다.
 * 적을 때려서 이기는 방이 아니다. 주어진 과제를 제한 시간 안에 풀고 빠져나가는 방이다.
 * 풀면 무작위 보상을 받고, 못 풀면 대가를 치른다. 대가는 들어가기 전에 미리 알려 준다.
 *
 * 2026-10-22: 폭탄 해체를 없앴다. 발굴은 판이 거의 꽉 찬 채로 시작하고,
 * 질주와 각인은 과제량을 늘렸다. 보상은 매번 다르게 굴린다 (rollTrialRewards).
 * 2026-10-23: 발굴의 보물을 판 맨 아래 몇 줄로 옮겼다. 위의 방해줄을 거의 다 파내야 닿는다.
 */
export type TrialId = 'DIG' | 'SPRINT' | 'PUZZLE';

export const TRIALS: TrialId[] = ['DIG', 'SPRINT', 'PUZZLE'];

/** 못 풀었을 때 치르는 대가 */
export type TrialPenaltyId = 'HP' | 'CURSE' | 'BLOCKS' | 'GOLD';

export const TRIAL_PENALTIES: TrialPenaltyId[] = ['HP', 'CURSE', 'BLOCKS', 'GOLD'];

export type TrialSpec = {
  /** 제한 시간 (초) */
  seconds: number;
  /** 발굴: 깔리는 방해줄 수. 판 위에 블록 두 개 남짓 놓을 자리만 남는다. */
  digRows: number;
  /** 발굴: 보물이 묻히는 자리 (판 맨 아래에서부터 몇 줄 안) */
  digDepth: number;
  /** 발굴: 묻힌 보물 수 (전부 캐야 한다) */
  digTreasures: number;
  /** 질주: 지워야 하는 줄 수 */
  sprintLines: number;
  /** 각인: 성공해야 하는 T-스핀 또는 테트리스 횟수 */
  puzzleGoal: number;
  /** 대가: 잃는 최대 체력 비율 */
  hpLoss: number;
  /** 대가: 압수당하는 블록 수 */
  blockLoss: number;
  /** 대가: 압수당하는 골드 비율 */
  goldLoss: number;
  /** 대가: 저주가 걸리는 전투 수 */
  curseBattles: number;
};

/** 발굴에서 방해줄 위로 남는 빈 줄 (보이는 판 기준). 블록 두 개를 잘못 놓으면 천장에 닿는다. */
export const DIG_FREE_ROWS = 2;

/** 막이 올라갈수록 과제가 커진다 */
export const trialSpec = (act: number): TrialSpec => {
  const a = Math.max(1, Math.min(act, 5));
  return {
    seconds: 70,
    digRows: GRID_HEIGHT - DIG_FREE_ROWS,
    digDepth: 3 + a,
    digTreasures: 2 + Math.ceil(a / 2),
    sprintLines: 12 + a * 3,
    puzzleGoal: 2 + a,
    hpLoss: 0.2,
    blockLoss: 2,
    goldLoss: 0.3,
    curseBattles: 2,
  };
};

export const TRIAL_META: Record<TrialId, { name: L; goal: (s: TrialSpec) => L }> = {
  DIG: {
    name: { KR: '발굴', EN: 'Excavation' },
    goal: s => ({
      KR: `판이 방해줄로 거의 꽉 찬 채 시작해요. 맨 아래 ${s.digDepth}줄 안에 묻힌 보물 ${s.digTreasures}칸을 모두 캐내세요. 블록 두 개만 잘못 놓아도 천장에 닿아요.`,
      EN: `The board starts nearly full of garbage. Dig out all ${s.digTreasures} treasures buried in the bottom ${s.digDepth} rows. Two bad drops and you top out.`,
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

/**
 * 시련 보상 (2026-10-22).
 *
 * 예전에는 막마다 골드·블록·강화권이 정해져 있었다. 이제 골드는 언제나 주되 액수가 흔들리고,
 * 여기에 아래 목록에서 2가지(25%로 3가지)를 서로 다르게 더 뽑는다. 막이 깊을수록
 * 장신구와 강화권이 잘 나오고, 저주 정화는 저주가 걸려 있을 때만 나온다.
 */
export type TrialReward =
  | { kind: 'GOLD'; amount: number }
  | { kind: 'BLOCKS'; count: number }
  | { kind: 'LARGE_BLOCK' }
  | { kind: 'TICKET'; count: number }
  | { kind: 'TRINKET' }
  | { kind: 'HEAL'; ratio: number }
  | { kind: 'MAX_HP'; amount: number }
  | { kind: 'CLEANSE' };

export type TrialExtraKind = Exclude<TrialReward['kind'], 'GOLD'>;

/** 막별 덤 보상 가중치. 막이 깊을수록 장신구와 강화권이 잘 나온다. */
export const trialRewardWeights = (act: number, cursed: boolean): Record<TrialExtraKind, number> => {
  const a = Math.max(1, Math.min(act, 5));
  return {
    BLOCKS: 4,
    LARGE_BLOCK: 2,
    TICKET: a >= 2 ? 1 + a * 0.5 : 0,
    TRINKET: 0.5 + a * 0.5,
    HEAL: 2,
    MAX_HP: 2,
    CLEANSE: cursed ? 3 : 0,
  };
};

/** 골드 기준액. 실제로는 70%~130% 사이에서 흔들린다. */
export const trialGoldBase = (act: number) => 60 + Math.max(1, Math.min(act, 5)) * 50;

const pickWeighted = <T extends string>(weights: Record<T, number>, rand: () => number): T | null => {
  const entries = (Object.entries(weights) as [T, number][]).filter(([, w]) => w > 0);
  const total = entries.reduce((s, [, w]) => s + w, 0);
  if (total <= 0) return null;
  let r = rand() * total;
  for (const [k, w] of entries) {
    r -= w;
    if (r < 0) return k;
  }
  return entries[entries.length - 1][0];
};

/** 시련 보상을 굴린다. 골드 하나와 서로 다른 덤 2~3가지. */
export const rollTrialRewards = (act: number, opts: { cursed?: boolean } = {}, rand: () => number = Math.random): TrialReward[] => {
  const a = Math.max(1, Math.min(act, 5));
  const out: TrialReward[] = [{ kind: 'GOLD', amount: Math.round(trialGoldBase(act) * (0.7 + rand() * 0.6)) }];
  const weights = trialRewardWeights(act, !!opts.cursed);
  const extras = rand() < 0.25 ? 3 : 2;
  for (let i = 0; i < extras; i++) {
    const kind = pickWeighted(weights, rand);
    if (!kind) break;
    weights[kind] = 0; // 같은 종류는 두 번 나오지 않는다
    switch (kind) {
      case 'BLOCKS': out.push({ kind, count: 1 + Math.floor(rand() * 2) + (a >= 4 ? 1 : 0) }); break;
      case 'LARGE_BLOCK': out.push({ kind }); break;
      case 'TICKET': out.push({ kind, count: a >= 4 && rand() < 0.3 ? 2 : 1 }); break;
      case 'TRINKET': out.push({ kind }); break;
      case 'HEAL': out.push({ kind, ratio: 0.25 }); break;
      case 'MAX_HP': out.push({ kind, amount: 5 + a * 2 }); break;
      case 'CLEANSE': out.push({ kind }); break;
    }
  }
  return out;
};
