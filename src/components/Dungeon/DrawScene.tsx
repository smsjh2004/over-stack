import React, { useEffect, useState } from 'react';
import { Coins, Zap } from 'pixelarticons/react';
import { useRunStore } from '../../store/useRunStore';
import type { DungeonModal } from '../../types/dungeon';
import { tx } from '../../core/i18n';
import type { Language } from '../../types/game';
import { cardDesc, cardName, cardRarity, tierOdds } from '../../core/dungeon/lineReward';
import type { DrawCard } from '../../core/dungeon/lineReward';
import { Pix } from '../common/GameIcons';
import { TrinketGlyph } from '../common/ItemGlyph';
import { RARITY_COLOR } from '../common/itemIcons';
import { TileShape } from './TileCardView';
import { playSound } from '../../core/audio';
import styles from './Dungeon.module.css';

type Modal = Extract<DungeonModal, { type: 'DRAW' }>;

/** 고른 상자가 열리고 내용을 보여주는 시간 */
const REVEAL_MS = 1500;

/** 카드 앞면 그림 */
const CardArt: React.FC<{ card: DrawCard }> = ({ card }) => {
  if (card.kind === 'TRINKET' && card.itemId) return <TrinketGlyph id={card.itemId} size={48} />;
  if (card.kind === 'TICKET') return <Pix icon={Zap} size={48} color="var(--accent)" />;
  return <Pix icon={Coins} size={48} color="var(--gold)" />;
};

const KIND_LABEL: Record<DrawCard['kind'], [string, string]> = {
  GOLD: ['골드', 'Gold'],
  TICKET: ['강화권', 'Ticket'],
  TRINKET: ['장신구', 'Trinket'],
};

/**
 * 던전 라인 클리어 보상 뽑기 (2026-09-29 개편).
 *
 * 상자 세 개가 엎어진 채로 놓인다. 안에 무엇이 들었는지는 고르기 전까지 알 수 없다.
 * 하나를 고르면 그 상자만 열리고, 잠깐 내용을 보여준 뒤 다음 판으로 넘어간다.
 * 상자마다 블록이 하나씩 같이 들어 있다.
 */
export const DrawScene: React.FC<{ modal: Modal; lang: Language }> = ({ modal, lang }) => {
  const chooseDraw = useRunStore(s => s.chooseDraw);
  // 고른 상자 자리. 정해지면 그 상자만 열린다.
  const [taken, setTaken] = useState<number | null>(null);
  const round = modal.total - modal.left;

  // 새 판이 깔리면 다시 전부 엎어 둔다
  const [prevRound, setPrevRound] = useState(round);
  if (round !== prevRound) {
    setPrevRound(round);
    setTaken(null);
  }

  // 내용을 보여준 뒤 스토어에 알린다
  useEffect(() => {
    if (taken === null) return;
    const timer = window.setTimeout(() => chooseDraw(modal.id, taken), REVEAL_MS);
    return () => clearTimeout(timer);
  }, [taken, chooseDraw, modal.id]);

  const pick = (index: number) => {
    if (taken !== null) return;
    playSound('boxopen');
    setTaken(index);
  };

  const [t1, t2, t3] = tierOdds(modal.lines);

  return (
    <div className={styles.overlay}>
      <div className={`${styles.modal} ${styles.drawModal}`} role="dialog" aria-modal="true" aria-labelledby="draw-title">
        <div className={styles.drawHead}>
          <h3 id="draw-title" className={styles.drawTitle}>
            {tx(lang, '던전 라인 클리어 보상', 'Line Clear Reward')}
          </h3>
          <p className={styles.drawMeta}>
            {taken === null
              ? tx(lang,
                `${modal.lines}줄을 지웠어요. 상자를 하나 고르세요 (뽑기 ${round + 1} / ${modal.total}회)`,
                `${modal.lines} line(s) cleared. Pick a box (draw ${round + 1} of ${modal.total})`)
              : tx(lang, '상자를 열었어요', 'The box opens')}
          </p>
          <div
            className={styles.drawOdds}
            style={{ '--o1': t1, '--o2': t2, '--o3': t3 } as React.CSSProperties}
            aria-hidden="true"
          >
            <span className={styles.drawOdd1} />
            <span className={styles.drawOdd2} />
            <span className={styles.drawOdd3} />
          </div>
          <div className={styles.drawLegend}>
            <span><i className={styles.drawOdd1} />{tx(lang, '1등급', 'Tier 1')} {Math.round(t1 * 100)}%</span>
            <span><i className={styles.drawOdd2} />{tx(lang, '2등급', 'Tier 2')} {Math.round(t2 * 100)}%</span>
            <span><i className={styles.drawOdd3} />{tx(lang, '3등급', 'Tier 3')} {Math.round(t3 * 100)}%</span>
          </div>
        </div>

        <div className={styles.drawCards}>
          {modal.cards.map((card, i) => {
            const rarity = cardRarity(card);
            const open = taken === i;
            const isGone = taken !== null && taken !== i;
            return (
              <button
                key={`${round}-${i}`}
                className={`${styles.drawCard} ${open ? `${styles.drawOpen} ${styles.drawTaken}` : ''} ${isGone ? styles.drawGone : ''}`}
                style={{ '--rare': RARITY_COLOR[rarity] } as React.CSSProperties}
                onClick={() => pick(i)}
                disabled={taken !== null}
                aria-label={tx(lang, `${i + 1}번 상자`, `Box ${i + 1}`)}
              >
                <span className={styles.drawBack} aria-hidden="true">
                  <span className={styles.drawMark}>?</span>
                </span>
                <span className={styles.drawFace}>
                  <span className={`${styles.drawTier} ${styles[`drawTier${card.tier}`]}`}>
                    {tx(lang, `${card.tier}등급`, `Tier ${card.tier}`)}
                  </span>
                  <span className={styles.drawArt}><CardArt card={card} /></span>
                  <b className={styles.drawName}>{cardName(card, lang)}</b>
                  <span className={styles.drawKind}>{lang === 'KR' ? KIND_LABEL[card.kind][0] : KIND_LABEL[card.kind][1]}</span>
                  <span className={styles.drawDesc}>{cardDesc(card, lang)}</span>
                  {/* 상자마다 블록이 하나씩 같이 들어 있다 */}
                  {card.block && (
                    <span className={styles.drawBlock}>
                      <TileShape card={card.block} cell={11} />
                      <em>{tx(lang, '블록도 같이', 'Block included')}</em>
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
