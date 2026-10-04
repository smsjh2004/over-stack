import React from 'react';
import type { Rarity } from '../../types/dungeon';
import { RARITY_COLOR } from './itemIcons';
import styles from './ItemTip.module.css';

/** 툴팁이 붙는 방향 */
export type TipSide = 'up' | 'down' | 'left' | 'right';

const RARITY_NAME: Record<Rarity, [string, string]> = {
  COMMON: ['일반', 'Common'],
  RARE: ['희귀', 'Rare'],
  EPIC: ['에픽', 'Epic'],
  LEGENDARY: ['전설', 'Legendary'],
};

type Props = {
  name: string;
  desc: string;
  rarity?: Rarity;
  lang: 'KR' | 'EN';
  /** 설명 아래에 붙는 한 줄 (쓸 수 없는 이유 등) */
  note?: string;
  /** 단축키 안내 */
  hotkey?: string;
  /** 저주받은 물건이면 빨갛게 */
  cursed?: boolean;
  side?: TipSide;
  children: React.ReactNode;
};

/**
 * 장신구 위에 마우스를 올리면 이름과 효과를 보여준다.
 * 감싸는 상자 안에 설명을 숨겨 두고 :hover에서 꺼낸다.
 */
export const ItemTip: React.FC<Props> = ({
  name, desc, rarity, lang, note, hotkey, cursed, side = 'down', children,
}) => (
  <span className={styles.wrap}>
    {children}
    <span className={`${styles.tip} ${styles[side]}`} role="tooltip">
      <span className={styles.head}>
        <b className={styles.name}>{name}</b>
        {rarity && (
          <span className={styles.rarity} style={{ color: RARITY_COLOR[rarity] }}>
            {lang === 'KR' ? RARITY_NAME[rarity][0] : RARITY_NAME[rarity][1]}
          </span>
        )}
      </span>
      <span className={`${styles.desc} ${cursed ? styles.cursed : ''}`}>{desc}</span>
      {note && <span className={styles.note}>{note}</span>}
      {hotkey && <span className={styles.hotkey}>{hotkey}</span>}
    </span>
  </span>
);
