import React from 'react';
import {
  Alien, ArrowsHorizontal, Backpack, Bug, CircleQuestion, Crown, Eye, EyeOff, Fire, Flag, Hand, Hourglass,
  Anchor, Lock, Moon, Notebook, Potion, Robot, Shield, Skull, Sparkles, Store, Sword, Target, Tools, TrendingUp, TRex,
  Wall, Zap,
  Bookmark, Box, Clock, Cloud, Coins, Heart, Leaf, Lightbulb, Loader, Map, Reload, Scale, Trophy, Volume,
} from 'pixelarticons/react';
import type { EnemyIconId, ModifierId } from '../../core/battle/encounters';
import type { EventIconId } from '../../core/dungeon/events';
import type { Marker } from '../../types/dungeon';
import { FAMILY_COLOR } from '../../core/battle/upgrades';
import type { Family } from '../../core/battle/upgrades';

export type PixIconType = (props: React.SVGProps<SVGSVGElement>) => React.JSX.Element;

type PixProps = { size?: number; color?: string; className?: string };

/**
 * 픽셀 아이콘은 24px 격자(한 칸 = 2 단위)로 그려져 있다.
 * 12, 24, 36, 48px처럼 12의 배수로 써야 번지지 않는다.
 */
// 아이콘은 전투 중 매 입력마다 다시 그릴 이유가 없다
export const Pix: React.FC<PixProps & { icon: PixIconType }> = React.memo(({ icon: Icon, size = 24, color, className }) => (
  <Icon
    width={size}
    height={size}
    className={className}
    style={{ color, flexShrink: 0, display: 'block' }}
    aria-hidden="true"
  />
));

const ENEMY: Record<EnemyIconId, PixIconType> = {
  slime: Alien, goblin: Bug, skeleton: Skull,
  orc: TRex, knight: Sword, gargoyle: Robot,
  apostle: Eye, golem: Wall, wraith: Moon,
  troll: Tools, warden: Shield, hunter: Target,
  slimeKing: Crown, commander: Flag, sovereign: Sparkles,
};

const EVENT: Record<EventIconId, PixIconType> = {
  spring: Potion, merchant: Backpack, altar: Hand, tablet: Notebook, dojo: TrendingUp,
  gambler: Trophy, forge: Fire, library: Bookmark, grave: Skull, mushroom: Leaf,
  mirror: ArrowsHorizontal, beggar: Coins, cage: Lock, statue: Wall, well: Loader,
  bones: Box, chest: Store, moth: Lightbulb, clock: Clock, seed: Cloud,
  painter: Map, scale: Scale, drunkard: Heart, echo: Volume, crow: Reload,
};

const MODIFIER: Record<ModifierId, PixIconType> = {
  PREVIEW_LOCK: EyeOff, HOLD_LOCK: Lock, HASTE: Zap, MIRROR: ArrowsHorizontal, ARMOR: Shield,
  STICKY: Anchor, T_ARMOR: Shield, HEX: Skull,
};

const MARKER: Record<Marker, PixIconType> = {
  MONSTER: Sword, ELITE: Skull, SHOP: Store, CAMP: Fire, EVENT: CircleQuestion,
};

const MARKER_COLOR: Record<Marker, string> = {
  MONSTER: '#ff7a6b', ELITE: '#d58bff', SHOP: '#f5c542', CAMP: '#ff9a3c', EVENT: '#b8e0ff',
};

const FAMILY_ICON: Record<Family, PixIconType> = {
  DRILL: Zap, CHRONO: Hourglass, GUARD: Shield, BERSERK: Fire, ALCHEMY: Potion,
};

export const FamilyGlyph: React.FC<PixProps & { id: Family }> = ({ id, size = 24, color, ...rest }) => (
  <Pix icon={FAMILY_ICON[id]} size={size} color={color ?? FAMILY_COLOR[id]} {...rest} />
);

export const EnemyGlyph: React.FC<PixProps & { id: EnemyIconId }> = ({ id, size = 48, ...rest }) => (
  <Pix icon={ENEMY[id]} size={size} {...rest} />
);

export const EventGlyph: React.FC<PixProps & { id: EventIconId }> = ({ id, size = 36, ...rest }) => (
  <Pix icon={EVENT[id]} size={size} {...rest} />
);

export const ModifierGlyph: React.FC<PixProps & { id: ModifierId }> = ({ id, size = 12, ...rest }) => (
  <Pix icon={MODIFIER[id]} size={size} {...rest} />
);

/** 맵 표식 아이콘. 블록 위(시설)에서는 흰색으로 쓴다. */
export const MarkerIcon: React.FC<PixProps & { marker: Marker }> = ({ marker, size = 24, color, ...rest }) => (
  <Pix icon={MARKER[marker]} size={size} color={color ?? MARKER_COLOR[marker]} {...rest} />
);
