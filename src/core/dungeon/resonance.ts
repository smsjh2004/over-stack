/**
 * 열 공명 보상 (2026-09-19 개편).
 * 선택 보상 없이, 채운 열 수에 따라 정해진 묶음을 바로 준다.
 */
export type ResonanceSpec = {
  /** 골드 범위 (최소, 최대) */
  gold: [number, number];
  /** 블록 기본 개수 */
  blocks: number;
  /** 블록을 1개 더 줄 확률 */
  blockBonusChance: number;
  /** 무료 강화권 확률 표. 위에서부터 걸리는 것을 준다. */
  tickets: { count: number; chance: number }[];
};

/** 인덱스는 한 번에 채운 열 수 (1~4) */
export const RESONANCE: Record<number, ResonanceSpec> = {
  1: { gold: [30, 50], blocks: 1, blockBonusChance: 0, tickets: [] },
  2: { gold: [55, 70], blocks: 1, blockBonusChance: 0.35, tickets: [] },
  3: {
    gold: [100, 120], blocks: 2, blockBonusChance: 0.25,
    tickets: [{ count: 3, chance: 0.01 }, { count: 1, chance: 0.5 }],
  },
  4: {
    gold: [200, 260], blocks: 3, blockBonusChance: 0.2,
    tickets: [{ count: 5, chance: 0.001 }, { count: 3, chance: 0.1 }, { count: 1, chance: 1 }],
  },
};

export const resonanceSpec = (cols: number): ResonanceSpec => RESONANCE[Math.max(1, Math.min(cols, 4))];

/** 이번 공명으로 줄 강화권 수 */
export const rollTickets = (spec: ResonanceSpec): number => {
  for (const row of spec.tickets) {
    if (Math.random() < row.chance) return row.count;
  }
  return 0;
};

/** 이번 공명으로 줄 블록 수 */
export const rollBlocks = (spec: ResonanceSpec): number =>
  spec.blocks + (Math.random() < spec.blockBonusChance ? 1 : 0);

/** 이번 공명으로 줄 골드 */
export const rollGold = (spec: ResonanceSpec): number =>
  spec.gold[0] + Math.floor(Math.random() * (spec.gold[1] - spec.gold[0] + 1));
