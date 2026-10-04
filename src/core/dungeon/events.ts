import type { Language } from '../../types/game';

export type L = Record<Language, string>;

/**
 * 이벤트가 바꾸는 것들 (2026-09-27 확장).
 * 체력과 골드뿐 아니라 블록, 강화권, 장신구, 저주까지 다룬다.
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
};

export type EventChoice = {
  label: L;
  /** 선택에 필요한 골드 */
  cost?: number;
  effect?: EventEffect;
  gamble?: { chance: number; win: EventEffect; lose: EventEffect; winText: L; loseText: L };
};

export type EventIconId =
  | 'spring' | 'merchant' | 'altar' | 'tablet' | 'dojo'
  | 'gambler' | 'forge' | 'library' | 'grave' | 'mushroom'
  | 'mirror' | 'beggar' | 'cage' | 'statue' | 'well'
  | 'bones' | 'chest' | 'moth' | 'clock' | 'seed'
  | 'painter' | 'scale' | 'drunkard' | 'echo' | 'crow';

export type DungeonEvent = { id: string; icon: EventIconId; title: L; body: L; choices: EventChoice[] };

const pass: EventChoice = { label: { KR: '지나간다', EN: 'Walk away' } };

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

/**
 * 선택지 하나가 어떤 결과를 어느 확률로 주는지.
 * 확정이면 한 갈래, 도박이면 두 갈래를 돌려준다.
 */
export type Branch = { chance: number | null; parts: EffectPart[] };

export const outcomesOf = (choice: EventChoice): Branch[] => {
  if (choice.gamble) {
    const { chance, win, lose } = choice.gamble;
    return [
      { chance, parts: describeEffect(win) },
      { chance: 1 - chance, parts: describeEffect(lose) },
    ];
  }
  if (choice.effect) return [{ chance: null, parts: describeEffect(choice.effect) }];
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

/**
 * 던전 이벤트 (2026-09-27 대폭 확장).
 * 어둠 속에서 마주치는 존재들이다. 고르면 무슨 일이 일어났는지 보여준 뒤 던전으로 돌아간다.
 */
export const DUNGEON_EVENTS: DungeonEvent[] = [
  ev('spring', 'spring',
    ['수상한 샘', 'Strange Spring'],
    ['푸르스름한 물이 고요히 빛난다. 마셔도 괜찮을까?', 'Bluish water glows quietly. Is it safe to drink?'],
    [bet('마신다', 'Drink', 0.6, { hp: 20 }, { hp: -10 },
      '몸이 가벼워졌다! 체력 +20', 'You feel refreshed! +20 HP',
      '속이 뒤집힌다… 체력 -10', 'Your stomach churns… -10 HP')]),

  ev('merchant', 'merchant',
    ['떠돌이 상인', 'Wandering Merchant'],
    ['"먼 길 가는데 약 하나 챙겨 가시지?"', '"Long road ahead. Care for a potion?"'],
    [
      sure('회복약을 산다', 'Buy a potion', { gold: -15, hp: 20 }, 15),
      sure('블록 꾸러미를 산다', 'Buy a bundle of blocks', { gold: -40, blocks: 3 }, 40),
    ]),

  ev('altar', 'altar',
    ['무너진 제단', 'Ruined Altar'],
    ['제단 위에 금화가 흩어져 있다. 대가가 필요해 보인다.', 'Coins lie scattered on the altar. It demands a price.'],
    [sure('피를 바친다', 'Offer blood', { hp: -12, gold: 45 })]),

  ev('tablet', 'tablet',
    ['퍼즐 석판', 'Puzzle Tablet'],
    ['테트로미노 모양 홈이 새겨진 석판. 맞추면 무언가 열릴 것 같다.', 'A tablet carved with tetromino slots. Something might open.'],
    [bet('해독한다', 'Solve it', 0.5, { gold: 35 }, { hp: -6 },
      '딸깍! 숨겨진 금고가 열렸다. 골드 +35', 'Click! A hidden vault opens. +35G',
      '함정이 발동했다. 체력 -6', 'A trap springs. -6 HP')]),

  ev('dojo', 'dojo',
    ['버려진 수련장', 'Abandoned Dojo'],
    ['낡은 목인형이 서 있다. 단련하면 더 단단해질 것이다.', 'An old training dummy stands here.'],
    [sure('단련한다', 'Train', { hp: -8, maxHp: 6 })]),

  // ── 여기부터 2026-09-27에 더한 것들 ──
  ev('gambler', 'gambler',
    ['뼈 주사위 노름꾼', 'Bone Dicer'],
    ['"한 판 어때. 내기는 금화다."', '"One roll. Gold on the table."'],
    [
      bet('30골드를 건다', 'Bet 30 gold', 0.5, { gold: 30 }, { gold: -30 },
        '이겼다! 골드 +30', 'You win! +30G',
        '졌다. 골드 -30', 'You lose. -30G', 30),
      bet('80골드를 건다', 'Bet 80 gold', 0.35, { gold: 160 }, { gold: -80 },
        '대박! 골드 +160', 'Jackpot! +160G',
        '뼈아프다. 골드 -80', 'That stings. -80G', 80),
    ]),

  ev('forge', 'forge',
    ['식지 않은 화덕', 'Ember Forge'],
    ['불씨가 아직 살아 있다. 무언가 벼려낼 수 있겠다.', 'Coals still glow. Something could be forged here.'],
    [
      sure('블록을 벼린다', 'Forge a block', { gold: -25, blocks: 2 }, 25),
      sure('불에 손을 넣는다', 'Reach into the fire', { hp: -15, tickets: 1 }),
    ]),

  ev('library', 'library',
    ['잊힌 서고', 'Forgotten Library'],
    ['곰팡이 냄새가 나는 책이 무너져 쌓여 있다.', 'Mouldy books lie in toppled stacks.'],
    [
      sure('읽는다', 'Read', { tickets: 1, hp: -5 }),
      bet('가장 두꺼운 책을 편다', 'Open the thickest tome', 0.55, { tickets: 2 }, { curse: 1 },
        '오래된 기법을 익혔다. 무료 강화권 +2', 'You learn an old technique. +2 tickets',
        '책장이 저주를 뱉었다. 다음 전투에 저주 미노가 섞인다', 'The page spits a curse. Cursed pieces next fight'),
    ]),

  ev('grave', 'grave',
    ['얕은 무덤', 'Shallow Grave'],
    ['흙이 성기게 덮여 있다. 파면 무언가 나올 것 같다.', 'The soil is loose. Something lies beneath.'],
    [bet('파헤친다', 'Dig it up', 0.5, { trinkets: 1 }, { hp: -14, curse: 1 },
      '부장품을 찾았다', 'You find a grave good',
      '무덤 주인이 화났다. 체력 -14, 저주', 'The dead are angry. -14 HP and a curse')]),

  ev('mushroom', 'mushroom',
    ['빛나는 버섯밭', 'Glowing Mushrooms'],
    ['갓이 은은하게 빛난다. 먹을 수 있어 보이기는 한다.', 'The caps glow faintly. They look edible. Probably.'],
    [
      bet('한 줌 먹는다', 'Eat a handful', 0.65, { maxHp: 8, hp: 8 }, { hp: -12 },
        '몸이 단단해졌다. 최대 체력 +8', 'You feel hardier. +8 max HP',
        '환각이 몰려온다. 체력 -12', 'Hallucinations hit. -12 HP'),
      sure('따서 챙긴다', 'Pick and pocket', { gold: 35 }),
    ]),

  ev('mirror', 'mirror',
    ['검은 거울', 'Black Mirror'],
    ['거울 속의 내가 조금 늦게 움직인다.', 'Your reflection moves a moment late.'],
    [
      sure('손을 맞댄다', 'Press your palm to it', { maxHp: -10, trinkets: 1 }),
      bet('거울을 깬다', 'Break it', 0.45, { gold: 70 }, { hp: -18 },
        '유리 뒤에 금화가 쌓여 있었다. 골드 +70', 'Coins were stacked behind the glass. +70G',
        '파편이 튀었다. 체력 -18', 'Shards fly. -18 HP'),
    ]),

  ev('beggar', 'beggar',
    ['눈먼 걸인', 'Blind Beggar'],
    ['"한 푼만. 손해 보게 하지는 않아."', '"A coin. You will not regret it."'],
    [
      sure('20골드를 준다', 'Give 20 gold', { gold: -20, blocks: 1, hp: 10 }, 20),
      bet('50골드를 준다', 'Give 50 gold', 0.6, { gold: -50, trinkets: 1 }, { gold: -50 },
        '걸인이 품에서 무언가를 꺼냈다', 'The beggar pulls something from their rags',
        '걸인은 고맙다는 말만 남기고 사라졌다', 'The beggar thanks you and is gone', 50),
    ]),

  ev('cage', 'cage',
    ['갇힌 것', 'The Caged Thing'],
    ['쇠창살 안에서 무언가 숨을 쉰다. 형체는 보이지 않는다.', 'Something breathes behind the bars. You cannot see it.'],
    [
      sure('풀어 준다', 'Set it free', { trinkets: 1, curse: 2 }),
      sure('창살을 더 조인다', 'Tighten the bars', { gold: 40 }),
    ]),

  ev('statue', 'statue',
    ['금이 간 석상', 'Cracked Statue'],
    ['석상은 손바닥을 위로 펴고 있다. 무언가를 기다린다.', 'The statue holds an open palm. It waits.'],
    [
      sure('골드를 올린다', 'Place gold', { gold: -60, maxHp: 20, hp: 20 }, 60),
      sure('블록을 올린다', 'Place a block', { blocks: -1, tickets: 2 }),
    ]),

  ev('well', 'well',
    ['마른 우물', 'Dry Well'],
    ['바닥이 보이지 않는다. 밧줄이 아직 걸려 있다.', 'You cannot see the bottom. A rope still hangs.'],
    [bet('내려간다', 'Climb down', 0.55, { gold: 55, blocks: 1 }, { hp: -16 },
      '바닥에 옛 짐이 남아 있었다', 'Someone left their pack down there',
      '밧줄이 끊어졌다. 체력 -16', 'The rope snaps. -16 HP')]),

  ev('bones', 'bones',
    ['뼈 무더기', 'Pile of Bones'],
    ['사람 것만 있는 것은 아니다.', 'Not all of them are human.'],
    [
      sure('뒤진다', 'Search it', { gold: 25, hp: -4 }),
      bet('불을 지른다', 'Burn it', 0.5, { tickets: 1, curse: -1 }, { hp: -10 },
        '연기 속에서 무언가 풀려났다', 'Something is released in the smoke',
        '기름이 튀었다. 체력 -10', 'Grease splatters. -10 HP'),
    ]),

  ev('chest', 'chest',
    ['자물쇠 없는 상자', 'Lockless Chest'],
    ['잠겨 있지 않다. 그래서 더 수상하다.', 'It is not locked. That is the suspicious part.'],
    [bet('연다', 'Open it', 0.6, { gold: 50, blocks: 1 }, { hp: -12, curse: 1 },
      '안에 짐이 가득하다', 'It is packed full',
      '독침이 튀어나왔다', 'A needle trap fires')]),

  ev('moth', 'moth',
    ['등불 나방', 'Lamp Moth'],
    ['주먹만 한 나방이 손등에 앉았다. 날개가 따뜻하다.', 'A fist-sized moth lands on your hand. Its wings are warm.'],
    [
      sure('데리고 간다', 'Take it with you', { maxHp: -6, tickets: 2 }),
      sure('쫓아낸다', 'Shoo it away', { hp: 12 }),
    ]),

  ev('clock', 'clock',
    ['멈춘 시계탑', 'Stopped Clock'],
    ['바늘이 같은 자리에서 떨고 있다.', 'The hands tremble in place.'],
    [
      sure('태엽을 감는다', 'Wind it', { hp: -10, blocks: 2 }),
      bet('바늘을 돌린다', 'Turn the hands', 0.5, { blocks: 3 }, { blocks: -2 },
        '지나간 길이 되감겼다. 블록 +3', 'The path rewinds. +3 blocks',
        '손에 든 것이 먼지가 되었다. 블록 -2', 'What you carried turns to dust. -2 blocks'),
    ]),

  ev('seed', 'seed',
    ['돌에 박힌 씨앗', 'Seed in Stone'],
    ['돌 틈에서 싹이 하나 올라와 있다. 뿌리가 깊다.', 'A sprout pushes through the rock. The roots run deep.'],
    [
      sure('피를 준다', 'Feed it blood', { hp: -20, maxHp: 15 }),
      sure('물을 준다', 'Water it', { gold: -30, blocks: 2, hp: 10 }, 30),
    ]),

  ev('painter', 'painter',
    ['벽화 그리는 자', 'The Wall Painter'],
    ['벽에 지도를 그리고 있다. 아직 마르지 않았다.', 'They are painting a map on the wall. It is still wet.'],
    [
      sure('지도를 산다', 'Buy the map', { gold: -45, trinkets: 1 }, 45),
      bet('훔쳐본다', 'Peek at it', 0.5, { gold: 30 }, { hp: -8 },
        '앞길이 보였다. 지름길로 금화를 주웠다', 'You spot a shortcut and some coins',
        '붓대가 날아왔다. 체력 -8', 'A brush handle hits you. -8 HP'),
    ]),

  ev('scale', 'scale',
    ['저울을 든 자', 'The One With Scales'],
    ['"한쪽에 네가 가진 것을, 다른 쪽에 네가 원하는 것을."', '"Yours on one side. What you want on the other."'],
    [
      sure('골드를 올린다', 'Weigh gold', { gold: -70, trinkets: 1 }, 70),
      sure('체력을 올린다', 'Weigh blood', { maxHp: -15, tickets: 3 }),
    ]),

  ev('drunkard', 'drunkard',
    ['취한 개척자', 'Drunken Delver'],
    ['"이 아래는… 아무것도 없어. 내가 봤다니까."', '"Down there? Nothing. I looked."'],
    [
      sure('술을 사 준다', 'Buy a round', { gold: -20, blocks: 2, hp: 10 }, 20),
      bet('가방을 뒤진다', 'Search their pack', 0.45, { blocks: 2, gold: 20 }, { curse: 1 },
        '쓸 만한 것이 남아 있었다', 'There was something worth taking',
        '눈을 뜨고 저주를 퍼부었다', 'They wake and curse you'),
    ]),

  ev('echo', 'echo',
    ['되돌아오는 목소리', 'The Returning Voice'],
    ['내 목소리가 조금 다르게 돌아온다.', 'Your own voice comes back a little wrong.'],
    [
      sure('이름을 부른다', 'Call your name', { maxHp: -8, hp: 25, tickets: 1 }),
      sure('입을 다문다', 'Stay silent', { hp: 8 }),
    ]),

  ev('crow', 'crow',
    ['눈 없는 까마귀', 'Eyeless Crow'],
    ['까마귀가 반짝이는 것을 물고 있다. 바꾸자는 뜻 같다.', 'The crow holds something shiny. It wants a trade.'],
    [
      sure('블록을 내민다', 'Offer a block', { blocks: -1, gold: 60 }),
      bet('손을 뻗는다', 'Reach for it', 0.5, { trinkets: 1 }, { hp: -10 },
        '까마귀가 놓아 주었다', 'The crow lets go',
        '부리에 찍혔다. 체력 -10', 'The beak finds your hand. -10 HP'),
    ]),
];

export const findEvent = (id: string) => DUNGEON_EVENTS.find(e => e.id === id) ?? DUNGEON_EVENTS[0];
