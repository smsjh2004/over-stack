import React, { useEffect, useState } from 'react';
import { Coins, Gift, Heart, Zap } from 'pixelarticons/react';
import type { DungeonModal, GainItem, RewardOption } from '../../types/dungeon';
import { TRINKET_BY_ID } from '../../core/items/trinkets';
import { TrinketGlyph } from '../common/ItemGlyph';
import type { Language } from '../../types/game';
import { tx } from '../../core/i18n';
import { useRunStore } from '../../store/useRunStore';
import { DrawScene } from './DrawScene';
import { baseCapForAct, countAffordable } from '../../core/battle/upgrades';
import { Pix } from '../common/GameIcons';
import { cardLabel } from '../common/roomMeta';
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

const GainBody: React.FC<{ item: GainItem; lang: Language }> = ({ item, lang }) => {
  switch (item.kind) {
    case 'CARD':
      return (
        <>
          <div className={styles.optionVisual}><TileShape card={item.card} cell={item.card.shape.startsWith('PENTA') ? 18 : 24} /></div>
          <div className={styles.optionTitle}>{cardLabel(item.card, lang)}</div>
          <div className={styles.optionDesc}>{tx(lang, '새 블록 획득, 바로 사용 가능', 'New block, ready to use')}</div>
        </>
      );
    case 'GOLD':
      return (
        <>
          <div className={styles.optionVisual}><Pix icon={Coins} size={48} color="var(--gold)" /></div>
          <div className={`${styles.optionTitle} num`}>+{item.amount} G</div>
          <div className={styles.optionDesc}>{tx(lang, '골드 획득', 'Gold')}</div>
        </>
      );
    case 'TICKET':
      return (
        <>
          <div className={styles.optionVisual}><Pix icon={Zap} size={48} color="var(--accent)" /></div>
          <div className={styles.optionTitle}>{tx(lang, `무료 강화권 x${item.count}`, `${item.count} free upgrade ticket(s)`)}</div>
          <div className={styles.optionDesc}>{tx(lang, '골드 없이 강화 1회', 'One upgrade without gold')}</div>
        </>
      );
    case 'TRINKET': {
      const trinket = TRINKET_BY_ID[item.id];
      if (!trinket) return null;
      return (
        <>
          <div className={styles.optionVisual}><TrinketGlyph id={item.id} size={48} /></div>
          <div className={styles.optionTitle}>{trinket.name[lang]}</div>
          <div className={styles.optionDesc}>{trinket.desc[lang]}</div>
        </>
      );
    }
  }
};

export const DungeonModals: React.FC<{ lang: Language; onUpgrade: () => void }> = ({ lang, onUpgrade }) => {
  const modal: DungeonModal | undefined = useRunStore(s => s.modals[0]);
  const { chooseReward, dismissModal, pickTrinket } = useRunStore.getState();
  const affordable = useRunStore(s => countAffordable(
    s.gold, s.levels, s.baseLevels, s.mastery,
    baseCapForAct(s.act, s.mode === 'ENDLESS'), s.mode === 'ENDLESS',
  ));

  // 획득 알림은 Enter / Space로도 닫는다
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
        return;
      }
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      dismissModal(gainId);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [gainId, locked, dismissModal, affordable, onUpgrade]);

  if (!modal) return null;

  // 던전 라인 클리어 보상은 따로 만든 뽑기 화면을 쓴다
  if (modal.type === 'DRAW') return <DrawScene modal={modal} lang={lang} />;

  if (modal.type === 'GAIN') {
    return (
      <div className={styles.overlay}>
        <div className={styles.modal} role="dialog" aria-modal="true" aria-labelledby="modal-title">
          <div className={styles.modalHead}>
            <div className={styles.modalIcon} style={{ color: 'var(--accent)' }}><Pix icon={Gift} size={36} /></div>
            <div>
              <h3 id="modal-title" className={styles.modalTitle}>{modal.title[lang]}</h3>
              <p className={styles.modalMeta}>{tx(lang, '보상을 받았어요.', 'You received rewards.')}</p>
            </div>
          </div>
          <div className={styles.gainList}>
            {modal.items.map((item, i) => (
              <div key={i} className={`${styles.option} ${styles.gainItem}`}>
                <GainBody item={item} lang={lang} />
              </div>
            ))}
          </div>
          {affordable > 0 && (
            <p className={styles.gainNudge}>
              <Pix icon={Zap} size={12} color="var(--accent)" />
              {tx(lang, `지금 골드로 고를 수 있는 강화가 ${affordable}종 있어요. 강화할수록 전투 데미지가 크게 늘어요.`, `${affordable} upgrade option(s) are affordable now. Upgrades are where your damage comes from.`)}
            </p>
          )}
          <div className={styles.modalFooter}>
            {affordable > 0 && (
              <button className="btn" disabled={locked} onClick={() => { dismissModal(modal.id); onUpgrade(); }}>
                <Pix icon={Zap} color="var(--accent)" /> {tx(lang, '강화하러 가기', 'Go upgrade')} <kbd>U</kbd>
              </button>
            )}
            <button className="btn btn-primary" onClick={() => dismissModal(modal.id)} disabled={locked}>
              {tx(lang, '확인', 'OK')} <kbd>Enter</kbd>
            </button>
          </div>
        </div>
      </div>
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
                <button key={id} className={styles.option} onClick={() => pickTrinket(modal.id, i)}>
                  <div className={styles.optionVisual}><TrinketGlyph id={id} size={48} /></div>
                  <div className={styles.optionTitle}>{trinket.name[lang]}</div>
                  <div className={styles.optionDesc}>{trinket.desc[lang]}</div>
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
