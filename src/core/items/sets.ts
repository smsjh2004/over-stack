import type { ClearKind, L } from '../battle/upgrades';
import type { TrinketEffects } from './effects';

/**
 * 장신구 세트 (2026-10-23).
 *
 * 같은 줄기의 장신구(숫돌·부적·룬처럼 등급만 다른 것들)를 여럿 모으면 보너스가 붙는다.
 * 2개를 모으면 작은 보너스, 3개를 모으면 큰 보너스. 공격 세트의 3개 보너스는
 * 그 공격을 맡은 블록 계열의 강화 레벨에 비례해, 장신구와 강화를 한 방향으로 모으게 한다.
 */
export type TrinketSetTier = { count: number; desc: L; apply: (e: TrinketEffects) => void };

export type TrinketSet = {
  id: string;
  name: L;
  members: string[];
  tiers: TrinketSetTier[];
};

const tier = (count: number, KR: string, EN: string, apply: (e: TrinketEffects) => void): TrinketSetTier =>
  ({ count, desc: { KR, EN }, apply });

/** 공격 세트: 2개면 고정 데미지, 3개면 계열 레벨당 데미지 */
const attackSet = (
  id: string, KR: string, EN: string, members: string[], kind: ClearKind,
  kindKR: string, kindEN: string, familyKR: string, familyEN: string, flat: number, perLevel: number,
): TrinketSet => ({
  id,
  name: { KR, EN },
  members,
  tiers: [
    tier(2, `${kindKR} 데미지 +${flat}`, `+${flat} ${kindEN} damage`, e => { e.flatDamage[kind] += flat; }),
    tier(3, `${familyKR} 강화 레벨당 ${kindKR} 데미지 +${perLevel}`, `+${perLevel} ${kindEN} damage per ${familyEN} level`,
      e => { e.familyFlat[kind] += perLevel; }),
  ],
});

export const TRINKET_SETS: TrinketSet[] = [
  attackSet('WHETSTONE', '숫돌', 'Whetstones', ['chipped_whetstone', 'honed_whetstone', 'master_whetstone'],
    'SINGLE', '싱글', 'single', '광전사', 'Berserker', 4, 1),
  attackSet('CHARM', '부적', 'Charms', ['twin_charm', 'twofold_charm', 'gemini_charm'],
    'DOUBLE', '더블', 'double', '수호', 'Guard', 4, 1),
  attackSet('RUNE', '룬', 'Runes', ['triangle_rune', 'trine_rune', 'trinity_rune'],
    'TRIPLE', '트리플', 'triple', '연금술', 'Alchemy', 10, 2),
  attackSet('SEAL', '인장', 'Seals', ['square_seal', 'solid_seal', 'crown_seal'],
    'TETRIS', '테트리스', 'Tetris', '드릴', 'Drill', 8, 2),
  attackSet('NAIL', '못', 'Nails', ['bent_nail', 'crooked_nail', 'spiral_nail'],
    'TSPIN', 'T-스핀', 'T-spin', '시공', 'Chrono', 8, 2),
  {
    id: 'LINK',
    name: { KR: '고리', EN: 'Links' },
    members: ['chain_link', 'double_link', 'endless_link'],
    tiers: [
      tier(2, '콤보 1당 데미지 +4%p', '+4%p damage per combo', e => { e.comboRate += 0.04; }),
      tier(3, '콤보 1당 데미지 +8%p 더', '+8%p more damage per combo', e => { e.comboRate += 0.08; }),
    ],
  },
  {
    id: 'BREAKWATER',
    name: { KR: '방파제', EN: 'Breakwaters' },
    members: ['breakwater', 'double_breakwater', 'great_breakwater'],
    tiers: [
      tier(2, '시작 보호막 +5', '+5 starting shields', e => { e.startShields += 5; }),
      tier(3, '시작 보호막 +10 더, 첫 방해줄 공격 무효', '+10 more starting shields and negate the first garbage attack',
        e => { e.startShields += 10; e.negateGarbageHits += 1; }),
    ],
  },
  {
    id: 'OPENING',
    name: { KR: '개전', EN: 'Openers' },
    members: ['first_breath_flint', 'opening_horn', 'vanguard_banner'],
    tiers: [
      tier(2, '전투 시작 버프 데미지 ×1.15', 'Opening buff damage ×1.15', e => { e.openingMult *= 1.15; }),
      tier(3, '전투에서 처음 지운 줄 데미지 ×1.5', 'First clear of a fight deals ×1.5', e => { e.firstStrikeMult *= 1.5; }),
    ],
  },
  {
    id: 'FLAWLESS',
    name: { KR: '무결', EN: 'Flawless' },
    members: ['clean_hands', 'flawless_sigil', 'spotless_oath', 'flawless_constellation'],
    tiers: [
      tier(2, '낮은 판 기준이 4줄에서 6줄로', 'Low-stack bonus works up to 6 rows instead of 4',
        e => { e.lowStackRows = Math.max(e.lowStackRows, 6); }),
      tier(3, '퍼펙트 클리어하면 모든 스킬 게이지가 가득 찬다', 'A Perfect Clear fills every skill gauge',
        e => { e.perfectCharge = true; }),
    ],
  },
];

const SET_OF: Record<string, TrinketSet> = Object.fromEntries(
  TRINKET_SETS.flatMap(set => set.members.map(id => [id, set])),
);

/** 이 장신구가 속한 세트 */
export const setOfTrinket = (id: string): TrinketSet | undefined => SET_OF[id];

/** 지닌 장신구로 세트마다 몇 개를 모았는지 */
export const setCounts = (owned: string[]) =>
  TRINKET_SETS.map(set => ({ set, count: set.members.filter(id => owned.includes(id)).length }));

/** 모은 수만큼 열린 세트 보너스를 효과에 더한다 */
export const applySets = (owned: string[], e: TrinketEffects) => {
  for (const { set, count } of setCounts(owned)) {
    for (const t of set.tiers) if (count >= t.count) t.apply(e);
  }
};

/**
 * 세트 안내 한 줄. owned에 이 장신구가 없어도(고르기 전) 얻었을 때의 개수로 센다.
 * 예: "숫돌 세트 2/3 · 2개: 싱글 데미지 +4 (켜짐) · 3개: ..."
 */
export const setNote = (id: string, owned: string[], lang: 'KR' | 'EN') => {
  const set = setOfTrinket(id);
  if (!set) return null;
  const have = set.members.filter(m => m === id || owned.includes(m)).length;
  const max = set.tiers[set.tiers.length - 1].count;
  const tiers = set.tiers.map(t => {
    const on = have >= t.count;
    return lang === 'KR'
      ? `${t.count}개: ${t.desc.KR}${on ? ' (켜짐)' : ''}`
      : `${t.count}: ${t.desc.EN}${on ? ' (on)' : ''}`;
  });
  const head = lang === 'KR' ? `${set.name.KR} 세트 ${Math.min(have, max)}/${max}` : `${set.name.EN} set ${Math.min(have, max)}/${max}`;
  return [head, ...tiers].join(' · ');
};
