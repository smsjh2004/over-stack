import React, { useMemo } from 'react';
import type { Rarity, TileCard } from '../../types/dungeon';
import type { Language } from '../../types/game';
import { SHAPES, rotateCells, shapeSize } from '../../core/dungeon/shapes';
import { cardLabel } from '../common/roomMeta';
import styles from './Dungeon.module.css';

const RARITY_COLOR: Record<Rarity, string | null> = {
  COMMON: null,
  RARE: 'var(--info)',
  EPIC: 'var(--void)',
  LEGENDARY: 'var(--gold)',
};

export const TileShape: React.FC<{ card: TileCard; rotation?: number; cell?: number }> = ({ card, rotation = 0, cell = 20 }) => {
  const cells = useMemo(() => rotateCells(SHAPES[card.shape].cells, rotation), [card.shape, rotation]);
  const { w, h } = shapeSize(cells);
  const gap = 3;
  return (
    <div className={styles.shape} style={{ width: w * (cell + gap) - gap, height: h * (cell + gap) - gap }}>
      {cells.map((p, i) => {
        return (
          <div
            key={i}
            className={styles.shapeCell}
            style={{
              left: p.x * (cell + gap),
              top: p.y * (cell + gap),
              width: cell,
              height: cell,
              backgroundColor: SHAPES[card.shape].color,
            }}
          >
          </div>
        );
      })}
    </div>
  );
};

export const TileCardView: React.FC<{
  card: TileCard;
  lang: Language;
  selected?: boolean;
  rotation?: number;
  hotkey?: string;
  /** 같은 블록 개수 (2개 이상일 때 표시) */
  count?: number;
  onClick?: () => void;
}> = ({ card, lang, selected, rotation = 0, hotkey, count = 1, onClick }) => {
  const rarity = RARITY_COLOR[card.rarity];
  return (
    <button className={`${styles.card} ${selected ? styles.cardSelected : ''}`} onClick={onClick} aria-pressed={selected}>
      {hotkey && <kbd className={styles.hotkey}>{hotkey}</kbd>}
      {count > 1 && <span className={`${styles.stackCount} num`}>x{count}</span>}
      {rarity && <span className={styles.rarity} style={{ background: rarity }} title={card.rarity} />}
      <div className={styles.cardVisual}>
        <TileShape card={card} rotation={selected ? rotation : 0} />
      </div>
      <div className={styles.cardName}>{cardLabel(card, lang)}</div>
    </button>
  );
};
