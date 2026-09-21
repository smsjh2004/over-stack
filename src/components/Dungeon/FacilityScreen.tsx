import React from 'react';
import { ArrowLeft, ArrowRight, Coins, Fire, Heart, Store, Zap } from 'pixelarticons/react';
import type { FacilityModal, ShopItemId } from '../../types/dungeon';
import type { Language } from '../../types/game';
import { findEvent } from '../../core/dungeon/events';
import { tx } from '../../core/i18n';
import { CAMP_HEAL, SHOP_HEAL, shopPrice, useRunStore } from '../../store/useRunStore';
import { EventGlyph, Pix } from '../common/GameIcons';
import { HpBar } from '../common/HpBar';
import { TileShape } from './TileCardView';
import styles from './Dungeon.module.css';

const SHOP_ITEMS: { id: ShopItemId; name: [string, string]; desc: [string, string] }[] = [
  { id: 'HEAL', name: ['회복약', 'Potion'], desc: [`체력 +${SHOP_HEAL}`, `+${SHOP_HEAL} HP`] },
  { id: 'RARE_CARD', name: ['조각 블록', 'Small block'], desc: ['모은 블록에 추가', 'Add to your blocks'] },
  { id: 'BIG_CARD', name: ['대형 블록', 'Large block'], desc: ['모은 블록에 추가', 'Add to your blocks'] },
];

const ShopScene: React.FC<{ modal: Extract<FacilityModal, { type: 'SHOP' }>; lang: Language }> = ({ modal, lang }) => {
  const gold = useRunStore(s => s.gold);
  const hp = useRunStore(s => s.hp);
  const maxHp = useRunStore(s => s.maxHp);
  const buyShopItem = useRunStore(s => s.buyShopItem);
  const leaveFacility = useRunStore(s => s.leaveFacility);
  return (
    <>
      <header className={styles.sceneHead}>
        <div className={`${styles.sceneArt} ${styles.sceneArtShop}`}><Pix icon={Store} size={72} /></div>
        <div>
          <h2 className={styles.sceneTitle}>{tx(lang, '떠돌이 상점', 'Wandering Shop')}</h2>
          <p className={styles.sceneSub}>
            {tx(lang, '먼지 쌓인 선반에 물건이 놓여 있다.', 'Dusty shelves hold a few wares.')}
            {modal.discount && <b>{tx(lang, ' 공명 할인 30% 적용 중', ' Resonance discount 30%')}</b>}
          </p>
        </div>
        <span className={styles.sceneGold}><Pix icon={Coins} color="var(--gold)" /><span className="num">{gold}</span></span>
      </header>

      <div className={styles.shelf}>
        {SHOP_ITEMS.map(item => {
          const price = shopPrice(item.id, modal.discount);
          const bought = modal.bought.includes(item.id);
          const card = item.id === 'RARE_CARD' ? modal.card : item.id === 'BIG_CARD' ? modal.bigCard : null;
          return (
            <button
              key={item.id}
              className={styles.option}
              disabled={bought || gold < price || (item.id === 'HEAL' && hp >= maxHp)}
              onClick={() => buyShopItem(modal.id, item.id)}
            >
              <div className={styles.optionVisual}>
                {card && <TileShape card={card} cell={item.id === 'BIG_CARD' ? 18 : 24} />}
                {item.id === 'HEAL' && <Pix icon={Heart} size={48} color="var(--danger)" />}
              </div>
              <div className={styles.optionTitle}>{lang === 'KR' ? item.name[0] : item.name[1]}</div>
              <div className={styles.optionDesc}>{lang === 'KR' ? item.desc[0] : item.desc[1]}</div>
              <div className={`${styles.price} num`}>
                {bought ? tx(lang, '구매함', 'Bought') : `${price}G`}
              </div>
            </button>
          );
        })}
      </div>

      <footer className={styles.sceneFoot}>
        <button className="btn btn-primary btn-lg" onClick={() => leaveFacility(modal.id)}>
          <Pix icon={ArrowLeft} /> {modal.endsTurn ? tx(lang, '나가기 (턴 종료)', 'Leave (ends turn)') : tx(lang, '던전으로 돌아가기', 'Back to the dungeon')}
        </button>
      </footer>
    </>
  );
};

const CampScene: React.FC<{ modal: Extract<FacilityModal, { type: 'CAMP' }>; lang: Language; onUpgrade: (modalId: string) => void }> = ({ modal, lang, onUpgrade }) => {
  const hp = useRunStore(s => s.hp);
  const maxHp = useRunStore(s => s.maxHp);
  const gold = useRunStore(s => s.gold);
  const campRest = useRunStore(s => s.campRest);
  const leaveFacility = useRunStore(s => s.leaveFacility);
  const heal = CAMP_HEAL * (modal.bonus ? 2 : 1);
  return (
    <>
      <header className={styles.sceneHead}>
        <div className={`${styles.sceneArt} ${styles.sceneArtCamp}`}><Pix icon={Fire} size={72} /></div>
        <div>
          <h2 className={styles.sceneTitle}>{tx(lang, '캠프파이어', 'Campfire')}</h2>
          <p className={styles.sceneSub}>
            {tx(lang, '타닥타닥 불꽃 곁에서 숨을 고른다.', 'You catch your breath by the crackling fire.')}
            {modal.bonus && <b>{tx(lang, ' 공명한 열이라 회복량 2배', ' Resonated column: healing doubled')}</b>}
          </p>
        </div>
        <span className={styles.sceneGold}><Pix icon={Coins} color="var(--gold)" /><span className="num">{gold}</span></span>
      </header>

      <div className={styles.campHp}>
        <HpBar hp={hp} max={maxHp} label={<><Pix icon={Heart} size={12} color="var(--danger)" /> HP</>} />
      </div>

      <div className={styles.campActions}>
        <button className={styles.campAction} onClick={() => campRest(modal.id)}>
          <Pix icon={Heart} size={48} color="var(--hp)" />
          <b>{tx(lang, '휴식하기', 'Rest')}</b>
          <span>{tx(lang, `체력 +${heal} 회복하고 떠난다`, `Heal ${heal} HP and move on`)}</span>
        </button>
        <button className={styles.campAction} onClick={() => onUpgrade(modal.id)}>
          <Pix icon={Zap} size={48} color="var(--accent)" />
          <b>{tx(lang, '블록 강화', 'Upgrade blocks')}</b>
          <span>{tx(lang, '골드로 블록과 기본 데미지를 강화한다. 강화를 마치면 캠프를 떠난다', 'Spend gold on upgrades, then leave the camp')}</span>
        </button>
      </div>

      <footer className={styles.sceneFoot}>
        <button className="btn btn-ghost" onClick={() => leaveFacility(modal.id)}>
          <Pix icon={ArrowLeft} /> {tx(lang, '쉬지 않고 떠나기', 'Leave without resting')}
        </button>
      </footer>
    </>
  );
};

/**
 * 이벤트는 어둠 속에서 누군가와 마주치는 장면으로 보여준다.
 * 고르고 나면 바로 나가지 않는다. 무슨 일이 일어났는지 보여준 다음 던전으로 돌아간다.
 */
const EventScene: React.FC<{ modal: Extract<FacilityModal, { type: 'EVENT' }>; lang: Language }> = ({ modal, lang }) => {
  const gold = useRunStore(s => s.gold);
  const chooseEvent = useRunStore(s => s.chooseEvent);
  const leaveFacility = useRunStore(s => s.leaveFacility);
  const ev = findEvent(modal.eventId);
  const outcome = modal.outcome;
  return (
    <div className={styles.void}>
      {/* 어둠 속에서 새어 나오는 빛과 발치의 안개 */}
      <div className={styles.voidLight} aria-hidden="true" />
      <div className={styles.voidMist} aria-hidden="true" />

      <div className={styles.voidRow}>
        {/* 마주친 존재. 형체는 흐릿하고 눈만 보인다. */}
        <div className={styles.stranger} aria-hidden="true">
          <span className={styles.strangerShade} />
          <span className={styles.strangerIcon}><EventGlyph id={ev.icon} size={48} /></span>
          <span className={styles.strangerEyes}><i /><i /></span>
        </div>
        <div className={styles.voidSpeech}>
          <span className={styles.voidWho}>{ev.title[lang]}</span>
          <p className={styles.voidLine}>{ev.body[lang]}</p>
        </div>
        <span className={styles.voidGold}><Pix icon={Coins} color="var(--gold)" /><span className="num">{gold}</span></span>
      </div>

      {!outcome && (
        <div className={styles.voidChoices}>
          {ev.choices.map((choice, i) => (
            <button
              key={i}
              className={styles.voidChoice}
              disabled={!!choice.cost && gold < choice.cost}
              onClick={() => chooseEvent(modal.id, i)}
            >
              {choice.label[lang]}
              <Pix icon={ArrowRight} />
            </button>
          ))}
        </div>
      )}

      {outcome && (
        <div className={`${styles.outcome} ${outcome.good ? '' : styles.outcomeBad}`} role="status">
          <p className={styles.outcomeText}>{outcome.text[lang]}</p>
          <ul className={styles.outcomeList}>
            {outcome.changes.map((row, i) => (
              <li key={i} className={row.good ? styles.outcomeGood : styles.outcomeLoss}>{row.text[lang]}</li>
            ))}
          </ul>
          <button className="btn btn-primary" onClick={() => leaveFacility(modal.id)} autoFocus>
            {tx(lang, '던전으로 돌아간다', 'Back to the dungeon')} <kbd>Enter</kbd>
          </button>
        </div>
      )}
    </div>
  );
};

/** 상점·캠프·이벤트는 모달 대신 던전 화면을 대신하는 별도 화면에서 진행한다. */
export const FacilityScreen: React.FC<{ modal: FacilityModal; lang: Language; onUpgrade: (modalId: string) => void }> = ({ modal, lang, onUpgrade }) => (
  <section key={modal.id} className={`${styles.scene} ${styles[`scene${modal.type}`]}`} aria-label={modal.type}>
    {modal.type === 'SHOP' && <ShopScene modal={modal} lang={lang} />}
    {modal.type === 'CAMP' && <CampScene modal={modal} lang={lang} onUpgrade={onUpgrade} />}
    {modal.type === 'EVENT' && <EventScene modal={modal} lang={lang} />}
  </section>
);
