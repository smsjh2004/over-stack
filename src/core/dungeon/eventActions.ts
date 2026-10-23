import type { L } from './events';

/**
 * 이벤트 선택지의 몸짓 (2026-10-12).
 *
 * 선택지를 누르면 결과 글만 떴다. 무엇을 했는지는 글을 읽어야 알 수 있었다.
 * 이제 고른 행동을 짧은 그림으로 먼저 보여준다. 우물이면 사다리를 내리고,
 * 제단이면 피가 떨어지고, 상자면 뚜껑이 열린다.
 *
 * 몸짓은 선택지마다 새로 그리지 않고 스물세 가지를 돌려 쓴다. 같은 몸짓이면 같은 그림이다.
 */

export type EventActionId =
  | 'LEAVE' | 'TASTE' | 'COIN' | 'BLOCK' | 'BLOOD'
  | 'PUZZLE' | 'TRAIN' | 'DICE' | 'HAMMER' | 'FIRE'
  | 'BOOK' | 'DIG' | 'HAND' | 'BREAK' | 'CAGE'
  | 'LOCK' | 'LADDER' | 'SEARCH' | 'CHEST' | 'GEAR'
  | 'WATER' | 'EYE' | 'VOICE';

export const EVENT_ACTIONS: EventActionId[] = [
  'LEAVE', 'TASTE', 'COIN', 'BLOCK', 'BLOOD',
  'PUZZLE', 'TRAIN', 'DICE', 'HAMMER', 'FIRE',
  'BOOK', 'DIG', 'HAND', 'BREAK', 'CAGE',
  'LOCK', 'LADDER', 'SEARCH', 'CHEST', 'GEAR',
  'WATER', 'EYE', 'VOICE',
];

/** 몸짓 하나를 한 줄로 설명한다 (도감용) */
export const ACTION_META: Record<EventActionId, { name: L; desc: L }> = {
  LEAVE: {
    name: { KR: '돌아선다', EN: 'Walk away' },
    desc: { KR: '아무것도 건드리지 않고 지나간다.', EN: 'You leave it untouched.' },
  },
  TASTE: {
    name: { KR: '마시거나 먹는다', EN: 'Taste it' },
    desc: { KR: '정체 모를 것을 입에 넣는다. 몸이 먼저 안다.', EN: 'Something unknown goes down. Your body finds out first.' },
  },
  COIN: {
    name: { KR: '금화를 건넨다', EN: 'Hand over gold' },
    desc: { KR: '값을 치르거나, 값이 될 만한 것을 올린다.', EN: 'You pay, or you offer what counts as payment.' },
  },
  BLOCK: {
    name: { KR: '블록을 내민다', EN: 'Offer a block' },
    desc: { KR: '손에 든 개척 블록 하나를 내어 준다.', EN: 'You give up one of your dungeon blocks.' },
  },
  BLOOD: {
    name: { KR: '피를 바친다', EN: 'Offer blood' },
    desc: { KR: '체력을 대가로 내놓는다.', EN: 'You pay with your own health.' },
  },
  PUZZLE: {
    name: { KR: '홈을 맞춘다', EN: 'Fit the slot' },
    desc: { KR: '테트로미노 모양 홈에 조각을 끼워 넣는다.', EN: 'You slide a piece into a tetromino slot.' },
  },
  TRAIN: {
    name: { KR: '목인형을 친다', EN: 'Strike the dummy' },
    desc: { KR: '몸을 혹사해서 더 단단해진다.', EN: 'You wear yourself down to grow sturdier.' },
  },
  DICE: {
    name: { KR: '주사위를 굴린다', EN: 'Roll the dice' },
    desc: { KR: '운에 맡긴다. 반반이거나, 그보다 나쁘다.', EN: 'You trust luck. Even odds, or worse.' },
  },
  HAMMER: {
    name: { KR: '망치로 벼린다', EN: 'Forge it' },
    desc: { KR: '달군 쇠를 두드려 쓸 것을 만든다.', EN: 'You beat hot metal into something usable.' },
  },
  FIRE: {
    name: { KR: '불에 넣는다', EN: 'Put it to the fire' },
    desc: { KR: '태우거나, 불 속으로 손을 뻗는다.', EN: 'You burn it, or reach into the flame.' },
  },
  BOOK: {
    name: { KR: '책을 편다', EN: 'Open the book' },
    desc: { KR: '오래된 글을 읽는다. 지식에는 값이 붙는다.', EN: 'You read old writing. Knowledge charges a fee.' },
  },
  DIG: {
    name: { KR: '땅을 판다', EN: 'Dig' },
    desc: { KR: '묻힌 것을 파헤친다. 주인이 있을 수도 있다.', EN: 'You unearth what was buried. It may have an owner.' },
  },
  HAND: {
    name: { KR: '손을 뻗는다', EN: 'Reach out' },
    desc: { KR: '만지거나 집는다. 물릴 수도 있다.', EN: 'You touch or take. It might bite.' },
  },
  BREAK: {
    name: { KR: '깨뜨린다', EN: 'Break it' },
    desc: { KR: '부수고 그 안을 본다.', EN: 'You smash it open and look inside.' },
  },
  CAGE: {
    name: { KR: '창살을 연다', EN: 'Open the bars' },
    desc: { KR: '갇힌 것을 풀어 준다.', EN: 'You set the caged thing free.' },
  },
  LOCK: {
    name: { KR: '창살을 조인다', EN: 'Tighten the bars' },
    desc: { KR: '열지 않고 더 단단히 가둔다.', EN: 'You shut it tighter instead of opening it.' },
  },
  LADDER: {
    name: { KR: '사다리를 내린다', EN: 'Lower the ladder' },
    desc: { KR: '바닥이 보이지 않는 곳으로 내려간다.', EN: 'You climb down where the bottom is not visible.' },
  },
  SEARCH: {
    name: { KR: '더미를 뒤진다', EN: 'Rummage' },
    desc: { KR: '쌓인 것 사이로 손을 넣어 뒤진다.', EN: 'You dig your hands into the pile.' },
  },
  CHEST: {
    name: { KR: '상자를 연다', EN: 'Open the chest' },
    desc: { KR: '뚜껑을 들어 올린다. 안이 빛나거나, 침이 튄다.', EN: 'You lift the lid. Light, or a needle.' },
  },
  GEAR: {
    name: { KR: '태엽을 감는다', EN: 'Wind it' },
    desc: { KR: '멈춘 장치를 다시 돌린다.', EN: 'You set a stopped mechanism turning.' },
  },
  WATER: {
    name: { KR: '물을 준다', EN: 'Water it' },
    desc: { KR: '자라게 한다. 시간이 걸리는 쪽을 고른다.', EN: 'You make it grow. The slow choice.' },
  },
  EYE: {
    name: { KR: '훔쳐본다', EN: 'Peek' },
    desc: { KR: '허락 없이 들여다본다.', EN: 'You look without asking.' },
  },
  VOICE: {
    name: { KR: '소리를 낸다', EN: 'Call out' },
    desc: { KR: '어둠을 향해 목소리를 던진다.', EN: 'You throw your voice into the dark.' },
  },
};

/**
 * 이벤트마다 선택지 순서대로 붙는 몸짓.
 * 목록에 없는 자리(마지막 "지나간다")는 LEAVE다.
 */
const BY_EVENT: Record<string, EventActionId[]> = {
  spring: ['TASTE'],
  merchant: ['COIN', 'COIN'],
  altar: ['BLOOD'],
  tablet: ['PUZZLE'],
  dojo: ['TRAIN', 'TRAIN'],
  gambler: ['DICE', 'DICE'],
  forge: ['HAMMER', 'FIRE'],
  library: ['BOOK', 'BOOK'],
  grave: ['DIG'],
  mushroom: ['TASTE', 'HAND'],
  mirror: ['HAND', 'BREAK'],
  beggar: ['COIN', 'COIN'],
  cage: ['CAGE', 'LOCK'],
  statue: ['COIN', 'BLOCK'],
  well: ['LADDER'],
  bones: ['SEARCH', 'FIRE'],
  chest: ['CHEST'],
  moth: ['HAND', 'LEAVE'],
  clock: ['GEAR', 'GEAR'],
  seed: ['BLOOD', 'WATER'],
  painter: ['COIN', 'EYE'],
  scale: ['COIN', 'BLOOD'],
  drunkard: ['COIN', 'SEARCH'],
  echo: ['VOICE', 'LEAVE'],
  crow: ['BLOCK', 'HAND'],
};

export const actionFor = (eventId: string, choiceIndex: number): EventActionId =>
  BY_EVENT[eventId]?.[choiceIndex] ?? 'LEAVE';

/** 이 몸짓이 나오는 이벤트 id들 (도감용) */
export const eventsUsing = (action: EventActionId): string[] =>
  Object.entries(BY_EVENT)
    .filter(([, list]) => list.includes(action))
    .map(([id]) => id);
