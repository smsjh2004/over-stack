import type { Marker, TileCard } from '../../types/dungeon';
import type { Language } from '../../types/game';
import { FILLER_SHAPES, PENTA_SHAPES } from '../../core/dungeon/shapes';

export const MARKER_META: Record<Marker, { name: Record<Language, string>; desc: Record<Language, string> }> = {
  MONSTER: { name: { KR: '몬스터', EN: 'Monster' }, desc: { KR: '결투. 여러 마리를 덮으면 한 번에 싸우고 보상이 커져요', EN: 'Duel. Cover several to fight them at once for more loot' } },
  ELITE: { name: { KR: '엘리트', EN: 'Elite' }, desc: { KR: '변형 규칙이 붙은 강적, 에픽 보상', EN: 'Modified strong foe, epic reward' } },
  SHOP: { name: { KR: '상점', EN: 'Shop' }, desc: { KR: '막마다 1곳. 덮으면 이용하고, 한 번 더 들를 수 있어요(1턴)', EN: 'One per act. Shop now and once more later (1 turn)' } },
  CAMP: { name: { KR: '캠프파이어', EN: 'Campfire' }, desc: { KR: '막마다 1곳. 덮을 때 한 번만 쉴 수 있어요', EN: 'One per act. Rest once when covered' } },
  EVENT: { name: { KR: '이벤트', EN: 'Event' }, desc: { KR: '선택지 이벤트', EN: 'Choice event' } },
};

export const cardLabel = (card: TileCard, lang: Language) => {
  if (FILLER_SHAPES.includes(card.shape)) return lang === 'KR' ? '조각 블록' : 'Small block';
  if (PENTA_SHAPES.includes(card.shape)) return lang === 'KR' ? '대형 블록' : 'Large block';
  return lang === 'KR' ? `${card.shape} 블록` : `${card.shape} block`;
};
