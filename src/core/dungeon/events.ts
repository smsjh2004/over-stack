import type { Language } from '../../types/game';
import { ACT_GOLD_MULT, ENDLESS_GOLD_STEP, endlessTier } from '../battle/encounters';

export type L = Record<Language, string>;

/**
 * 이벤트가 바꾸는 것들 (2026-09-27 확장).
 * 체력과 골드뿐 아니라 블록, 강화권, 장신구, 저주, 그리고 전투까지 다룬다.
 * 골드·체력·최대 체력은 1막 기준 값이고, 실제로는 막에 맞춰 키운다 (scaleEffect).
 */
export type EventEffect = {
  hp?: number;
  maxHp?: number;
  gold?: number;
  /** 무작위 블록을 이만큼 준다. 음수면 손에서 그만큼 빼앗는다. */
  blocks?: number;
  /** 무료 강화권 */
  tickets?: number;
  /** 아직 없는 장신구를 이만큼 준다 */
  trinkets?: number;
  /** 저주가 섞이는 전투 수 */
  curse?: number;
  /** 이벤트에서 적이 튀어나온다. 던전으로 돌아가는 대신 이 전투를 치른다. */
  fight?: 'NORMAL' | 'ELITE';
};

export type EventChoice = {
  label: L;
  /** 선택에 필요한 골드 (1막 기준. 막에 맞춰 키운다) */
  cost?: number;
  effect?: EventEffect;
  gamble?: { chance: number; win: EventEffect; lose: EventEffect; winText: L; loseText: L };
  /** 결과를 고르기 전에 보여주지 않는다. "무슨 일이 일어날지 모른다"고만 적는다. */
  veiled?: boolean;
};

export type EventIconId =
  | 'spring' | 'merchant' | 'altar' | 'tablet' | 'dojo'
  | 'gambler' | 'forge' | 'library' | 'grave' | 'mushroom'
  | 'mirror' | 'beggar' | 'cage' | 'statue' | 'well'
  | 'bones' | 'chest' | 'moth' | 'clock' | 'seed'
  | 'painter' | 'scale' | 'drunkard' | 'echo' | 'crow';

export type DungeonEvent = { id: string; icon: EventIconId; title: L; body: L; choices: EventChoice[] };

const pass: EventChoice = { label: { KR: '지나간다', EN: 'Walk away' } };

/**
 * 막에 따라 커지는 정도 (2026-10-22).
 *
 * 예전에는 이벤트 수치가 막과 상관없이 고정이었다. 3막만 가도 골드 수입이 두세 배라
 * "체력 -10, 골드 45" 같은 거래가 아무 의미가 없었다. 이제 골드는 전투 골드와 같은 비율로,
 * 체력은 막마다 25%씩, 최대 체력은 15%씩 키운다. 무한 막에서도 조금씩 더 커진다.
 */
export const eventScale = (act: number) => {
  const a = Math.max(1, Math.min(act, ACT_GOLD_MULT.length));
  const tier = endlessTier(act);
  return {
    gold: ACT_GOLD_MULT[a - 1] * (1 + ENDLESS_GOLD_STEP * tier),
    hp: 1 + 0.25 * (a - 1) + 0.1 * tier,
    maxHp: 1 + 0.15 * (a - 1) + 0.05 * tier,
  };
};

/** 골드는 5 단위로 맞춘다. 비용과 차감액이 같은 값으로 떨어지도록 부호를 떼고 반올림한다. */
const round5 = (n: number) => Math.sign(n) * Math.round(Math.abs(n) / 5) * 5;
const roundTo = (n: number) => Math.sign(n) * Math.round(Math.abs(n));

/** 1막 기준 효과를 그 막의 값으로 바꾼다 */
export const scaleEffect = (effect: EventEffect, act: number): EventEffect => {
  const s = eventScale(act);
  return {
    ...effect,
    gold: effect.gold ? round5(effect.gold * s.gold) : effect.gold,
    hp: effect.hp ? roundTo(effect.hp * s.hp) : effect.hp,
    maxHp: effect.maxHp ? roundTo(effect.maxHp * s.maxHp) : effect.maxHp,
  };
};

/** 그 막에서 선택지에 필요한 골드 */
export const scaledCost = (choice: EventChoice, act: number): number | undefined =>
  choice.cost === undefined ? undefined : round5(choice.cost * eventScale(act).gold);

/** 무엇이 얼마나 바뀌는지 한 조각씩 (2026-09-28) */
export type EffectPart = { text: L; good: boolean };

const part = (good: boolean, KR: string, EN: string): EffectPart => ({ good, text: { KR, EN } });

/** 부호를 붙인다 */
const sign = (n: number) => (n > 0 ? `+${n}` : `${n}`);

/**
 * 이벤트 효과를 사람이 읽는 조각들로 바꾼다.
 * 선택지를 고르기 전에 무엇을 얻고 무엇을 잃는지 그대로 보여주는 데 쓴다.
 */
export const describeEffect = (effect: EventEffect): EffectPart[] => {
  const rows: EffectPart[] = [];
  if (effect.fight) {
    rows.push(effect.fight === 'ELITE'
      ? part(false, '엘리트 전투', 'Elite fight')
      : part(false, '전투', 'A fight'));
  }
  if (effect.gold) rows.push(part(effect.gold > 0, `골드 ${sign(effect.gold)}`, `${sign(effect.gold)} gold`));
  if (effect.hp) rows.push(part(effect.hp > 0, `체력 ${sign(effect.hp)}`, `${sign(effect.hp)} HP`));
  if (effect.maxHp) rows.push(part(effect.maxHp > 0, `최대 체력 ${sign(effect.maxHp)}`, `${sign(effect.maxHp)} max HP`));
  if (effect.blocks) rows.push(part(effect.blocks > 0, `블록 ${sign(effect.blocks)}개`, `${sign(effect.blocks)} block(s)`));
  if (effect.tickets) rows.push(part(effect.tickets > 0, `무료 강화권 ${sign(effect.tickets)}장`, `${sign(effect.tickets)} ticket(s)`));
  if (effect.trinkets) rows.push(part(effect.trinkets > 0, `장신구 ${sign(effect.trinkets)}개`, `${sign(effect.trinkets)} trinket(s)`));
  if (effect.curse) rows.push(part(effect.curse < 0, `저주 전투 ${sign(effect.curse)}번`, `${sign(effect.curse)} cursed fight(s)`));
  return rows;
};

/** 아무 일도 일어나지 않는 결과 */
export const NOTHING: EffectPart = { text: { KR: '아무 일도 없다', EN: 'Nothing happens' }, good: true };

/** 결과를 숨긴 선택지에 대신 적는 말 */
export const UNKNOWN: EffectPart = { text: { KR: '무슨 일이 일어날지 모른다', EN: 'You cannot tell what will happen' }, good: false };

/**
 * 선택지 하나가 어떤 결과를 어느 확률로 주는지.
 * 확정이면 한 갈래, 도박이면 두 갈래를 돌려준다. 수치는 그 막의 값이다.
 */
export type Branch = { chance: number | null; parts: EffectPart[] };

export const outcomesOf = (choice: EventChoice, act = 1): Branch[] => {
  if (choice.gamble) {
    const { chance, win, lose } = choice.gamble;
    return [
      { chance, parts: describeEffect(scaleEffect(win, act)) },
      { chance: 1 - chance, parts: describeEffect(scaleEffect(lose, act)) },
    ];
  }
  if (choice.effect) return [{ chance: null, parts: describeEffect(scaleEffect(choice.effect, act)) }];
  return [];
};

/** 이벤트 하나를 짧게 적는 도우미 */
const ev = (
  id: string,
  icon: EventIconId,
  title: [string, string],
  body: [string, string],
  choices: EventChoice[],
): DungeonEvent => ({
  id,
  icon,
  title: { KR: title[0], EN: title[1] },
  body: { KR: body[0], EN: body[1] },
  choices: [...choices, pass],
});

/** 확실한 선택 하나 */
const sure = (KR: string, EN: string, effect: EventEffect, cost?: number): EventChoice =>
  ({ label: { KR, EN }, effect, cost });

/** 운에 맡기는 선택 하나 */
const bet = (
  KR: string, EN: string,
  chance: number,
  win: EventEffect, lose: EventEffect,
  winKR: string, winEN: string,
  loseKR: string, loseEN: string,
  cost?: number,
): EventChoice => ({
  label: { KR, EN },
  cost,
  gamble: {
    chance, win, lose,
    winText: { KR: winKR, EN: winEN },
    loseText: { KR: loseKR, EN: loseEN },
  },
});

/** 결과를 숨긴다. 고르기 전에는 무엇이 나올지 알 수 없다. */
const veil = (choice: EventChoice): EventChoice => ({ ...choice, veiled: true });

/**
 * 던전 이벤트 (2026-10-22 개편).
 *
 * 예전 이벤트는 너무 쉬웠다. 수치가 막과 상관없이 고정이었고, 강화권과 장신구가 싸게 나왔고,
 * 아무 대가 없이 얻는 선택지와 기대값이 이득인 도박이 많았다. 결과도 전부 미리 보였다.
 * 이번 개편에서 바꾼 것:
 * - 골드·체력·최대 체력은 1막 기준이고 막에 맞춰 커진다 (scaleEffect).
 * - 강화권과 장신구는 더 비싸게, 대가 없는 선택지는 없앴다. 도박의 기대값은 0이나 손해 쪽이다.
 * - 일부 선택은 결과를 숨긴다 (veil). 실패하면 적이 튀어나오는 선택도 있다 (fight).
 */
export const DUNGEON_EVENTS: DungeonEvent[] = [
  ev('spring', 'spring',
    ['수상한 샘', 'Strange Spring'],
    ['푸르스름한 물이 고요히 빛난다. 마셔도 괜찮을까?', 'Bluish water glows quietly. Is it safe to drink?'],
    [bet('마신다', 'Drink', 0.45, { hp: 20 }, { hp: -15 },
      '몸이 가벼워졌다', 'You feel refreshed',
      '속이 뒤집힌다', 'Your stomach churns')]),

  ev('merchant', 'merchant',
    ['떠돌이 상인', 'Wandering Merchant'],
    ['"먼 길 가는데 약 하나 챙겨 가시지?"', '"Long road ahead. Care for a potion?"'],
    [
      sure('회복약을 산다', 'Buy a potion', { gold: -25, hp: 20 }, 25),
      sure('블록 꾸러미를 산다', 'Buy a bundle of blocks', { gold: -60, blocks: 2 }, 60),
    ]),

  ev('altar', 'altar',
    ['무너진 제단', 'Ruined Altar'],
    ['제단 위에 금화가 흩어져 있다. 대가가 필요해 보인다.', 'Coins lie scattered on the altar. It demands a price.'],
    [sure('피를 바친다', 'Offer blood', { hp: -15, gold: 40 })]),

  ev('tablet', 'tablet',
    ['퍼즐 석판', 'Puzzle Tablet'],
    ['테트로미노 모양 홈이 새겨진 석판. 맞추면 무언가 열릴 것 같다.', 'A tablet carved with tetromino slots. Something might open.'],
    [bet('해독한다', 'Solve it', 0.45, { gold: 40 }, { hp: -12 },
      '딸깍! 숨겨진 금고가 열렸다', 'Click! A hidden vault opens',
      '함정이 발동했다', 'A trap springs')]),

  ev('dojo', 'dojo',
    ['버려진 수련장', 'Abandoned Dojo'],
    ['낡은 목인형이 서 있다. 무언가가 그 안에서 기다린다.', 'An old training dummy stands here. Something waits inside it.'],
    [
      sure('단련한다', 'Train', { hp: -10, maxHp: 5 }),
      sure('목인형에 깃든 것과 겨룬다', 'Challenge what dwells in the dummy', { fight: 'ELITE' }),
    ]),

  ev('gambler', 'gambler',
    ['뼈 주사위 노름꾼', 'Bone Dicer'],
    ['"한 판 어때. 내기는 금화다."', '"One roll. Gold on the table."'],
    [
      bet('조금 건다', 'Bet a little', 0.45, { gold: 30 }, { gold: -30 },
        '이겼다!', 'You win!',
        '졌다.', 'You lose.', 30),
      bet('크게 건다', 'Bet big', 0.3, { gold: 160 }, { gold: -80 },
        '대박!', 'Jackpot!',
        '뼈아프다.', 'That stings.', 80),
    ]),

  ev('forge', 'forge',
    ['식지 않은 화덕', 'Ember Forge'],
    ['불씨가 아직 살아 있다. 무언가 벼려낼 수 있겠다.', 'Coals still glow. Something could be forged here.'],
    [
      sure('블록을 벼린다', 'Forge blocks', { gold: -50, blocks: 2 }, 50),
      sure('불에 손을 넣는다', 'Reach into the fire', { hp: -18, tickets: 1 }),
    ]),

  ev('library', 'library',
    ['잊힌 서고', 'Forgotten Library'],
    ['곰팡이 냄새가 나는 책이 무너져 쌓여 있다.', 'Mouldy books lie in toppled stacks.'],
    [
      sure('밤새 읽는다', 'Read through the night', { hp: -12, tickets: 1 }),
      bet('가장 두꺼운 책을 편다', 'Open the thickest tome', 0.45, { tickets: 2 }, { curse: 2, hp: -8 },
        '오래된 기법을 익혔다', 'You learn an old technique',
        '책장이 저주를 뱉었다', 'The page spits a curse'),
    ]),

  ev('grave', 'grave',
    ['얕은 무덤', 'Shallow Grave'],
    ['흙이 성기게 덮여 있다. 파면 무언가 나올 것 같다.', 'The soil is loose. Something lies beneath.'],
    [veil(bet('파헤친다', 'Dig it up', 0.4, { trinkets: 1 }, { fight: 'NORMAL', curse: 1 },
      '부장품을 찾았다', 'You find a grave good',
      '무덤 주인이 일어났다!', 'The dead rise!'))]),

  ev('mushroom', 'mushroom',
    ['빛나는 버섯밭', 'Glowing Mushrooms'],
    ['갓이 은은하게 빛난다. 먹을 수 있어 보이기는 한다.', 'The caps glow faintly. They look edible. Probably.'],
    [
      veil(bet('한 줌 먹는다', 'Eat a handful', 0.5, { maxHp: 8, hp: 8 }, { hp: -15 },
        '몸이 단단해졌다', 'You feel hardier',
        '환각이 몰려온다', 'Hallucinations hit')),
      sure('포자를 뒤집어쓰며 딴다', 'Pick them, spores and all', { gold: 25, hp: -6 }),
    ]),

  ev('mirror', 'mirror',
    ['검은 거울', 'Black Mirror'],
    ['거울 속의 내가 조금 늦게 움직인다.', 'Your reflection moves a moment late.'],
    [
      sure('손을 맞댄다', 'Press your palm to it', { maxHp: -18, trinkets: 1 }),
      bet('거울을 깬다', 'Break it', 0.4, { gold: 80 }, { hp: -20 },
        '유리 뒤에 금화가 쌓여 있었다', 'Coins were stacked behind the glass',
        '파편이 튀었다', 'Shards fly'),
    ]),

  ev('beggar', 'beggar',
    ['눈먼 걸인', 'Blind Beggar'],
    ['"한 푼만. 손해 보게 하지는 않아."', '"A coin. You will not regret it."'],
    [
      sure('조금 준다', 'Give a little', { gold: -30, blocks: 1 }, 30),
      bet('두둑이 준다', 'Give generously', 0.5, { gold: -80, trinkets: 1 }, { gold: -80 },
        '걸인이 품에서 무언가를 꺼냈다', 'The beggar pulls something from their rags',
        '걸인은 고맙다는 말만 남기고 사라졌다', 'The beggar thanks you and is gone', 80),
    ]),

  ev('cage', 'cage',
    ['갇힌 것', 'The Caged Thing'],
    ['쇠창살 안에서 무언가 숨을 쉰다. 형체는 보이지 않는다.', 'Something breathes behind the bars. You cannot see it.'],
    [
      veil(sure('풀어 준다', 'Set it free', { fight: 'ELITE' })),
      sure('창살을 더 조인다', 'Tighten the bars', { gold: 40, hp: -8 }),
    ]),

  ev('statue', 'statue',
    ['금이 간 석상', 'Cracked Statue'],
    ['석상은 손바닥을 위로 펴고 있다. 무언가를 기다린다.', 'The statue holds an open palm. It waits.'],
    [
      sure('골드를 올린다', 'Place gold', { gold: -90, maxHp: 15, hp: 15 }, 90),
      sure('블록 두 개를 올린다', 'Place two blocks', { blocks: -2, tickets: 1 }),
    ]),

  ev('well', 'well',
    ['마른 우물', 'Dry Well'],
    ['바닥이 보이지 않는다. 밧줄이 아직 걸려 있다.', 'You cannot see the bottom. A rope still hangs.'],
    [veil(bet('내려간다', 'Climb down', 0.45, { gold: 55, blocks: 1 }, { hp: -20 },
      '바닥에 옛 짐이 남아 있었다', 'Someone left their pack down there',
      '밧줄이 끊어졌다', 'The rope snaps'))]),

  ev('bones', 'bones',
    ['뼈 무더기', 'Pile of Bones'],
    ['사람 것만 있는 것은 아니다.', 'Not all of them are human.'],
    [
      sure('뒤진다', 'Search it', { gold: 25, hp: -6 }),
      bet('불을 지른다', 'Burn it', 0.4, { tickets: 1, curse: -1 }, { fight: 'NORMAL' },
        '연기 속에서 무언가 풀려났다', 'Something is released in the smoke',
        '불길 속에서 무언가 일어섰다!', 'Something rises from the flames!'),
    ]),

  ev('chest', 'chest',
    ['자물쇠 없는 상자', 'Lockless Chest'],
    ['잠겨 있지 않다. 그래서 더 수상하다.', 'It is not locked. That is the suspicious part.'],
    [veil(bet('연다', 'Open it', 0.5, { gold: 50, blocks: 1 }, { fight: 'NORMAL' },
      '안에 짐이 가득하다', 'It is packed full',
      '상자가 이빨을 드러냈다!', 'The chest bares its teeth!'))]),

  ev('moth', 'moth',
    ['등불 나방', 'Lamp Moth'],
    ['주먹만 한 나방이 손등에 앉았다. 날개가 따뜻하다.', 'A fist-sized moth lands on your hand. Its wings are warm.'],
    [
      sure('데리고 간다', 'Take it with you', { maxHp: -10, tickets: 1 }),
      bet('쫓아낸다', 'Shoo it away', 0.5, { hp: 15 }, { fight: 'NORMAL' },
        '나방이 남긴 온기가 몸에 스몄다', 'The warmth it left soaks into you',
        '나방 떼가 몰려왔다!', 'A swarm comes for you!'),
    ]),

  ev('clock', 'clock',
    ['멈춘 시계탑', 'Stopped Clock'],
    ['바늘이 같은 자리에서 떨고 있다.', 'The hands tremble in place.'],
    [
      sure('태엽을 감는다', 'Wind it', { hp: -12, blocks: 2 }),
      veil(bet('바늘을 돌린다', 'Turn the hands', 0.4, { blocks: 3 }, { blocks: -2 },
        '지나간 길이 되감겼다', 'The path rewinds',
        '손에 든 것이 먼지가 되었다', 'What you carried turns to dust')),
    ]),

  ev('seed', 'seed',
    ['돌에 박힌 씨앗', 'Seed in Stone'],
    ['돌 틈에서 싹이 하나 올라와 있다. 뿌리가 깊다.', 'A sprout pushes through the rock. The roots run deep.'],
    [
      sure('피를 준다', 'Feed it blood', { hp: -20, maxHp: 12 }),
      sure('물을 준다', 'Water it', { gold: -40, blocks: 1, hp: 10 }, 40),
    ]),

  ev('painter', 'painter',
    ['벽화 그리는 자', 'The Wall Painter'],
    ['벽에 지도를 그리고 있다. 아직 마르지 않았다.', 'They are painting a map on the wall. It is still wet.'],
    [
      sure('지도를 산다', 'Buy the map', { gold: -120, trinkets: 1 }, 120),
      bet('훔쳐본다', 'Peek at it', 0.45, { gold: 30 }, { hp: -12 },
        '앞길이 보였다. 지름길로 금화를 주웠다', 'You spot a shortcut and some coins',
        '붓대가 날아왔다', 'A brush handle hits you'),
    ]),

  ev('scale', 'scale',
    ['저울을 든 자', 'The One With Scales'],
    ['"한쪽에 네가 가진 것을, 다른 쪽에 네가 원하는 것을."', '"Yours on one side. What you want on the other."'],
    [
      sure('골드를 올린다', 'Weigh gold', { gold: -150, trinkets: 1 }, 150),
      sure('피를 올린다', 'Weigh blood', { maxHp: -20, tickets: 2 }),
    ]),

  ev('drunkard', 'drunkard',
    ['취한 개척자', 'Drunken Delver'],
    ['"이 아래는… 아무것도 없어. 내가 봤다니까."', '"Down there? Nothing. I looked."'],
    [
      sure('술을 사 준다', 'Buy a round', { gold: -35, blocks: 1, hp: 10 }, 35),
      bet('가방을 뒤진다', 'Search their pack', 0.45, { blocks: 2, gold: 20 }, { fight: 'NORMAL' },
        '쓸 만한 것이 남아 있었다', 'There was something worth taking',
        '개척자가 눈을 뜨고 칼을 뽑았다!', 'They wake and draw a blade!'),
    ]),

  ev('echo', 'echo',
    ['되돌아오는 목소리', 'The Returning Voice'],
    ['내 목소리가 조금 다르게 돌아온다.', 'Your own voice comes back a little wrong.'],
    [
      sure('이름을 부른다', 'Call your name', { maxHp: -12, tickets: 1 }),
      sure('목소리에 귀를 내준다', 'Let the voice in', { maxHp: -3, hp: 15 }),
    ]),

  ev('crow', 'crow',
    ['눈 없는 까마귀', 'Eyeless Crow'],
    ['까마귀가 반짝이는 것을 물고 있다. 바꾸자는 뜻 같다.', 'The crow holds something shiny. It wants a trade.'],
    [
      sure('블록을 내민다', 'Offer a block', { blocks: -1, gold: 50 }),
      veil(bet('손을 뻗는다', 'Reach for it', 0.4, { trinkets: 1 }, { hp: -15 },
        '까마귀가 놓아 주었다', 'The crow lets go',
        '부리에 찍혔다', 'The beak finds your hand')),
    ]),
];

export const findEvent = (id: string) => DUNGEON_EVENTS.find(e => e.id === id) ?? DUNGEON_EVENTS[0];
