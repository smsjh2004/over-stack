import {
  Anchor, ArrowsHorizontal, Backpack, Bell, Bookmark, Box, Bug, Cloud, Coins, Compass, Crown,
  Eye, Fire, Flag, Hand, Heart, Hourglass, Infinity as InfinityIcon, Leaf, Lightbulb, Link,
  Loader, Map, Potion, Reload, Repeat, Scale, Scissors, Shield, Skull, Sparkles, Star, Sword,
  Target, Tools, Trash, TrendingUp, Trophy, Volume, Wall, Wind, Zap, Clock,
} from 'pixelarticons/react';
import { TRINKET_ICON } from '../../core/items/trinkets';
import type { Rarity } from '../../types/dungeon';
import type { PixIconType } from './GameIcons';

/**
 * 장신구의 그림 고르기 (2026-09-25).
 *
 * 장신구마다 이름에 맞는 아이콘을 하나씩 정해 두었다. 자료 파일에는 아이콘 이름만 적혀 있고,
 * 실제 그림은 여기에서 고른다. 그래야 자료 파일이 화면 쪽을 몰라도 된다.
 */
const ICONS: Record<string, PixIconType> = {
  Anchor, ArrowsHorizontal, Backpack, Bell, Bookmark, Box, Bug, Clock, Cloud, Coins, Compass, Crown,
  Eye, Fire, Flag, Hand, Heart, Hourglass, Infinity: InfinityIcon, Leaf, Lightbulb, Link,
  Loader, Map, Potion, Reload, Repeat, Scale, Scissors, Shield, Skull, Sparkles, Star, Sword,
  Target, Tools, Trash, TrendingUp, Trophy, Volume, Wall, Wind, Zap,
};

/** 등급마다 색이 다르다. 한눈에 값어치를 알 수 있게 한다. */
export const RARITY_COLOR: Record<Rarity, string> = {
  COMMON: '#b9a98a',
  RARE: '#6fb2ef',
  EPIC: '#b884e6',
  LEGENDARY: '#f0cf4a',
};

export const trinketIcon = (id: string) => ICONS[TRINKET_ICON[id] ?? ''] ?? Sparkles;
