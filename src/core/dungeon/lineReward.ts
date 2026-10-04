import type { Rarity, TileCard } from '../../types/dungeon';
import { randInt, shuffle } from '../random';
import { TRINKETS, TRINKET_BY_ID } from '../items/trinkets';

/**
 * 던전 라인 클리어 보상 (2026-09-28 개편).
 *
 * 세로 열을 채우면 지운 줄 수만큼 뽑기를 한다. 뽑기 한 번마다 카드 세 장이 깔리고
 * 그중 하나를 고른다. 줄을 많이 지울수록 좋은 카드가 깔릴 확률이 오른다.
 * 무엇을 고르든 블록 하나가 덤으로 따라온다.
 */

/** 보상의 값어치 단계 */
export type RewardTier = 1 | 2 | 3;

export type DrawKind = 'GOLD' | 'TICKET' | 'TRINKET';

/** 카드 한 장 */
export type DrawCard = {
  kind: DrawKind;
  tier: RewardTier;
  /** 골드 액수 또는 강화권 장수 */
  amount?: number;
  /** 장신구 id */
  itemId?: string;
  /** 이 카드를 고르면 함께 받는 블록 */
  block?: TileCard;
};

/**
 * 한 번에 지운 줄 수별 단계 확률.
 * 1줄은 거의 1단계, 4줄 이상이면 3단계가 자주 나온다.
 */
const TIER_ODDS: Record<number, [number, number, number]> = {
  1: [0.75, 0.23, 0.02],
  2: [0.55, 0.38, 0.07],
  3: [0.35, 0.48, 0.17],
  4: [0.15, 0.50, 0.35],
};

export const tierOdds = (lines: number) => TIER_ODDS[Math.max(1, Math.min(lines, 4))];

/** 이번 카드의 단계를 뽑는다 */
const rollTier = (lines: number): RewardTier => {
  const [t1, t2] = tierOdds(lines);
  const r = Math.random();
  if (r < t1) return 1;
  if (r < t1 + t2) return 2;
  return 3;
};

/** 단계별 골드 범위 */
const GOLD_RANGE: Record<RewardTier, [number, number]> = {
  1: [40, 70],
  2: [90, 140],
  3: [190, 260],
};

/** 단계별 강화권 장수 */
const TICKET_COUNT: Record<RewardTier, number> = { 1: 1, 2: 2, 3: 4 };

/** 단계별로 나올 수 있는 물건 등급 */
const ITEM_RARITY: Record<RewardTier, Rarity[]> = {
  1: ['COMMON'],
  2: ['COMMON', 'RARE'],
  3: ['RARE', 'EPIC', 'LEGENDARY'],
};

/**
 * 단계마다 나올 수 있는 카드 종류.
 * 장신구는 값어치가 커서 2단계부터 나온다.
 */
const KINDS_BY_TIER: Record<RewardTier, DrawKind[]> = {
  1: ['GOLD', 'GOLD', 'TICKET'],
  2: ['GOLD', 'TICKET', 'TRINKET'],
  3: ['GOLD', 'TICKET', 'TRINKET', 'TRINKET'],
};

type Ctx = {
  /** 이미 지니고 있는 장신구. 겹치지 않게 뺀다. */
  ownedTrinkets: string[];
};

/** 그 단계에서 낼 수 있는 장신구 하나 */
const pickTrinket = (tier: RewardTier, ctx: Ctx): string | null => {
  const rarities = ITEM_RARITY[tier];
  const pool = TRINKETS.filter(t => rarities.includes(t.rarity) && !ctx.ownedTrinkets.includes(t.id));
  if (pool.length === 0) return null;
  return pool[Math.floor(Math.random() * pool.length)].id;
};

/** 카드 한 장을 만든다. 만들 수 없으면 골드로 대신한다. */
const makeCard = (kind: DrawKind, tier: RewardTier, ctx: Ctx): DrawCard => {
  if (kind === 'TRINKET') {
    const id = pickTrinket(tier, ctx);
    if (id) return { kind, tier, itemId: id };
  }
  if (kind === 'TICKET') return { kind, tier, amount: TICKET_COUNT[tier] };
  const [lo, hi] = GOLD_RANGE[tier];
  return { kind: 'GOLD', tier, amount: randInt(lo, hi) };
};

/** 같은 카드가 두 장 깔리지 않게 하려고 쓴다 */
const keyOf = (card: DrawCard) => `${card.kind}:${card.itemId ?? card.tier}`;

/**
 * 뽑기 한 번에 깔 카드 세 장.
 * 장마다 단계를 따로 굴려서, 좋은 카드와 평범한 카드가 섞이게 한다.
 */
export const drawCards = (lines: number, ctx: Ctx): DrawCard[] => {
  const out: DrawCard[] = [];
  const used = new Set<string>();
  for (let guard = 0; out.length < 3 && guard < 40; guard++) {
    const tier = rollTier(lines);
    const kinds = shuffle(KINDS_BY_TIER[tier]);
    const card = makeCard(kinds[0], tier, ctx);
    const key = keyOf(card);
    if (used.has(key)) continue;
    used.add(key);
    out.push(card);
  }
  // 그래도 모자라면 골드로 채운다
  while (out.length < 3) {
    const [lo, hi] = GOLD_RANGE[1];
    out.push({ kind: 'GOLD', tier: 1, amount: randInt(lo, hi) });
  }
  return out;
};

/** 카드에 붙는 이름과 설명 */
export const cardName = (card: DrawCard, lang: 'KR' | 'EN') => {
  switch (card.kind) {
    case 'GOLD':
      return lang === 'KR' ? `골드 ${card.amount}` : `${card.amount} gold`;
    case 'TICKET':
      return lang === 'KR' ? `무료 강화권 ${card.amount}장` : `${card.amount} free ticket(s)`;
    case 'TRINKET':
      return TRINKET_BY_ID[card.itemId ?? '']?.name[lang] ?? '';
  }
};

export const cardDesc = (card: DrawCard, lang: 'KR' | 'EN') => {
  switch (card.kind) {
    case 'GOLD':
      return lang === 'KR' ? '바로 쓸 수 있는 돈' : 'Spend it right away';
    case 'TICKET':
      return lang === 'KR' ? '골드 없이 강화한다' : 'Upgrade without gold';
    case 'TRINKET':
      return TRINKET_BY_ID[card.itemId ?? '']?.desc[lang] ?? '';
  }
};

/** 카드의 등급. 테두리 색에 쓴다. */
export const cardRarity = (card: DrawCard): Rarity => {
  if (card.kind === 'TRINKET') return TRINKET_BY_ID[card.itemId ?? '']?.rarity ?? 'COMMON';
  return card.tier === 3 ? 'EPIC' : card.tier === 2 ? 'RARE' : 'COMMON';
};
