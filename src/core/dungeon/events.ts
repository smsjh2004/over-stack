import type { Language } from '../../types/game';

export type L = Record<Language, string>;

export type EventEffect = {
  hp?: number;
  maxHp?: number;
  gold?: number;
};

export type EventChoice = {
  label: L;
  /** 선택에 필요한 골드 */
  cost?: number;
  effect?: EventEffect;
  gamble?: { chance: number; win: EventEffect; lose: EventEffect; winText: L; loseText: L };
};

export type EventIconId = 'spring' | 'merchant' | 'altar' | 'tablet' | 'dojo';

export type DungeonEvent = { id: string; icon: EventIconId; title: L; body: L; choices: EventChoice[] };

const pass: EventChoice = { label: { KR: '지나간다', EN: 'Walk away' } };

export const DUNGEON_EVENTS: DungeonEvent[] = [
  {
    id: 'spring',
    icon: 'spring',
    title: { KR: '수상한 샘', EN: 'Strange Spring' },
    body: { KR: '푸르스름한 물이 고요히 빛난다. 마셔도 괜찮을까?', EN: 'Bluish water glows quietly. Is it safe to drink?' },
    choices: [
      {
        label: { KR: '마신다 (60%: 체력 +20 / 40%: 체력 -10)', EN: 'Drink (60%: +20 HP / 40%: -10 HP)' },
        gamble: {
          chance: 0.6,
          win: { hp: 20 },
          lose: { hp: -10 },
          winText: { KR: '몸이 가벼워졌다! 체력 +20', EN: 'You feel refreshed! +20 HP' },
          loseText: { KR: '속이 뒤집힌다… 체력 -10', EN: 'Your stomach churns… -10 HP' },
        },
      },
      pass,
    ],
  },
  {
    id: 'merchant',
    icon: 'merchant',
    title: { KR: '떠돌이 상인', EN: 'Wandering Merchant' },
    body: { KR: '"먼 길 가는데 약 하나 챙겨 가시지?"', EN: '"Long road ahead. Care for a potion?"' },
    choices: [
      { label: { KR: '회복약 구매 (15G, 체력 +20)', EN: 'Buy a potion (15G, +20 HP)' }, cost: 15, effect: { gold: -15, hp: 20 } },
      pass,
    ],
  },
  {
    id: 'altar',
    icon: 'altar',
    title: { KR: '무너진 제단', EN: 'Ruined Altar' },
    body: { KR: '제단 위에 금화가 흩어져 있다. 대가가 필요해 보인다.', EN: 'Coins lie scattered on the altar. It demands a price.' },
    choices: [
      { label: { KR: '피를 바친다 (체력 -12, 골드 +45)', EN: 'Offer blood (-12 HP, +45G)' }, effect: { hp: -12, gold: 45 } },
      pass,
    ],
  },
  {
    id: 'tablet',
    icon: 'tablet',
    title: { KR: '퍼즐 석판', EN: 'Puzzle Tablet' },
    body: { KR: '테트로미노 모양 홈이 새겨진 석판. 맞추면 무언가 열릴 것 같다.', EN: 'A tablet carved with tetromino slots. Something might open.' },
    choices: [
      {
        label: { KR: '해독한다 (50%: 골드 +35 / 50%: 체력 -6)', EN: 'Solve it (50%: +35G / 50%: -6 HP)' },
        gamble: {
          chance: 0.5,
          win: { gold: 35 },
          lose: { hp: -6 },
          winText: { KR: '딸깍! 숨겨진 금고가 열렸다. 골드 +35', EN: 'Click! A hidden vault opens. +35G' },
          loseText: { KR: '함정이 발동했다. 체력 -6', EN: 'A trap springs. -6 HP' },
        },
      },
      pass,
    ],
  },
  {
    id: 'dojo',
    icon: 'dojo',
    title: { KR: '버려진 수련장', EN: 'Abandoned Dojo' },
    body: { KR: '낡은 목인형이 서 있다. 단련하면 더 단단해질 것이다.', EN: 'An old training dummy stands here.' },
    choices: [
      { label: { KR: '단련한다 (체력 -8, 최대 체력 +6)', EN: 'Train (-8 HP, +6 Max HP)' }, effect: { hp: -8, maxHp: 6 } },
      pass,
    ],
  },
];

export const findEvent = (id: string) => DUNGEON_EVENTS.find(e => e.id === id) ?? DUNGEON_EVENTS[0];
