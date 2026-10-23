import React, { useEffect, useState } from 'react';
import { Coins, Gift, Heart, Sparkles, Zap } from 'pixelarticons/react';
import type { DungeonModal, GainItem, Rarity, RewardOption } from '../../types/dungeon';
import { TRINKET_BY_ID } from '../../core/items/trinkets';
import { setNote } from '../../core/items/sets';
import { TrinketGlyph } from '../common/ItemGlyph';
import type { Language } from '../../types/game';
import { tx } from '../../core/i18n';
import { useRunStore } from '../../store/useRunStore';
import { DrawScene } from './DrawScene';
import { baseCapForAct, countAffordable } from '../../core/battle/upgrades';
import { Pix } from '../common/GameIcons';
import { cardLabel } from '../common/roomMeta';
import { RARITY_COLOR } from '../common/itemIcons';
import { TileShape } from './TileCardView';
import styles from './Dungeon.module.css';

const REWARD_TITLES: Record<string, [string, string]> = {
  'LINE CLEAR': ['라인 클리어', 'Line clear'],
  DOUBLE: ['더블 라인 클리어', 'Double line clear'],
  TRIPLE: ['트리플 라인 클리어', 'Triple line clear'],
  TETRIS: ['테트리스 보상', 'Tetris reward'],
  'PERFECT CLEAR': ['퍼펙트 클리어 보상', 'Perfect clear reward'],
};

/** 창이 열린 직후에는 키 입력을 무시한다 */
const GAIN_INPUT_LOCK_MS = 450;

const rewardTitle = (key: string, lang: Language) => {
  const known = REWARD_TITLES[key];
  if (known) return lang === 'KR' ? known[0] : known[1];
  return key;
};

const RewardBody: React.FC<{ option: RewardOption; lang: Language }> = ({ option, lang }) => {
  switch (option.kind) {
    case 'CARD':
      return (
        <>
          <div className={styles.optionVisual}><TileShape card={option.card} cell={24} /></div>
          <div className={styles.optionTitle}>{cardLabel(option.card, lang)}</div>
          <div className={styles.optionDesc}>{tx(lang, '모은 블록에 추가', 'Add to your blocks')}</div>
        </>
      );
    case 'GOLD':
      return (
        <>
          <div className={styles.optionVisual}><Pix icon={Coins} size={48} color="var(--gold)" /></div>
          <div className={`${styles.optionTitle} num`}>{option.amount} G</div>
          <div className={styles.optionDesc}>{tx(lang, '골드 획득', 'Gain gold')}</div>
        </>
      );
    case 'TICKET':
      return (
        <>
          <div className={styles.optionVisual}><Pix icon={Zap} size={48} color="var(--accent)" /></div>
          <div className={styles.optionTitle}>{tx(lang, `무료 강화권 ${option.count}장`, `${option.count} free tickets`)}</div>
          <div className={styles.optionDesc}>{tx(lang, '강화 1회를 공짜로 해요', 'Each one pays for an upgrade')}</div>
        </>
      );
    case 'MAX_HP':
      return (
        <>
          <div className={styles.optionVisual}><Pix icon={Heart} size={48} color="var(--danger)" /></div>
          <div className={styles.optionTitle}>{tx(lang, `최대 체력 +${option.amount}`, `Max HP +${option.amount}`)}</div>
          <div className={styles.optionDesc}>{tx(lang, '현재 체력도 같이 올라요', 'Current HP rises too')}</div>
        </>
      );
  }
};

/**
 * 보상 창 (2026-10-23 개편, 하나씩 공개).
 * 받은 보상이 뒤집힌 카드로 놓였다가 차례로 열린다. 귀한 것일수록 뒤에 놓여 늦게 열리고,
 * 열리기 직전에 등급 색으로 테두리가 떨려 무엇이 나올지 예고한다.
 * Enter를 한 번 누르면 남은 카드를 모두 열고, 다시 누르면 닫는다.
 */
const RARITY_RANK: Record<Rarity, number> = { COMMON: 0, RARE: 1, EPIC: 2, LEGENDARY: 3 };
const RARITY_NAME: Record<Rarity, [string, string]> = {
  COMMON: ['일반', 'Common'], RARE: ['희귀', 'Rare'], EPIC: ['에픽', 'Epic'], LEGENDARY: ['전설', 'Legendary'],
};
/** 처음 카드가 열리기까지, 그리고 카드 사이의 간격 */
const REVEAL_FIRST_MS = 350;
const REVEAL_STEP_MS = 320;
/** 귀한 카드는 떨리는 예고를 보여 준 뒤 이만큼 더 기다렸다 연다 */
const REVEAL_PRECIOUS_MS = 700;

/** 장신구와 에픽 이상 블록은 귀한 보상이다 */
const isPrecious = (item: GainItem) =>
  item.kind === 'TRINKET' || (item.kind === 'CARD' && RARITY_RANK[item.card.rarity] >= RARITY_RANK.EPIC);

/** 공개 순서: 작은 보상 → 블록(등급순) → 장신구(등급순) */
const revealRank = (item: GainItem) => {
  if (item.kind === 'TRINKET') return 10 + RARITY_RANK[TRINKET_BY_ID[item.id]?.rarity ?? 'COMMON'];
  if (item.kind === 'CARD') return 1 + RARITY_RANK[item.card.rarity];
  return 0;
};

type Face = { visual: React.ReactNode; name: string; desc: string; color: string; label?: string };

const faceOf = (item: GainItem, lang: Language): Face | null => {
  const R = (r: Rarity) => RARITY_NAME[r][lang === 'KR' ? 0 : 1];
  switch (item.kind) {
    case 'GOLD':
      return { visual: <Pix icon={Coins} size={40} color="var(--gold)" />, name: `+${item.amount} G`, desc: tx(lang, '골드', 'Gold'), color: 'var(--gold)' };
    case 'TICKET':
      return { visual: <Pix icon={Zap} size={40} color="var(--accent)" />, name: tx(lang, `무료 강화권 x${item.count}`, `${item.count} free ticket(s)`), desc: tx(lang, '골드 없이 강화 1회', 'One upgrade without gold'), color: 'var(--accent)' };
    case 'CARD':
      return {
        visual: <TileShape card={item.card} cell={item.card.shape.startsWith('PENTA') ? 14 : 18} />,
        name: cardLabel(item.card, lang),
        desc: tx(lang, '손패에 들어갔어요', 'Added to your hand'),
        color: RARITY_COLOR[item.card.rarity],
        label: tx(lang, `${R(item.card.rarity)} 블록`, `${R(item.card.rarity)} block`),
      };
    case 'TRINKET': {
      const t = TRINKET_BY_ID[item.id];
      if (!t) return null;
      return {
        visual: <TrinketGlyph id={item.id} size={44} />,
        name: t.name[lang],
        desc: t.desc[lang],
        color: t.cursed ? 'var(--danger)' : RARITY_COLOR[t.rarity],
        label: t.cursed ? tx(lang, '저주 장신구', 'Cursed trinket') : tx(lang, `${R(t.rarity)} 장신구`, `${R(t.rarity)} trinket`),
      };
    }
    case 'HEAL':
      return { visual: <Pix icon={Heart} size={40} color="var(--hp)" />, name: tx(lang, `체력 +${item.amount}`, `+${item.amount} HP`), desc: tx(lang, '상처를 돌봤다', 'Your wounds are tended'), color: 'var(--hp)' };
    case 'MAX_HP':
      return { visual: <Pix icon={Heart} size={40} color="var(--danger)" />, name: tx(lang, `최대 체력 +${item.amount}`, `Max HP +${item.amount}`), desc: tx(lang, '현재 체력도 같이 올라요', 'Current HP rises too'), color: 'var(--danger)' };
    case 'CLEANSE':
      return { visual: <Pix icon={Sparkles} size={40} color="var(--accent)" />, name: tx(lang, '저주 정화', 'Curse cleansed'), desc: tx(lang, `저주 전투 ${item.count}번이 풀렸어요`, `${item.count} cursed fight(s) lifted`), color: 'var(--accent)' };
  }
};

/** 받은 보상을 뒤집힌 카드로 늘어놓고 하나씩 연다 */
const GainReveal: React.FC<{
  modal: Extract<DungeonModal, { type: 'GAIN' }>;
  lang: Language;
  locked: boolean;
  affordable: number;
  onClose: () => void;
  onUpgrade: () => void;
}> = ({ modal, lang, locked, affordable, onClose, onUpgrade }) => {
  const items = [...modal.items].sort((a, b) => revealRank(a) - revealRank(b));
  const total = items.length;
  const [revealed, setRevealed] = useState(0);
  const done = revealed >= total;
  const next = done ? null : items[revealed];
  const nextPrecious = next ? isPrecious(next) : false;

  // 차례로 연다. 귀한 카드는 예고를 보여 준 뒤 조금 더 기다린다.
  useEffect(() => {
    if (done) return;
    const wait = (revealed === 0 ? REVEAL_FIRST_MS : REVEAL_STEP_MS) + (nextPrecious ? REVEAL_PRECIOUS_MS : 0);
    const timer = window.setTimeout(() => setRevealed(r => Math.min(total, r + 1)), wait);
    return () => clearTimeout(timer);
  }, [revealed, done, nextPrecious, total]);

  // Enter / Space: 남은 카드를 모두 열고, 다 열렸으면 닫는다
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || locked) return;
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      if (done) onClose();
      else setRevealed(total);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [locked, done, total, onClose]);

  return (
    <div className={styles.overlay}>
      <div className={`${styles.modal} ${styles.revealModal}`} role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div className={styles.modalHead}>
          <div className={styles.modalIcon} style={{ color: 'var(--accent)' }}><Pix icon={Gift} size={36} /></div>
          <div>
            <h3 id="modal-title" className={styles.modalTitle}>{modal.title[lang]}</h3>
            <p className={styles.modalMeta}>{tx(lang, `${Math.min(revealed, total)} / ${total} 공개`, `${Math.min(revealed, total)} of ${total} revealed`)}</p>
          </div>
        </div>
        <div className={styles.revealGrid}>
          {items.map((item, i) => {
            const face = faceOf(item, lang);
            if (!face) return null;
            if (i < revealed) {
              return (
                <div key={i} className={`${styles.revealCard} ${styles.revealOpen} ${isPrecious(item) ? styles.revealPrecious : ''}`}
                  style={{ '--tone': face.color } as React.CSSProperties}>
                  <div className={styles.revealArt}>{face.visual}</div>
                  {face.label && <span className={styles.revealLabel}>{face.label}</span>}
                  <b className={styles.revealName}>{face.name}</b>
                  <span className={styles.revealDesc}>{face.desc}</span>
                </div>
              );
            }
            // 다음 차례의 귀한 카드는 등급 색으로 떨며 예고한다
            const teasing = i === revealed && isPrecious(item);
            return (
              <button key={i} type="button" className={`${styles.revealCard} ${styles.revealBack} ${teasing ? styles.revealTease : ''}`}
                style={{ '--tone': teasing ? face.color : 'var(--rose-dark)' } as React.CSSProperties}
                onClick={() => setRevealed(r => Math.max(r, i + 1))}
                aria-label={tx(lang, '보상 열기', 'Reveal reward')}>
                ?
              </button>
            );
          })}
        </div>
        <div className={styles.modalFooter}>
          {affordable > 0 && (
            <button className="btn" disabled={locked} onClick={onUpgrade}>
              <Pix icon={Zap} color="var(--accent)" /> {tx(lang, '강화하러 가기', 'Go upgrade')} <kbd>U</kbd>
            </button>
          )}
          <button className="btn btn-primary" disabled={locked} onClick={() => (done ? onClose() : setRevealed(total))}>
            {done ? tx(lang, '가져가기', 'Take it') : tx(lang, '모두 열기', 'Reveal all')} <kbd>Enter</kbd>
          </button>
        </div>
      </div>
    </div>
  );
};

export const DungeonModals: React.FC<{ lang: Language; onUpgrade: () => void }> = ({ lang, onUpgrade }) => {
  const modal: DungeonModal | undefined = useRunStore(s => s.modals[0]);
  const { chooseReward, dismissModal, pickTrinket } = useRunStore.getState();
  const owned = useRunStore(s => s.trinkets);
  const affordable = useRunStore(s => countAffordable(
    s.gold, s.levels, s.baseLevels, s.mastery,
    baseCapForAct(s.act, s.mode === 'ENDLESS'), s.mode === 'ENDLESS',
  ));

  // 보상 창이 열려 있을 때 U로 강화 창으로 넘어간다 (Enter는 GainReveal이 맡는다)
  const gainId = modal?.type === 'GAIN' ? modal.id : null;
  /**
   * 전투 승리를 Enter로 넘긴 입력이 이 창까지 닫지 않도록 잠깐 잠근다.
   * 버튼에 자동 초점을 주면 키 반복이 버튼을 눌러 버리므로 초점도 주지 않는다.
   */
  const [locked, setLocked] = useState(true);
  const [prevGainId, setPrevGainId] = useState(gainId);
  if (gainId !== prevGainId) {
    setPrevGainId(gainId);
    setLocked(gainId !== null);
  }
  useEffect(() => {
    if (!gainId || !locked) return;
    const unlock = window.setTimeout(() => setLocked(false), GAIN_INPUT_LOCK_MS);
    return () => clearTimeout(unlock);
  }, [gainId, locked]);

  useEffect(() => {
    if (!gainId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || locked) return;
      const k = e.code || `Key${e.key.toUpperCase()}`;
      if (k === 'KeyU' && affordable > 0) {
        dismissModal(gainId);
        onUpgrade();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [gainId, locked, dismissModal, affordable, onUpgrade]);

  if (!modal) return null;

  // 던전 라인 클리어 보상은 따로 만든 뽑기 화면을 쓴다
  if (modal.type === 'DRAW') return <DrawScene modal={modal} lang={lang} />;

  if (modal.type === 'GAIN') {
    return (
      <GainReveal
        key={modal.id}
        modal={modal}
        lang={lang}
        locked={locked}
        affordable={affordable}
        onClose={() => dismissModal(modal.id)}
        onUpgrade={() => { dismissModal(modal.id); onUpgrade(); }}
      />
    );
  }

  // 시작 특전에서 받는 장신구는 셋 중에서 고른다. 효과를 보고 정한다.
  if (modal.type === 'PICK_TRINKET') {
    return (
      <div className={styles.overlay}>
        <div className={styles.modal} role="dialog" aria-modal="true" aria-labelledby="modal-title">
          <div className={styles.modalHead}>
            <div className={styles.modalIcon} style={{ color: 'var(--gold)' }}><Pix icon={Gift} size={36} /></div>
            <div>
              <h3 id="modal-title" className={styles.modalTitle}>{tx(lang, '장신구를 고르세요', 'Choose a trinket')}</h3>
              <p className={styles.modalMeta}>
                {modal.total > 1
                  ? tx(lang, `효과를 보고 하나를 고르세요 (${modal.total - modal.left + 1} / ${modal.total})`,
                    `Pick one (${modal.total - modal.left + 1} of ${modal.total})`)
                  : tx(lang, '효과를 보고 하나를 고르세요.', 'Pick one.')}
              </p>
            </div>
          </div>
          <div className={styles.options}>
            {modal.ids.map((id, i) => {
              const trinket = TRINKET_BY_ID[id];
              if (!trinket) return null;
              return (
                <button key={id} className={styles.option} onClick={() => pickTrinket(modal.id, i)}
                  style={{ boxShadow: `inset 0 0 0 var(--px) ${trinket.cursed ? 'var(--danger)' : RARITY_COLOR[trinket.rarity]}` }}>
                  <div className={styles.optionVisual}><TrinketGlyph id={id} size={48} /></div>
                  {/* 등급을 색과 글로 보여 줘 무엇이 귀한지 바로 알게 한다 */}
                  <div className={styles.optionDesc} style={{ color: trinket.cursed ? 'var(--danger)' : RARITY_COLOR[trinket.rarity] }}>
                    {trinket.cursed ? tx(lang, '저주', 'Cursed') : RARITY_NAME[trinket.rarity][lang === 'KR' ? 0 : 1]}
                  </div>
                  <div className={styles.optionTitle}>{trinket.name[lang]}</div>
                  <div className={styles.optionDesc}>{trinket.desc[lang]}</div>
                  {setNote(id, owned, lang) && (
                    <div className={styles.optionDesc} style={{ color: 'var(--accent)' }}>{setNote(id, owned, lang)}</div>
                  )}
                  {trinket.cursed && (
                    <div className={styles.optionDesc} style={{ color: 'var(--danger)' }}>
                      {tx(lang, '대가가 따른다', 'It takes its due')}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  if (modal.type === 'REWARD') {
    return (
      <div className={styles.overlay}>
        <div className={styles.modal} role="dialog" aria-modal="true" aria-labelledby="modal-title">
          <div className={styles.modalHead}>
            <div className={styles.modalIcon} style={{ color: 'var(--accent)' }}><Pix icon={Gift} size={36} /></div>
            <div>
              <h3 id="modal-title" className={styles.modalTitle}>{rewardTitle(modal.title, lang)}</h3>
              <p className={styles.modalMeta}>{tx(lang, '하나를 골라 가져가세요.', 'Pick one to keep.')}</p>
            </div>
          </div>
          <div className={styles.options}>
            {modal.options.map((option, i) => (
              <button key={i} className={styles.option} onClick={() => chooseReward(modal.id, i)}>
                <RewardBody option={option} lang={lang} />
              </button>
            ))}
          </div>
          <div className={styles.modalFooter}>
            <button className="btn btn-ghost" onClick={() => chooseReward(modal.id, -1)}>{tx(lang, '건너뛰기', 'Skip')}</button>
          </div>
        </div>
      </div>
    );
  }

  // 상점·캠프·이벤트는 FacilityScreen에서 그린다
  return null;
};
