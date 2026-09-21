import { pick } from '../random';

export type BoonId = 'GOLD' | 'BLOCKS' | 'TICKET' | 'RISK';

type L = { KR: string; EN: string };

/** 런을 시작할 때 고르는 특전. 위험 특전은 좋은 효과와 나쁜 효과가 같이 붙는다. */
export type Boon = {
  id: BoonId;
  name: L;
  desc: L;
  gold?: number;
  blocks?: number;
  tickets?: number;
  /** 최대 체력 변화 (위험 특전) */
  maxHp?: number;
};

export const START_BOONS: Boon[] = [
  {
    id: 'GOLD',
    name: { KR: '여비 주머니', EN: 'Travel Purse' },
    desc: { KR: '골드 70으로 시작한다', EN: 'Start with 70 gold' },
    gold: 70,
  },
  {
    id: 'BLOCKS',
    name: { KR: '예비 블록', EN: 'Spare Blocks' },
    desc: { KR: '블록 2개를 더 가지고 시작한다', EN: 'Start with 2 extra blocks' },
    blocks: 2,
  },
  {
    id: 'TICKET',
    name: { KR: '대장장이의 약속', EN: "Smith's Promise" },
    desc: { KR: '무료 강화권 1장으로 시작한다', EN: 'Start with 1 free upgrade ticket' },
    tickets: 1,
  },
];

/** 위험 특전 후보. 런마다 하나가 무작위로 나온다. */
export const RISK_BOONS: Boon[] = [
  {
    id: 'RISK',
    name: { KR: '도박꾼의 계약', EN: "Gambler's Pact" },
    desc: { KR: '골드 160, 대신 최대 체력 -20', EN: '160 gold, but -20 max HP' },
    gold: 160,
    maxHp: -20,
  },
  {
    id: 'RISK',
    name: { KR: '광신도의 맹세', EN: "Zealot's Oath" },
    desc: { KR: '무료 강화권 3장, 대신 최대 체력 -25', EN: '3 free upgrade tickets, but -25 max HP' },
    tickets: 3,
    maxHp: -25,
  },
  {
    id: 'RISK',
    name: { KR: '약탈자의 짐', EN: "Raider's Load" },
    desc: { KR: '블록 6개와 골드 40, 대신 최대 체력 -15', EN: '6 blocks and 40 gold, but -15 max HP' },
    blocks: 6,
    gold: 40,
    maxHp: -15,
  },
];

/** 이번 런에 보여줄 특전 4개 (위험 특전은 무작위로 하나) */
export const rollBoons = (): Boon[] => [...START_BOONS, pick(RISK_BOONS)];
