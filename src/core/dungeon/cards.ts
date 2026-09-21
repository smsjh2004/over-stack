import type { Rarity, RewardOption, TileCard } from '../../types/dungeon';
import { pick, randInt, shuffle, uid } from '../random';
import { FILLER_SHAPES, PENTA_SHAPES, TETROMINO_SHAPES } from './shapes';
import type { ShapeId } from './shapes';

export const makeCard = (shape: ShapeId, rarity: Rarity = 'COMMON'): TileCard => ({ id: uid('card'), shape, rarity });

/** 새 막에 들어갈 때 받는 보급 블록 수 */
export const START_BLOCKS = 3;

/** 런을 시작할 때 손에 드는 블록 수 */
export const STARTER_HAND = 4;

/** 시작 블록 4개: 서로 다른 테트로미노. 나머지는 전투와 열 클리어로 모은다. */
export const createStarterDeck = (): TileCard[] =>
  shuffle(TETROMINO_SHAPES).slice(0, STARTER_HAND).map(shape => makeCard(shape));

const RARITY_POOL: Record<Rarity, ShapeId[]> = {
  COMMON: TETROMINO_SHAPES,
  RARE: FILLER_SHAPES,
  EPIC: PENTA_SHAPES,
  LEGENDARY: PENTA_SHAPES,
};

/**
 * 보상 블록
 * - 일반: 테트로미노
 * - 희귀: 1~3칸 메우기 조각 (빈틈과 열 채우기용)
 * - 에픽 이상: 5칸 펜토미노 (한 번에 넓게 개척)
 */
export const createRewardCard = (rarity: Rarity): TileCard => makeCard(pick(RARITY_POOL[rarity]), rarity);

/** 전투 승리·열 클리어로 바로 얻는 블록: 무작위 테트로미노 */
export const rollGainCard = (): TileCard => createRewardCard('COMMON');

/** 보상 3택. 서로 다른 종류가 섞이도록 구성한다. */
export const createRewardOptions = (rarity: Rarity): RewardOption[] => {
  const gold = { COMMON: 25, RARE: 40, EPIC: 70, LEGENDARY: 120 }[rarity];
  // 회복은 캠프파이어에서만 받는다. 보상에는 넣지 않는다.
  const rest: RewardOption[] = [
    { kind: 'GOLD', amount: gold + randInt(0, 10) },
    { kind: 'TICKET', count: rarity === 'COMMON' ? 1 : 2 },
  ];
  if (rarity !== 'COMMON') {
    rest.push({ kind: 'MAX_HP', amount: rarity === 'RARE' ? 5 : rarity === 'LEGENDARY' ? 20 : 10 });
    // 두 번째 블록 선택지는 첫 번째와 다른 종류로
    rest.push({ kind: 'CARD', card: createRewardCard(rarity === 'RARE' ? 'COMMON' : 'RARE') });
  }
  // 블록 선택지를 맨 앞에 둔다
  return [{ kind: 'CARD', card: createRewardCard(rarity === 'COMMON' ? 'RARE' : rarity) }, ...shuffle(rest).slice(0, 2)];
};
