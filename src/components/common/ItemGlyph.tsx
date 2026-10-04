import React from 'react';
import { TRINKET_BY_ID } from '../../core/items/trinkets';
import { Pix } from './GameIcons';
import { RARITY_COLOR, trinketIcon } from './itemIcons';

/** 장신구 하나를 그린다. 등급에 따라 색이 다르다. */
export const TrinketGlyph: React.FC<{ id: string; size?: number }> = ({ id, size = 24 }) => {
  const trinket = TRINKET_BY_ID[id];
  return <Pix icon={trinketIcon(id)} size={size} color={RARITY_COLOR[trinket?.rarity ?? 'COMMON']} />;
};
