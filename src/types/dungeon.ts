import type { ShapeId } from '../core/dungeon/shapes';

/**
 * 맵 칸에 깔린 방 표식. 블록으로 덮으면 발동한다.
 * 한 번의 배치로 덮은 표식들은 하나의 사건으로 합쳐진다.
 * 상점은 덮은 뒤 한 번 더 방문할 수 있고, 캠프파이어는 덮을 때 한 번만 쓸 수 있다.
 */
export type Marker = 'MONSTER' | 'ELITE' | 'SHOP' | 'CAMP' | 'EVENT';

/** 이벤트에서 고른 뒤 무슨 일이 일어났는지. 던전으로 돌아가기 전에 보여준다. */
export type EventOutcome = {
  /** 일어난 일을 적은 한 문장 */
  text: { KR: string; EN: string };
  /** 좋은 일인가 */
  good: boolean;
  /** 실제로 바뀐 값들 */
  changes: { text: { KR: string; EN: string }; good: boolean }[];
};
export type Facility = 'SHOP' | 'CAMP';
export type Rarity = 'COMMON' | 'RARE' | 'EPIC' | 'LEGENDARY';

/** 개척 블록: 모양만 가진다. */
export interface TileCard {
  id: string;
  shape: ShapeId;
  rarity: Rarity;
}

export interface MapCell {
  /** 블록을 놓을 수 있는 밝혀진 칸 */
  active: boolean;
  marker: Marker | null;
  tile: { cardId: string; shape: ShapeId } | null;


}

/** [row][col] */
export type DungeonMap = MapCell[][];

export type RewardOption =
  | { kind: 'CARD'; card: TileCard }
  | { kind: 'GOLD'; amount: number }
  | { kind: 'TICKET'; count: number }
  | { kind: 'MAX_HP'; amount: number };

/** 선택 없이 바로 받은 보상 (획득 알림 창에 표시) */
export type GainItem =
  | { kind: 'CARD'; card: TileCard }
  | { kind: 'TICKET'; count: number }
  | { kind: 'GOLD'; amount: number };

export type ShopItemId = 'HEAL' | 'RARE_CARD' | 'BIG_CARD';

export type DungeonModal =
  | { type: 'REWARD'; id: string; title: string; options: RewardOption[] }
  | { type: 'EVENT'; id: string; eventId: string; outcome?: EventOutcome }
  /** endsTurn: 설치된 시설을 따로 방문했을 때만 나가면서 턴을 소모한다 */
  | { type: 'SHOP'; id: string; discount: boolean; bought: ShopItemId[]; card: TileCard; bigCard: TileCard; endsTurn: boolean }
  | { type: 'CAMP'; id: string; bonus: boolean; endsTurn: boolean }
  | { type: 'GAIN'; id: string; title: { KR: string; EN: string }; items: GainItem[] };

/** 모달 대신 별도 화면으로 진행하는 방 */
export type FacilityModal = Extract<DungeonModal, { type: 'SHOP' | 'CAMP' | 'EVENT' }>;

export const isFacilityModal = (modal: DungeonModal | undefined): modal is FacilityModal =>
  modal?.type === 'SHOP' || modal?.type === 'CAMP' || modal?.type === 'EVENT';
