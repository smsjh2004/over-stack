import type { Rarity } from '../../types/dungeon';
import type { L } from '../battle/upgrades';

/**
 * 장신구 (2026-09-25).
 *
 * 한 번 얻으면 런이 끝날 때까지 효과가 남는다. 슬레이 더 스파이어의 유물에 해당한다.
 * 효과는 core/items/effects.ts에서 하나로 합쳐 전투와 던전이 함께 읽는다.
 */
export type TrinketId = string;

/** 도감에서 묶어 보여주는 갈래 */
export type TrinketGroup = 'DELVE' | 'ATTACK' | 'DEFENSE' | 'SKILL' | 'FORTUNE';

export const TRINKET_GROUPS: { id: TrinketGroup; name: L }[] = [
  { id: 'DELVE', name: { KR: '개척', EN: 'Delving' } },
  { id: 'ATTACK', name: { KR: '공격', EN: 'Attack' } },
  { id: 'DEFENSE', name: { KR: '방어', EN: 'Defense' } },
  { id: 'SKILL', name: { KR: '스킬', EN: 'Skills' } },
  { id: 'FORTUNE', name: { KR: '재물', EN: 'Fortune' } },
];

export type Trinket = {
  id: TrinketId;
  name: L;
  desc: L;
  group: TrinketGroup;
  rarity: Rarity;
  /** 상점 가격 */
  cost: number;
  /** 대가가 따르는 저주 장신구 */
  cursed?: boolean;
};

const tk = (
  id: string,
  group: TrinketGroup,
  rarity: Rarity,
  cost: number,
  KR: string, EN: string,
  descKR: string, descEN: string,
  cursed?: boolean,
): Trinket => ({ id, group, rarity, cost, name: { KR, EN }, desc: { KR: descKR, EN: descEN }, cursed });

export const TRINKETS: Trinket[] = [
  // ── 개척: 던전 층에서 힘을 내는 것들 ──
  tk('measuring_tape', 'DELVE', 'COMMON', 120, '측량사의 줄자', "Surveyor's Tape",
    '얻을 때 무작위 블록 2개', 'Two random blocks when you get it'),
  tk('miners_pick', 'DELVE', 'RARE', 180, '광부의 곡괭이', "Miner's Pick",
    '전투에서 이기면 블록을 하나 더 받는다', 'Win a fight for one extra block'),
  tk('empty_pack', 'DELVE', 'COMMON', 140, '빈 배낭', 'Empty Pack',
    '손에 들 수 있는 블록이 12개에서 16개로', 'Hand limit 12 to 16'),
  tk('compass', 'DELVE', 'RARE', 190, '나침반', 'Compass',
    '블록을 놓을 때 밝혀지는 범위 +1칸', 'Placing a block lights one more cell'),
  tk('scouts_map', 'DELVE', 'EPIC', 260, '정찰병의 지도', "Scout's Map",
    '새 막을 시작할 때 지도의 표식이 전부 보인다', 'Every marker is revealed at the start of an act'),
  tk('robbers_glove', 'DELVE', 'COMMON', 130, '도굴꾼 장갑', "Robber's Glove",
    '퍼펙트 핏 골드가 8에서 20으로', 'Perfect Fit pays 20 gold instead of 8'),
  tk('masons_chisel', 'DELVE', 'RARE', 170, '석공의 정', "Mason's Chisel",
    '보상으로 작은 블록이 두 배로 자주 나온다', 'Small blocks appear twice as often in rewards'),
  tk('plumb_weight', 'DELVE', 'RARE', 170, '무게추', 'Plumb Weight',
    '보상으로 대형 블록이 두 배로 자주 나온다', 'Large blocks appear twice as often in rewards'),
  tk('sounding_lead', 'DELVE', 'RARE', 200, '측심추', 'Sounding Lead',
    '라인 클리어 골드 보상 +30%', '+30% gold from line clear rewards'),

  // ── 공격: 줄 제거 데미지를 올린다 ──
  tk('chipped_whetstone', 'ATTACK', 'COMMON', 110, '이빠진 숫돌', 'Chipped Whetstone',
    '싱글 데미지 +3', '+3 single damage'),
  tk('honed_whetstone', 'ATTACK', 'RARE', 190, '벼려진 숫돌', 'Honed Whetstone',
    '싱글 데미지 +6', '+6 single damage'),
  tk('master_whetstone', 'ATTACK', 'EPIC', 300, '명인의 숫돌', "Master's Whetstone",
    '싱글 데미지 +9', '+9 single damage'),
  tk('twin_charm', 'ATTACK', 'COMMON', 120, '쌍날 부적', 'Twin Charm',
    '더블 데미지 +3', '+3 double damage'),
  tk('twofold_charm', 'ATTACK', 'RARE', 200, '겹날 부적', 'Twofold Charm',
    '더블 데미지 +6', '+6 double damage'),
  tk('gemini_charm', 'ATTACK', 'EPIC', 310, '쌍생의 부적', 'Gemini Charm',
    '더블 데미지 +9', '+9 double damage'),
  tk('triangle_rune', 'ATTACK', 'COMMON', 130, '삼각 룬', 'Triangle Rune',
    '트리플 데미지 +8', '+8 triple damage'),
  tk('trine_rune', 'ATTACK', 'RARE', 210, '삼중 룬', 'Trine Rune',
    '트리플 데미지 +16', '+16 triple damage'),
  tk('trinity_rune', 'ATTACK', 'EPIC', 320, '삼위의 룬', 'Trinity Rune',
    '트리플 데미지 +26', '+26 triple damage'),
  tk('square_seal', 'ATTACK', 'COMMON', 140, '사각 인장', 'Square Seal',
    '테트리스 데미지 +8', '+8 tetris damage'),
  tk('solid_seal', 'ATTACK', 'RARE', 230, '견고한 인장', 'Solid Seal',
    '테트리스 데미지 +17', '+17 tetris damage'),
  tk('crown_seal', 'ATTACK', 'LEGENDARY', 360, '왕관 인장', 'Crown Seal',
    '테트리스 데미지 +34', '+34 tetris damage'),
  tk('bent_nail', 'ATTACK', 'COMMON', 140, '비틀린 못', 'Bent Nail',
    'T-스핀 데미지 +7', '+7 T-spin damage'),
  tk('crooked_nail', 'ATTACK', 'RARE', 230, '꺾인 못', 'Crooked Nail',
    'T-스핀 데미지 +14', '+14 T-spin damage'),
  tk('spiral_nail', 'ATTACK', 'LEGENDARY', 360, '나선 대못', 'Spiral Spike',
    'T-스핀 데미지 +28', '+28 T-spin damage'),
  tk('chain_link', 'ATTACK', 'RARE', 200, '연쇄 고리', 'Chain Link',
    '콤보 1당 데미지 +8%p', '+8%p damage per combo'),
  tk('double_link', 'ATTACK', 'EPIC', 300, '이중 고리', 'Double Link',
    '콤보 1당 데미지 +12%p', '+12%p damage per combo'),
  tk('endless_link', 'ATTACK', 'LEGENDARY', 400, '무한 고리', 'Endless Link',
    '콤보 1당 데미지 +16%p', '+16%p damage per combo'),
  tk('flawless_sigil', 'ATTACK', 'EPIC', 230, '완전한 각인', 'Flawless Sigil',
    '퍼펙트 클리어 보너스 +50 (기본 10)', '+50 Perfect Clear bonus (base 10)'),
  tk('first_breath_flint', 'ATTACK', 'RARE', 200, '첫 숨의 부싯돌', 'First Breath Flint',
    '전투 시작 10초 동안 데미지 +20%', '+20% damage for the first 10s of a fight'),
  tk('opening_horn', 'ATTACK', 'EPIC', 290, '개전의 뿔피리', 'Opening Horn',
    '전투 시작 10초 동안 데미지 +40%', '+40% damage for the first 10s of a fight'),
  tk('vanguard_banner', 'ATTACK', 'LEGENDARY', 390, '선봉의 깃발', 'Vanguard Banner',
    '전투 시작 10초 동안 데미지 +60%', '+60% damage for the first 10s of a fight'),
  tk('riposte_wedge', 'ATTACK', 'RARE', 220, '되받아치는 쐐기', 'Riposte Wedge',
    '방해줄을 상쇄할 때마다 적에게 8 데미지', 'Deal 8 damage whenever you cancel garbage'),
  tk('gathering_spite', 'ATTACK', 'EPIC', 280, '쌓이는 앙금', 'Gathering Spite',
    '방해줄을 상쇄할 때마다 데미지 +2 (전투당 최대 +20)', '+2 damage per cancel, up to +20 a fight'),
  tk('whirling_axis', 'ATTACK', 'EPIC', 270, '휘도는 축', 'Whirling Axis',
    'T-스핀 3회 성공부터 그 전투 T-스핀 데미지 +8', 'After 3 T-spins, T-spin damage +8 for that fight'),
  tk('clean_hands', 'ATTACK', 'RARE', 150, '깨끗한 손', 'Clean Hands',
    '퍼펙트 클리어 데미지 +50%', '+50% damage on a Perfect Clear'),
  tk('spotless_oath', 'ATTACK', 'EPIC', 220, '흠 없는 서약', 'Spotless Oath',
    '퍼펙트 클리어 데미지 ×2', 'Double damage on a Perfect Clear'),
  tk('flawless_constellation', 'ATTACK', 'LEGENDARY', 300, '무결의 성좌', 'Flawless Constellation',
    '퍼펙트 클리어 데미지 ×2.5', 'Perfect Clear damage ×2.5'),
  tk('first_strike_ring', 'ATTACK', 'RARE', 210, '첫 일격의 반지', 'Ring of First Strike',
    '전투에서 처음 지운 줄의 데미지 3배', 'Triple damage on your first clear of a fight'),
  tk('butchers_apron', 'ATTACK', 'EPIC', 250, '도살자의 앞치마', "Butcher's Apron",
    '내 체력이 절반 아래면 데미지 +30%', '+30% damage below half HP'),
  tk('executioners_brand', 'ATTACK', 'EPIC', 260, '처형인의 낙인', "Executioner's Brand",
    '적 체력이 25% 아래면 데미지 +50%', '+50% damage against foes under 25% HP'),

  // ── 방어: 버티는 힘 ──
  tk('steel_ribs', 'DEFENSE', 'COMMON', 150, '강철 늑골', 'Steel Ribs',
    '최대 체력 +30', '+30 max HP'),
  tk('ashen_charm', 'DEFENSE', 'RARE', 190, '재가 된 부적', 'Ashen Charm',
    '천장 충돌 피해가 25%에서 15%로', 'Top-out damage 25% to 15%'),
  tk('breakwater', 'DEFENSE', 'RARE', 190, '방파제', 'Breakwater',
    '전투를 시작할 때 보호막 10', 'Start each fight with 10 shields'),
  tk('double_breakwater', 'DEFENSE', 'EPIC', 280, '이중 방파제', 'Double Breakwater',
    '전투를 시작할 때 보호막 15', 'Start each fight with 15 shields'),
  tk('great_breakwater', 'DEFENSE', 'LEGENDARY', 380, '대방파제', 'Great Breakwater',
    '전투를 시작할 때 보호막 20', 'Start each fight with 20 shields'),
  tk('mirror_shard', 'DEFENSE', 'EPIC', 240, '거울 조각', 'Mirror Shard',
    '방해줄을 1줄 받을 때마다 적에게 1 데미지', 'Deal 1 damage per garbage row you take'),
  tk('field_poultice', 'DEFENSE', 'RARE', 200, '야전 고약', 'Field Poultice',
    '전투에서 이길 때마다 체력 +8', 'Heal 8 HP after every fight you win'),
  tk('cuirass_plate', 'DEFENSE', 'RARE', 200, '흉갑 조각', 'Cuirass Plate',
    '전투마다 첫 방해줄 공격을 무효로 만든다', 'Negate the first garbage attack each fight'),

  // ── 스킬: 전직 스킬을 더 자주 쓴다 ──
  tk('priming_water', 'SKILL', 'RARE', 210, '마중물', 'Priming Water',
    '전투를 시작할 때 모든 스킬 게이지가 절반 찬다', 'Start each fight with every skill gauge half full'),
  tk('resonant_stone', 'SKILL', 'EPIC', 280, '울림돌', 'Resonant Stone',
    '스킬 충전에 필요한 횟수 −1 (최소 1)', 'Skills need one less charge (minimum 1)'),
  tk('echo_bell', 'SKILL', 'EPIC', 260, '잔향의 종', 'Echo Bell',
    '스킬을 쓸 때 20% 확률로 게이지가 그대로 남는다', '20% chance a skill does not spend its gauge'),

  // ── 재물과 그 밖 ──
  tk('merchants_scale', 'FORTUNE', 'EPIC', 250, '상인의 저울', "Merchant's Scale",
    '상점이 늘 20% 싸고, 블록 매입가 +50%', 'Shops are always 20% off and buy blocks for 50% more'),
  tk('interest_purse', 'FORTUNE', 'RARE', 220, '이자 주머니', 'Interest Purse',
    '턴이 끝날 때 가진 골드의 5%를 이자로 받는다 (최대 30G)', 'Earn 5% of your gold each turn (up to 30G)'),
  tk('trial_token', 'FORTUNE', 'EPIC', 240, '시련의 징표', 'Trial Token',
    '시련 제한 시간 +20초, 성공 보상 +50%', '+20s on trials and +50% clear reward'),
  tk('crown_of_hubris', 'FORTUNE', 'LEGENDARY', 420, '오만의 왕관', 'Crown of Hubris',
    '강화 하나가 곧바로 만렙이 된다. 대신 모든 전투가 엘리트가 된다',
    'One upgrade jumps to its cap. Every fight becomes an elite fight', true),
  // ── 시작 빌드: 한 가지 쌓는 법을 밀어 주는 것들 (2026-10-12) ──
  tk('longbar_manual', 'SKILL', 'EPIC', 260, '긴 미노 교본', 'Longbar Manual',
    '가방마다 I 미노가 하나씩 더 들어온다', 'Every bag holds one extra I piece'),
  tk('loop_chart', 'SKILL', 'EPIC', 280, '퍼클 루프 도해', 'Perfect Loop Chart',
    '퍼펙트 클리어를 하면 모든 스킬 게이지가 가득 찬다', 'A Perfect Clear fills every skill gauge'),
  tk('mountain_line', 'SKILL', 'RARE', 230, '산악 측연선', 'Mountain Line',
    '블록이 10줄 이상 쌓여 있으면 모든 데미지 +30%', '+30% damage while your stack is 10 rows or higher'),

  tk('cursed_skull', 'FORTUNE', 'LEGENDARY', 300, '저주받은 해골', 'Cursed Skull',
    '모든 데미지 +25%, 대신 최대 체력 −35', '+25% damage, but -35 max HP', true),
];

export const TRINKET_BY_ID: Record<string, Trinket> =
  Object.fromEntries(TRINKETS.map(t => [t.id, t]));

export const trinketsOfGroup = (group: TrinketGroup) => TRINKETS.filter(t => t.group === group);

/** 이름에 맞는 그림. 실제 아이콘은 components/common/GameIcons.tsx에서 고른다. */
export const TRINKET_ICON: Record<string, string> = {
  measuring_tape: 'ArrowsHorizontal',
  miners_pick: 'Tools',
  empty_pack: 'Backpack',
  compass: 'Compass',
  scouts_map: 'Map',
  robbers_glove: 'Hand',
  masons_chisel: 'Scissors',
  plumb_weight: 'Anchor',
  sounding_lead: 'Target',
  chipped_whetstone: 'Sword',
  honed_whetstone: 'Sword',
  master_whetstone: 'Sword',
  twin_charm: 'Bookmark',
  twofold_charm: 'Bookmark',
  gemini_charm: 'Bookmark',
  triangle_rune: 'Star',
  trine_rune: 'Star',
  trinity_rune: 'Star',
  square_seal: 'Wall',
  solid_seal: 'Wall',
  crown_seal: 'Crown',
  bent_nail: 'Flag',
  crooked_nail: 'Flag',
  spiral_nail: 'Loader',
  chain_link: 'Link',
  double_link: 'Link',
  endless_link: 'Infinity',
  flawless_sigil: 'Sparkles',
  first_breath_flint: 'Zap',
  opening_horn: 'Volume',
  vanguard_banner: 'Flag',
  riposte_wedge: 'Shield',
  gathering_spite: 'TrendingUp',
  whirling_axis: 'Reload',
  clean_hands: 'Hand',
  spotless_oath: 'Star',
  flawless_constellation: 'Sparkles',
  first_strike_ring: 'Loader',
  butchers_apron: 'Trash',
  executioners_brand: 'Fire',
  steel_ribs: 'Heart',
  ashen_charm: 'Cloud',
  breakwater: 'Shield',
  double_breakwater: 'Shield',
  great_breakwater: 'Wall',
  mirror_shard: 'Eye',
  cuirass_plate: 'Box',
  field_poultice: 'Heart',
  priming_water: 'Potion',
  resonant_stone: 'Volume',
  echo_bell: 'Bell',
  merchants_scale: 'Scale',
  interest_purse: 'Coins',
  trial_token: 'Hourglass',
  longbar_manual: 'Receipt',
  loop_chart: 'Repeat',
  mountain_line: 'Chart',
  cursed_skull: 'Skull',
  crown_of_hubris: 'Crown',
};
