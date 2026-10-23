import type { Rarity } from '../../types/dungeon';
import { TRINKETS } from './trinkets';

/**
 * 장신구 후보 뽑기 (2026-10-23).
 *
 * 예전에는 아직 없는 장신구 전체에서 등급과 상관없이 똑같은 확률로 하나를 그냥 줬다.
 * 그래서 1막 첫 엘리트에서도 전설이 일반만큼 자주 나왔고, 고르는 맛도 없었다.
 * 이제는 막에 맞춘 등급 가중치로 서로 다른 후보 셋을 뽑아 그중 하나를 고르게 한다.
 * 보스는 한 막 위의 가중치를 써서 좋은 것이 더 잘 나온다.
 */

/** 막별 등급 가중치. 5막부터(무한 포함)는 마지막 줄을 쓴다. */
export const TRINKET_RARITY_WEIGHTS: Record<Rarity, number>[] = [
  { COMMON: 50, RARE: 35, EPIC: 13, LEGENDARY: 2 },
  { COMMON: 38, RARE: 38, EPIC: 19, LEGENDARY: 5 },
  { COMMON: 26, RARE: 38, EPIC: 27, LEGENDARY: 9 },
  { COMMON: 16, RARE: 34, EPIC: 35, LEGENDARY: 15 },
  { COMMON: 10, RARE: 30, EPIC: 40, LEGENDARY: 20 },
];

/** 고를 후보 수 */
export const TRINKET_CHOICES = 3;

export const trinketRarityWeights = (act: number): Record<Rarity, number> =>
  TRINKET_RARITY_WEIGHTS[Math.max(1, Math.min(act, TRINKET_RARITY_WEIGHTS.length)) - 1];

/**
 * 아직 지니지 않은 장신구 중에서 서로 다른 후보를 뽑는다.
 * 등급마다 가중치를 그 등급의 개수로 나눠, 장신구가 많은 등급이 더 잘 나오지 않게 한다.
 */
export const rollTrinketChoices = (
  owned: string[],
  act: number,
  count = TRINKET_CHOICES,
  rand: () => number = Math.random,
): string[] => {
  const weights = trinketRarityWeights(act);
  const pool = TRINKETS.filter(t => !owned.includes(t.id));
  const perRarity: Partial<Record<Rarity, number>> = {};
  for (const t of pool) perRarity[t.rarity] = (perRarity[t.rarity] ?? 0) + 1;
  const weightOf = (r: Rarity) => weights[r] / (perRarity[r] ?? 1);

  const out: string[] = [];
  const rest = [...pool];
  while (out.length < count && rest.length > 0) {
    const total = rest.reduce((sum, t) => sum + weightOf(t.rarity), 0);
    let roll = rand() * total;
    let index = rest.length - 1;
    for (let i = 0; i < rest.length; i++) {
      roll -= weightOf(rest[i].rarity);
      if (roll < 0) { index = i; break; }
    }
    out.push(rest.splice(index, 1)[0].id);
  }
  return out;
};
