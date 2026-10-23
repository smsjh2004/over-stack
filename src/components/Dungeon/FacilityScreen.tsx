import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Coins, Fire, Heart, Zap } from 'pixelarticons/react';
import type { FacilityModal } from '../../types/dungeon';
import type { Language } from '../../types/game';
import { NOTHING, UNKNOWN, findEvent, outcomesOf, scaledCost } from '../../core/dungeon/events';
import type { Branch } from '../../core/dungeon/events';
import { ACTION_META, actionFor } from '../../core/dungeon/eventActions';
import type { EventActionId } from '../../core/dungeon/eventActions';
import { tx } from '../../core/i18n';
import { CAMP_HEAL, useRunStore } from '../../store/useRunStore';
import { EventGlyph, Pix } from '../common/GameIcons';
import { HpBar } from '../common/HpBar';
import { ACT_MS, EventAct } from './EventAct';
import { ShopScene } from './ShopScene';
import styles from './Dungeon.module.css';

const CampScene: React.FC<{ modal: Extract<FacilityModal, { type: 'CAMP' }>; lang: Language; onUpgrade: (modalId: string) => void }> = ({ modal, lang, onUpgrade }) => {
  const hp = useRunStore(s => s.hp);
  const maxHp = useRunStore(s => s.maxHp);
  const gold = useRunStore(s => s.gold);
  const campRest = useRunStore(s => s.campRest);
  const leaveFacility = useRunStore(s => s.leaveFacility);
  // 불면의 서약을 맺었으면 불 앞에서도 회복하지 못한다
  const noCamp = useRunStore(s => s.noCamp);
  const heal = noCamp ? 0 : CAMP_HEAL * (modal.bonus ? 2 : 1);
  return (
    <>
      <header className={styles.sceneHead}>
        <div className={`${styles.sceneArt} ${styles.sceneArtCamp}`}><Pix icon={Fire} size={72} /></div>
        <div>
          <h2 className={styles.sceneTitle}>{tx(lang, '캠프파이어', 'Campfire')}</h2>
          <p className={styles.sceneSub}>
            {tx(lang, '타닥타닥 불꽃 곁에서 숨을 고른다.', 'You catch your breath by the crackling fire.')}
            {modal.bonus && !noCamp && <b>{tx(lang, ' 지운 열이라 회복량 2배', ' Cleared column: healing doubled')}</b>}
            {noCamp && <b>{tx(lang, ' 불면의 서약 때문에 잠이 오지 않는다', ' The Sleepless Vow keeps you awake')}</b>}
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
          <span>{noCamp
            ? tx(lang, '불면의 서약 때문에 아무것도 회복하지 못한다', 'The Sleepless Vow gives you nothing')
            : tx(lang, `체력 +${heal} 회복하고 떠난다`, `Heal ${heal} HP and move on`)}</span>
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
  const act = useRunStore(s => s.act);
  const chooseEvent = useRunStore(s => s.chooseEvent);
  const leaveFacility = useRunStore(s => s.leaveFacility);
  const ev = findEvent(modal.eventId);
  const outcome = modal.outcome;
  // 고른 몸짓을 그림으로 먼저 보여준다. 그림이 끝나야 결과가 나온다.
  const [acting, setActing] = useState<EventActionId | null>(null);
  const timer = useRef<number | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const choose = (index: number) => {
    if (acting) return;
    const action = actionFor(ev.id, index);
    setActing(action);
    timer.current = window.setTimeout(() => {
      timer.current = null;
      chooseEvent(modal.id, index);
    }, ACT_MS);
  };

  return (
    <div className={styles.void}>
      {/* 어둠 속에서 새어 나오는 빛과 발치의 안개 */}
      <div className={styles.voidLight} aria-hidden="true" />
      <div className={styles.voidMist} aria-hidden="true" />

      <div className={styles.voidRow}>
        {/* 마주친 존재. 형체는 흐릿하고 눈만 보인다. 고르고 나면 그 자리에 몸짓이 펼쳐진다. */}
        {acting ? (
          <div className={styles.actStage} aria-hidden="true">
            <EventAct action={acting} />
          </div>
        ) : (
          <div className={styles.stranger} aria-hidden="true">
            <span className={styles.strangerShade} />
            <span className={styles.strangerIcon}><EventGlyph id={ev.icon} size={72} /></span>
            <span className={styles.strangerEyes}><i /><i /></span>
          </div>
        )}
        <div className={styles.voidSpeech}>
          <span className={styles.voidWho}>{acting ? ACTION_META[acting].name[lang] : ev.title[lang]}</span>
          <p className={styles.voidLine}>{acting ? ACTION_META[acting].desc[lang] : ev.body[lang]}</p>
        </div>
        <span className={styles.voidGold}><Pix icon={Coins} color="var(--gold)" /><span className="num">{gold}</span></span>
      </div>

      {!outcome && !acting && (
        <div className={styles.voidChoices}>
          {ev.choices.map((choice, i) => {
            // 고르기 전에 무엇을 얼마의 확률로 얻고 잃는지 보여준다. 수치는 지금 막의 값이다.
            // 결과를 숨긴 선택지는 "무슨 일이 일어날지 모른다"고만 적는다.
            const branches: Branch[] = choice.veiled ? [{ chance: null, parts: [UNKNOWN] }] : outcomesOf(choice, act);
            const cost = scaledCost(choice, act);
            const poor = !!cost && gold < cost;
            return (
              <button
                key={i}
                className={styles.voidChoice}
                disabled={poor}
                onClick={() => choose(i)}
              >
                <span className={styles.voidChoiceBody}>
                  <span className={styles.voidChoiceLabel}>
                    {choice.label[lang]}
                    {cost !== undefined && (
                      <em className={`${styles.voidCost} ${poor ? styles.voidCostShort : ''}`}>
                        <Pix icon={Coins} size={12} /> {tx(lang, `필요 ${cost}G`, `needs ${cost}G`)}
                      </em>
                    )}
                  </span>
                  {branches.length > 0 && (
                    <span className={styles.voidOdds}>
                      {branches.map((branch, n) => (
                        <span key={n} className={styles.voidBranch}>
                          {branch.chance !== null && (
                            <b className={`${styles.voidChance} num`}>{Math.round(branch.chance * 100)}%</b>
                          )}
                          {(branch.parts.length > 0 ? branch.parts : [NOTHING]).map((p, k) => (
                            <span key={k} className={p.good ? styles.voidGain : styles.voidLoss}>
                              {p.text[lang]}
                            </span>
                          ))}
                        </span>
                      ))}
                    </span>
                  )}
                  {poor && (
                    <span className={styles.voidShort}>{tx(lang, '골드가 모자라요', 'Not enough gold')}</span>
                  )}
                </span>
                <Pix icon={ArrowRight} />
              </button>
            );
          })}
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
            {outcome.fight
              ? tx(lang, '맞서 싸운다', 'Stand and fight')
              : tx(lang, '던전으로 돌아간다', 'Back to the dungeon')} <kbd>Enter</kbd>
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
