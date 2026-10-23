import type { ShapeId } from '../core/dungeon/shapes';
import type { DrawCard } from '../core/dungeon/lineReward';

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
  /** 적이 튀어나왔다. 던전으로 돌아가는 대신 전투가 시작된다. */
  fight?: 'NORMAL' | 'ELITE';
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
  | { kind: 'GOLD'; amount: number }
  | { kind: 'TRINKET'; id: string }
  /** 실제로 채운 체력 */
  | { kind: 'HEAL'; amount: number }
  | { kind: 'MAX_HP'; amount: number }
  /** 풀린 저주 전투 수 */
  | { kind: 'CLEANSE'; count: number };

/**
 * 상점 매대 (2026-09-24 개편).
 * 블록 세 종류, 장신구 두 칸, 포션 두 칸이다.
 * 장신구는 아직 없어서 빈 칸으로 두고, 포션은 회복약 하나만 실제로 판다.
 */
export type ShopItemId =
  | 'BLOCK_MINO' | 'BLOCK_SMALL' | 'BLOCK_BIG'
  | 'TRINKET_A' | 'TRINKET_B';

export type DungeonModal =
  | { type: 'REWARD'; id: string; title: string; options: RewardOption[] }
  | { type: 'EVENT'; id: string; eventId: string; outcome?: EventOutcome }
  /** endsTurn: 설치된 시설을 따로 방문했을 때만 나가면서 턴을 소모한다 */
  | {
      type: 'SHOP'; id: string; discount: boolean; bought: ShopItemId[];
      minoCard: TileCard; card: TileCard; bigCard: TileCard;
      /** 이번 상점이 내놓은 장신구 두 개 */
      trinketIds: string[];
      endsTurn: boolean;
    }
  | { type: 'CAMP'; id: string; bonus: boolean; endsTurn: boolean }
  | { type: 'GAIN'; id: string; title: { KR: string; EN: string }; items: GainItem[] }
  /** 던전 라인 클리어 보상: 카드 3장 중 하나를 고르는 뽑기. left가 0이 되면 닫힌다. */
  | {
      type: 'DRAW'; id: string;
      /** 한 번에 지운 줄 수 */
      lines: number;
      /** 남은 뽑기 횟수 (지금 것 포함) */
      left: number;
      /** 전체 뽑기 횟수 */
      total: number;
      cards: DrawCard[];
    }
  | PickTrinketModal;

/** 장신구 세 개 중 하나를 고른다. left가 0이 되면 닫힌다. */
export type PickTrinketModal = {
  type: 'PICK_TRINKET'; id: string;
  /** 지금 깔린 후보 */
  ids: string[];
  /** 남은 고르기 횟수 (지금 것 포함) */
  left: number;
  /** 후보를 뽑을 때 쓰는 막 (보스는 한 막 위). 없으면 지금 막. */
  act?: number;
  /** 전체 고르기 횟수 */
  total: number;
};

/** 모달 대신 별도 화면으로 진행하는 방 */
export type FacilityModal = Extract<DungeonModal, { type: 'SHOP' | 'CAMP' | 'EVENT' }>;

export const isFacilityModal = (modal: DungeonModal | undefined): modal is FacilityModal =>
  modal?.type === 'SHOP' || modal?.type === 'CAMP' || modal?.type === 'EVENT';
