import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Castle, ChevronDown, Coins, Gear, Heart, Logout, Notes, Reload, User, WarningDiamond, Zap } from 'pixelarticons/react';
import { useGameStore } from '../../store/useGameStore';
import { actLabel, useRunStore } from '../../store/useRunStore';
import type { LogTone } from '../../store/useRunStore';
import { getPlacementCells, touchesGate } from '../../core/dungeon/rules';
import { baseCapForAct, cheapestUpgrade, countAffordable, recommendedLevelForAct, totalUpgradeLevel } from '../../core/battle/upgrades';
import { enrageMsForAct } from '../../core/battle/encounters';
import type { PlacementError } from '../../core/dungeon/rules';
import type { Language } from '../../types/game';
import { tx } from '../../core/i18n';
import { TIPS } from '../../core/tips';
import { TRINKET_BY_ID } from '../../core/items/trinkets';
import { setNote } from '../../core/items/sets';
import { TrinketGlyph } from '../common/ItemGlyph';
import { ItemTip } from '../common/ItemTip';

/** 고립 연출: 정적 1초, 문구가 떠오르고, 그다음 결과 화면으로 넘어간다 */
const STRAND_SILENCE_MS = 1000;
const STRAND_HOLD_MS = 2600;

/** 막 안내가 화면에 머무는 시간 */
const ACT_INTRO_MS = 2000;

/**
 * 새 막에 들어서면 막 이름을 크게 띄운다.
 * 어둠에서 떠올랐다가 다시 어둠으로 가라앉는다.
 */
const ActIntro: React.FC<{ act: number; lang: Language }> = ({ act, lang }) => {
  const endless = useRunStore(s => s.mode === 'ENDLESS');
  const clearActIntro = useRunStore(s => s.clearActIntro);
  useEffect(() => {
    const timer = window.setTimeout(() => clearActIntro(), ACT_INTRO_MS);
    return () => clearTimeout(timer);
  }, [clearActIntro]);
  return (
    <div className={styles.actIntro} role="status">
      <div className={styles.actIntroBody}>
        <b className={styles.actIntroNum}>{actLabel(act, lang)}</b>
        <span className={styles.actIntroLine}>
          {endless && act > 5
            ? tx(lang, '적이 한 단계 더 세졌다', 'The foes grow stronger')
            : tx(lang, '더 깊은 곳으로 내려간다', 'You descend deeper')}
        </span>
      </div>
    </div>
  );
};

/**
 * 블록이 다 떨어져 더 나아갈 수 없을 때 화면을 덮는다.
 * 곧바로 결과를 들이밀지 않고, 잠깐 아무 일도 일어나지 않는 시간을 둔다.
 */
const StrandedVeil: React.FC<{ lang: Language }> = ({ lang }) => {
  const endStrandedRun = useRunStore(s => s.endStrandedRun);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const a = window.setTimeout(() => setShown(true), STRAND_SILENCE_MS);
    const b = window.setTimeout(() => endStrandedRun(), STRAND_SILENCE_MS + STRAND_HOLD_MS);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [endStrandedRun]);
  return (
    <div className={styles.strandVeil} role="alert">
      {shown && (
        <div className={styles.strandBody}>
          <b className={styles.strandTitle}>{tx(lang, '고립되었다', 'Stranded')}</b>
          <p className={styles.strandLine}>{tx(lang, '더 이상 탐험을 진행할 수 없다.', 'You cannot go any further.')}</p>
        </div>
      )}
    </div>
  );
};
import { HpBar } from '../common/HpBar';
import { MarkerIcon, Pix } from '../common/GameIcons';
import { MARKER_META } from '../common/roomMeta';
import type { Marker, TileCard } from '../../types/dungeon';
import { DungeonMap } from './DungeonMap';
import type { MapMode } from './DungeonMap';
import { DungeonModals } from './DungeonModals';
import { TileCardView } from './TileCardView';
import { UpgradeModal } from './UpgradeModal';
import { InfoModal } from './InfoModal';
import { HelpModal } from './HelpModal';
import { FacilityScreen } from './FacilityScreen';
import { isFacilityModal } from '../../types/dungeon';
import { playSound } from '../../core/audio';
import styles from './Dungeon.module.css';

const TONE_CLASS: Record<LogTone, string> = { info: '', good: styles.logGood, bad: styles.logBad, gold: styles.logGold };

const Hint: React.FC<{ keys: string[]; label: string }> = ({ keys, label }) => (
  <span className={styles.hintItem}>
    {keys.map(k => <kbd key={k}>{k}</kbd>)}
    {label}
  </span>
);

export const DungeonScreen: React.FC = () => {
  const lang = useGameStore(s => s.settings.language);
  const openSettings = useGameStore(s => s.openSettings);
  const run = useRunStore();
  const { placeCard, abandonRun, finishPlacement } = run;

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [rotation, setRotation] = useState(0);
  const [hover, setHover] = useState<{ r: number; c: number } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [dismissedBannerId, setDismissedBannerId] = useState<string | null>(null);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  /** 강화가 부족한 채 관문을 뚫으려 할 때 확인받는 배치 */
  const [pendingBreach, setPendingBreach] = useState<{ cardId: string; rotation: number; r: number; c: number } | null>(null);
  /** 나가기를 눌렀을 때 한 번 더 확인받는다. 런은 되돌릴 수 없다. */
  const [confirmQuit, setConfirmQuit] = useState(false);

  // 같은 모양·등급의 블록은 한 칸에 묶어 개수로 보여준다. 고르면 그중 하나를 쓴다.
  const stacks = useMemo(() => {
    const map = new Map<string, { card: TileCard; count: number }>();
    for (const card of run.hand) {
      const key = `${card.shape}:${card.rarity}`;
      const stack = map.get(key);
      if (stack) stack.count += 1;
      else map.set(key, { card, count: 1 });
    }
    return [...map.values()];
  }, [run.hand]);
  const selectedCard = run.hand.find(c => c.id === selectedId) ?? null;
  const selectedKey = selectedCard ? `${selectedCard.shape}:${selectedCard.rarity}` : null;
  const busy = run.modals.length > 0 || run.currentEncounter !== null;
  const total = totalUpgradeLevel(run.levels, run.baseLevels);
  const recommended = recommendedLevelForAct(run.act);
  const enrageLimit = Math.round(enrageMsForAct(run.act) / 1000);
  const underLeveled = total < recommended;
  // 강화 유도: 지금 올릴 수 있는 강화 수와 다음 강화까지 모자란 골드
  // 무한 모드는 상한이 더 높아서 살 수 있는 강화 수도 달라진다
  const endless = run.mode === 'ENDLESS';
  const baseCap = baseCapForAct(run.act, endless);
  const affordable = countAffordable(run.gold, run.levels, run.baseLevels, run.mastery, baseCap, endless);
  const goldShort = Math.max(0, cheapestUpgrade(run.levels, run.baseLevels, run.mastery, baseCap, endless) - run.gold);
  // 캠프에서 강화를 열었으면 강화를 닫을 때 캠프도 같이 떠난다
  const [campAfterUpgrade, setCampAfterUpgrade] = useState<string | null>(null);
  const closeUpgrade = useCallback(() => {
    setUpgradeOpen(false);
    if (!campAfterUpgrade) return;
    useRunStore.getState().leaveFacility(campAfterUpgrade);
    setCampAfterUpgrade(null);
  }, [campAfterUpgrade]);
  const openUpgrade = useCallback(() => setUpgradeOpen(true), []);
  const openUpgradeFromCamp = useCallback((modalId: string) => {
    setCampAfterUpgrade(modalId);
    setUpgradeOpen(true);
  }, []);
  const facility = isFacilityModal(run.modals[0]) ? run.modals[0] : null;

  const mode: MapMode = selectedCard ? { kind: 'CARD', card: selectedCard, rotation } : { kind: 'NONE' };

  const showToast = useCallback((text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(cur => (cur === text ? null : cur)), 1800);
  }, []);

  const bannerId = run.banner?.id ?? null;
  const bannerVisible = bannerId !== null && bannerId !== dismissedBannerId;
  useEffect(() => {
    if (!bannerId) return;
    const timer = window.setTimeout(() => setDismissedBannerId(bannerId), 1600);
    return () => clearTimeout(timer);
  }, [bannerId]);

  // 배치 연출: 블록 낙하 → 덮은 표식 반짝임 → 사건 시작
  const anim = run.placeAnim;
  useEffect(() => {
    if (!anim) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const duration = reduce ? 150 : anim.triggers.length || anim.breached ? 1400 : 450;
    const timer = window.setTimeout(() => finishPlacement(anim.id), duration);
    return () => clearTimeout(timer);
  }, [anim, finishPlacement]);

  const selectCard = useCallback((id: string) => {
    setSelectedId(cur => (cur === id ? null : id));
    setRotation(0);
  }, []);

  const rotate = useCallback((dir: 1 | -1 = 1) => setRotation(r => (r + dir + 4) % 4), []);

  const errorText = (err: PlacementError | 'BUSY') => ({
    OUT_OF_BOUNDS: tx(lang, '맵 밖으로 나가요', 'Out of bounds'),
    INACTIVE: tx(lang, '밝혀진 칸에만 놓을 수 있어요', 'Only on lit cells'),
    OCCUPIED: tx(lang, '이미 블록이 있는 칸이에요', 'That cell is already filled'),
    BUSY: tx(lang, '진행 중인 선택을 먼저 마쳐 주세요', 'Resolve the current choice first'),
  }[err]);

  const tryPlace = (cardId: string, rot: number, r: number, c: number) => {
    const err = placeCard(cardId, rot, r, c);
    if (err) showToast(errorText(err));
    else {
      playSound('place');
      setSelectedId(null);
    }
  };

  const confirmBreach = () => {
    if (pendingBreach) tryPlace(pendingBreach.cardId, pendingBreach.rotation, pendingBreach.r, pendingBreach.c);
    setPendingBreach(null);
  };

  const handleCellClick = (r: number, c: number) => {
    if (busy) return;
    if (selectedCard) {
      const breaches = touchesGate(run.map, run.gateRows, getPlacementCells(selectedCard, rotation, r, c));
      if (breaches && underLeveled && !run.bossQueued) {
        setPendingBreach({ cardId: selectedCard.id, rotation, r, c });
        return;
      }
      tryPlace(selectedCard.id, rotation, r, c);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (confirmQuit) {
        if (e.key === 'Escape') setConfirmQuit(false);
        return;
      }
      if (busy || pendingBreach) return;
      if (upgradeOpen) return;
      // code가 비어 있는 입력(일부 입력기·자동화)도 key로 인식한다. 한글 입력 상태에서는 code가 기준.
      const k = e.code || `Key${e.key.toUpperCase()}`;
      const digit = /^Digit[1-9]$/.test(e.code) ? Number(e.code.slice(-1)) : /^[1-9]$/.test(e.key) ? Number(e.key) : 0;
      if (digit) {
        const stack = stacks[digit - 1];
        if (stack) selectCard(stack.card.id);
      } else if (k === 'KeyR' || k === 'KeyE') {
        rotate(1);
      } else if (k === 'KeyU') {
        setUpgradeOpen(true);
      } else if (k === 'KeyI') {
        setInfoOpen(true);
      } else if (k === 'KeyH') {
        setHelpOpen(true);
      } else if (k === 'KeyQ') {
        rotate(-1);
      } else if (e.key === 'Escape') {
        setSelectedId(null);
      } else if ((e.code === 'Space' || e.key === ' ') && hover) {
        e.preventDefault();
        handleCellClick(hover.r, hover.c);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className={styles.screen}>
      {run.stranded && <StrandedVeil lang={lang} />}
      {run.actIntro !== null && <ActIntro act={run.actIntro} lang={lang} />}
      <header className={styles.hud}>
        <div className={styles.actBlock}>
          <span className={styles.act}>{actLabel(run.act, lang)}</span>
          {run.ascension > 0 && (
            <span className={styles.act}>{tx(lang, `난이도 ${run.ascension}단계`, `Ascension ${run.ascension}`)}</span>
          )}
          <span className={`${styles.turn} num`}>{tx(lang, `${run.turn}턴`, `Turn ${run.turn}`)}</span>
        </div>

        <div className={styles.hudStats}>
          <div className={styles.hpSlot}>
            <HpBar hp={run.hp} max={run.maxHp} label={<><Pix icon={Heart} size={12} color="var(--danger)" /> HP</>} />
          </div>
          <span className={styles.stat} title={tx(lang, '골드', 'Gold')}>
            <Pix icon={Coins} color="var(--gold)" /><span className="num">{run.gold}</span>
          </span>
        </div>

        {run.clearCombo > 1 && <span className={`${styles.chip} ${styles.chipAccent}`}>{run.clearCombo} COMBO</span>}

        <div className={styles.hudActions}>
          <button className="btn btn-ghost btn-icon" onClick={openSettings} aria-label={tx(lang, '설정', 'Settings')}>
            <Pix icon={Gear} />
          </button>
          <button className="btn btn-ghost btn-icon" onClick={() => setConfirmQuit(true)} aria-label={tx(lang, '포기하기', 'Give up')}>
            <Pix icon={Logout} />
          </button>
        </div>
      </header>

      {/* 지니고 있는 장신구. 가리키면 무엇인지 알려 준다. */}
      {run.trinkets.length > 0 && (
        <div className={styles.belt}>
          {run.trinkets.length > 0 && (
            <div className={styles.beltRow}>
              <span className={styles.beltLabel}>{tx(lang, '장신구', 'Trinkets')}</span>
              {run.trinkets.map((id, i) => {
                const trinket = TRINKET_BY_ID[id];
                if (!trinket) return null;
                return (
                  <ItemTip
                    key={`${id}-${i}`}
                    name={trinket.name[lang]}
                    desc={trinket.desc[lang]}
                    rarity={trinket.rarity}
                    cursed={trinket.cursed}
                    note={[
                      trinket.cursed ? tx(lang, '대가가 따르는 물건이에요', 'It takes its due') : null,
                      setNote(id, run.trinkets, lang),
                    ].filter(Boolean).join(' / ') || undefined}
                    lang={lang}
                  >
                    <span className={`${styles.beltSlot} ${trinket.cursed ? styles.beltCursed : ''}`}>
                      <TrinketGlyph id={id} size={24} />
                    </span>
                  </ItemTip>
                );
              })}
            </div>
          )}
        </div>
      )}

      {facility && <FacilityScreen modal={facility} lang={lang} onUpgrade={openUpgradeFromCamp} />}

      <div className={styles.layout} hidden={!!facility}>
        <main className={styles.main}>
          <div className={styles.mapStage}>
            <DungeonMap
              map={run.map}
              gateRows={run.gateRows}
              purified={run.purified}
              mode={mode}
              hover={hover}
              flashCols={bannerVisible && run.banner ? run.banner.cols : []}
              flashKey={bannerId}
              anim={anim}
              revealed={run.revealed}
              onHover={setHover}
              onCellClick={handleCellClick}
              onRotate={() => rotate(1)}
            />
            {bannerVisible && run.banner && (
              <div key={run.banner.id} className={styles.banner}>
                <span className={styles.bannerLabel}>{run.banner.label}</span>
                {run.banner.perfectFit && run.banner.cols.length > 0 && <span className={styles.bannerSub}>+ PERFECT FIT</span>}
              </div>
            )}
            {anim?.title && (anim.triggers.length > 0 || anim.breached) && (
              <div key={anim.id} className={styles.roomTitle}>{anim.title[lang]}</div>
            )}
            {toast && (
              <div className={styles.toast} role="alert">
                <Pix icon={WarningDiamond} /> {toast}
              </div>
            )}
          </div>

          {/* 지도 바로 아래 팁 한 줄. 방을 하나 겪을 때마다 다음 팁으로 바뀐다. */}
          <p className={styles.tipLine} aria-live="off">
            <b>TIP</b>
            <span key={run.tipIndex}>{TIPS[run.tipIndex % TIPS.length][lang]}</span>
          </p>

          <div className={styles.handBar}>
            <div className={styles.hand}>
              {stacks.length === 0 && (
                <p className={styles.handEmpty}>{tx(lang, '모은 블록이 없어요. 전투와 열 클리어로 블록을 모으세요.', 'No blocks left. Win fights and clear columns to collect more.')}</p>
              )}
              {stacks.map(({ card, count }, i) => (
                <TileCardView
                  key={`${card.shape}:${card.rarity}`}
                  card={card}
                  count={count}
                  lang={lang}
                  hotkey={i < 9 ? String(i + 1) : undefined}
                  selected={`${card.shape}:${card.rarity}` === selectedKey}
                  rotation={rotation}
                  onClick={() => selectCard(card.id)}
                />
              ))}
            </div>
            <div className={styles.actions}>
              <div className={styles.actionGrid}>
              <button className="btn" disabled={!selectedCard} onClick={() => rotate(1)}>
                <Pix icon={Reload} /> {tx(lang, '회전', 'Rotate')}
              </button>
              <button
                className={`btn ${styles.hudUpgrade} ${affordable > 0 ? styles.upgradeReady : ''}`}
                onClick={() => setUpgradeOpen(true)}
                title={affordable > 0
                  ? tx(lang, `지금 고를 수 있는 강화 ${affordable}종`, `${affordable} upgrade option(s) affordable`)
                  : Number.isFinite(goldShort)
                    ? tx(lang, `다음 강화까지 ${goldShort}G`, `${goldShort}G to the next upgrade`)
                    : tx(lang, '강화 완료', 'All upgraded')}
              >
                <Pix icon={Zap} color={affordable > 0 ? 'var(--accent-ink)' : 'var(--accent)'} />
                {tx(lang, '강화', 'Upgrade')}
                <span className={`${styles.levelTag} ${underLeveled ? styles.levelLow : ''} num`}>
                  Lv{total}/{recommended}
                </span>
                <kbd>U</kbd>
                {affordable > 0 && <span className={`${styles.upgradeBadge} num`}>{affordable}</span>}
                {run.tickets > 0 && <span className={`${styles.ticketBadge} num`}>{tx(lang, `무료 ${run.tickets}`, `free ${run.tickets}`)}</span>}
              </button>

                <button className="btn" onClick={() => setInfoOpen(true)} title={tx(lang, '지금 강화와 공격 데미지', 'Your upgrades and attack damage')}>
                  <Pix icon={User} /> {tx(lang, '내 정보', 'My info')} <kbd>I</kbd>
                </button>
                <button className="btn" onClick={() => setHelpOpen(true)} title={tx(lang, '던전 규칙 안내', 'How the dungeon works')}>
                  <Pix icon={Notes} /> {tx(lang, '도움말', 'Help')} <kbd>H</kbd>
                </button>
              </div>
              <div className={styles.bossNote}>
                <Pix icon={Castle} color="var(--gold)" />
                <span>
                  {tx(lang, '관문에 블록이 닿으면 보스전', 'Touch the gate with a block to fight the boss')}
                  <em className={underLeveled ? styles.levelLow : ''}>
                    {tx(lang, `보스 권장 강화 Lv${recommended} (현재 ${total})`, `Boss needs Lv${recommended} (you: ${total})`)}
                  </em>
                </span>
              </div>
            </div>
          </div>

          <div className={styles.hint}>
            {selectedCard ? (
              <>
                <Hint keys={['Click']} label={tx(lang, '배치', 'Place')} />
                <Hint keys={['R']} label={tx(lang, '회전', 'Rotate')} />
                <Hint keys={['Q']} label={tx(lang, '반대로 회전', 'Rotate back')} />
                <Hint keys={['Esc']} label={tx(lang, '취소', 'Cancel')} />
              </>
            ) : (
              <>
                <Hint keys={['1', '~', '9']} label={tx(lang, '블록 선택', 'Pick a block')} />
                <span className={styles.hintItem}>{tx(lang, '밝혀진 칸에 블록을 놓으면 덮은 표식이 발동해요', 'Covered markers trigger when you place a block')}</span>
              </>
            )}
          </div>
        </main>

        <aside className={styles.side}>
          {/* 규칙과 범례는 항상 펼쳐 둔다 */}
          <section className={styles.sideSection}>
            <h2 className={styles.sideTitle}>{tx(lang, '규칙과 범례', 'Rules and legend')}</h2>
            <ul className={styles.legend}>
              {(Object.keys(MARKER_META) as Marker[]).map(m => (
                <li key={m} className={styles.legendRow}>
                  <MarkerIcon marker={m} />
                  <span><b>{MARKER_META[m].name[lang]}</b> {MARKER_META[m].desc[lang]}</span>
                </li>
              ))}
            </ul>
          </section>

          <details className={styles.sideSection} open>
            <summary className={styles.sideSummary}>
              {tx(lang, '기록', 'Log')}
              <Pix icon={ChevronDown} className={styles.caret} />
            </summary>
            <ul className={styles.log}>
              {run.log.slice(0, 12).map(entry => (
                <li key={entry.id} className={TONE_CLASS[entry.tone]}>{entry.text[lang]}</li>
              ))}
            </ul>
          </details>
        </aside>
      </div>

      <DungeonModals lang={lang} onUpgrade={openUpgrade} />
      {upgradeOpen && <UpgradeModal lang={lang} onClose={closeUpgrade} />}
      {infoOpen && <InfoModal lang={lang} onClose={() => setInfoOpen(false)} />}
      {helpOpen && <HelpModal lang={lang} onClose={() => setHelpOpen(false)} />}
      {pendingBreach && (
        <div className={`${styles.overlay} ${styles.overlayTop}`}>
          <div className={`${styles.modal} ${styles.modalNarrow}`} role="alertdialog" aria-modal="true" aria-labelledby="breach-title">
            <div className={styles.modalHead}>
              <div className={styles.modalIcon} style={{ color: 'var(--danger)' }}><Pix icon={Castle} size={36} /></div>
              <div>
                <h3 id="breach-title" className={styles.modalTitle}>{tx(lang, '보스 관문', 'Boss gate')}</h3>
                <p className={styles.modalMeta}>{tx(lang, `강화 합계 Lv${total} / 권장 Lv${recommended}`, `Total Lv${total} / recommended Lv${recommended}`)}</p>
              </div>
            </div>
            <p className={styles.modalBody}>
              {tx(lang,
                `강화가 부족하면 보스를 ${enrageLimit}초 안에 쓰러뜨리기 어려워요. ${enrageLimit}초가 지나면 보스가 광폭화해서 공격이 두 배로 거세져요. 그래도 들어갈까요?`,
                `Without enough upgrades the boss is hard to beat within ${enrageLimit}s, after which it enrages and attacks twice as fast. Enter anyway?`)}
            </p>
            <div className={styles.modalFooter}>
              <button className="btn btn-ghost" onClick={() => { setPendingBreach(null); setUpgradeOpen(true); }}>
                {tx(lang, '강화하러 가기', 'Upgrade first')}
              </button>
              <button className="btn btn-primary" onClick={confirmBreach}>
                {tx(lang, '그래도 돌파', 'Breach anyway')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 나가기 확인. 여기에서 나가면 이 런의 기록은 남지 않는다. */}
      {confirmQuit && (
        <div className={`${styles.overlay} ${styles.overlayTop}`}>
          <div className={`${styles.modal} ${styles.modalNarrow}`} role="alertdialog" aria-modal="true" aria-labelledby="quit-title">
            <div className={styles.modalHead}>
              <div className={styles.modalIcon} style={{ color: 'var(--danger)' }}><Pix icon={Logout} size={36} /></div>
              <div>
                <h3 id="quit-title" className={styles.modalTitle}>{tx(lang, '탐험을 그만둘까요?', 'Leave the dungeon?')}</h3>
                <p className={styles.modalMeta}>{tx(lang, `${run.act}막 ${run.turn}턴`, `Act ${run.act}, turn ${run.turn}`)}</p>
              </div>
            </div>
            <p className={styles.modalBody}>
              {tx(lang,
                '지금 나가면 이번 런은 여기에서 끝나요. 모은 블록과 강화는 남지 않아요.',
                'Leaving now ends this run. Your blocks and upgrades will not carry over.')}
            </p>
            <div className={styles.modalFooter}>
              <button className="btn btn-ghost" onClick={() => setConfirmQuit(false)} autoFocus>
                {tx(lang, '계속하기', 'Keep going')}
              </button>
              <button className="btn btn-primary" onClick={abandonRun}>
                {tx(lang, '나가기', 'Leave')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
