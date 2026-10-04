import React, { useCallback, useEffect, useState } from 'react';
import { ArrowUp, Close, Coins, Repeat, Sword, Zap } from 'pixelarticons/react';
import type { Language } from '../../types/game';
import { tx } from '../../core/i18n';
import {
  BASE_MAX_LEVEL, BASE_META, BASE_STATS, FAMILIES, FAMILY_COLOR, FAMILY_META, baseCapForAct,
  CLEAR_KIND_NAME, FAMILY_BONUS_OF, FAMILY_MINOS, MASTERY_LEVEL, MAX_LEVEL, chargeText, isPlacementCharge, maxLevelFor, skillCharge, TIER_STEP, baseUpgradeCost, recommendedLevelForAct,
  tierOf, totalUpgradeLevel, upgradeCost,
} from '../../core/battle/upgrades';
import type { BaseStat, Family } from '../../core/battle/upgrades';
import type { PixIconType } from '../common/GameIcons';
import { actLabel, useRunStore } from '../../store/useRunStore';
import { FamilyGlyph, Pix } from '../common/GameIcons';
import { basePreview, familyPreview } from '../../core/battle/preview';
import type { DamagePreview } from '../../core/battle/preview';
import styles from './Dungeon.module.css';

const TIER_NAME = [
  ['기본', 'Base'],
  ['1차 전직', '1st class'],
  ['2차 전직', '2nd class'],
  ['3차 전직', '3rd class'],
  ['극의', 'Mastery'],
];

/** 강화 카드에 붙는 데미지 비교 표 */
const PreviewRows: React.FC<{ rows: DamagePreview[]; lang: Language; maxed: boolean }> = ({ rows, lang, maxed }) => (
  <dl className={styles.upPreview}>
    {rows.map(row => (
      <div key={row.label.EN}>
        <dt>{row.label[lang]}</dt>
        <dd className="num">
          {row.now}
          {!maxed && row.next !== row.now && <b>{row.next}</b>}
        </dd>
      </div>
    ))}
  </dl>
);

/** 전직으로 스킬이 열렸을 때 가운데에 띄우는 안내 */
const SkillUnlock: React.FC<{ family: Family; tier: number; lang: Language; onClose: () => void }> = ({ family, tier, lang, onClose }) => {
  const meta = FAMILY_META[family];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className={styles.unlockScene}
      style={{ '--fam': FAMILY_COLOR[family] } as React.CSSProperties}
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div className={styles.unlockFlash} aria-hidden="true" />
      <div className={styles.unlockRays} aria-hidden="true" />
      <div className={styles.unlockRing} aria-hidden="true" />
      <div className={styles.unlockBody}>
        <div className={styles.unlockTag}>{tx(lang, '스킬 해금', 'Skill unlocked')}</div>
        <div className={styles.unlockGlyph}><FamilyGlyph id={family} size={72} /></div>
        <div className={styles.unlockWho}>
          {tx(lang, `${meta.name.KR} ${tier}차 전직`, `${meta.name.EN} tier ${tier}`)}
        </div>
        <div className={styles.unlockName}>{meta.skills[tier - 1][lang]}</div>
        <p className={styles.unlockDesc}>{meta.skillDesc[tier - 1][lang]}</p>
        <p className={styles.unlockHint}>
          {isPlacementCharge(family)
            ? tx(lang, `전투에서 ${FAMILY_MINOS[family].join('·')} 블록을 ${skillCharge(family, tier)}개 놓으면 게이지가 차고, 그다음 ${FAMILY_MINOS[family].join('·')} 블록을 놓는 순간 자동으로 터져요.`,
              `Place ${skillCharge(family, tier)} ${FAMILY_MINOS[family].join('/')} pieces in battle to charge it. It fires on your next ${FAMILY_MINOS[family].join('/')} piece.`)
            : tx(lang, `전투에서 ${CLEAR_KIND_NAME[FAMILY_BONUS_OF[family]].KR} 공격을 ${skillCharge(family, tier)}번 성공하면 게이지가 차고, 그 계열 블록을 놓는 순간 자동으로 터져요.`,
              `Land ${skillCharge(family, tier)} ${CLEAR_KIND_NAME[FAMILY_BONUS_OF[family]].EN} clears in battle to charge it. It fires when you lock that family's piece.`)}
        </p>
        <button className="btn btn-primary" onClick={onClose}>{tx(lang, '확인', 'Got it')}</button>
      </div>
    </div>
  );
};

/**
 * 극의 개방 (2026-09-28).
 * 가장 먼저 Lv15에 닿은 계열 하나만 Lv20까지 갈 수 있다. 런에 한 번뿐이라 크게 알린다.
 */
const MasteryUnlock: React.FC<{ family: Family; lang: Language; onClose: () => void }> = ({ family, lang, onClose }) => {
  const meta = FAMILY_META[family];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className={`${styles.unlockScene} ${styles.masteryScene}`}
      style={{ '--fam': FAMILY_COLOR[family] } as React.CSSProperties}
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div className={styles.unlockFlash} aria-hidden="true" />
      <div className={styles.unlockRays} aria-hidden="true" />
      <div className={styles.unlockRing} aria-hidden="true" />
      <div className={styles.unlockBody}>
        <div className={`${styles.unlockTag} ${styles.masteryTag}`}>{tx(lang, '극의 개방', 'Mastery unlocked')}</div>
        <div className={styles.unlockGlyph}><FamilyGlyph id={family} size={72} /></div>
        <div className={styles.unlockWho}>{meta.name[lang]}</div>
        <div className={styles.unlockName}>{tx(lang, `Lv${MASTERY_LEVEL}까지 열렸다`, `Open to Lv${MASTERY_LEVEL}`)}</div>
        <p className={styles.unlockDesc}>
          {tx(lang,
            `가장 먼저 Lv${MAX_LEVEL}에 닿은 계열이라 이 런에서는 ${meta.name.KR}만 Lv${MASTERY_LEVEL}까지 올릴 수 있어요.`,
            `${meta.name.EN} reached Lv${MAX_LEVEL} first, so only it can climb to Lv${MASTERY_LEVEL} this run.`)}
        </p>
        <p className={styles.unlockHint}>
          {tx(lang,
            `다른 계열은 Lv${MAX_LEVEL}에서 멈춰요. 남은 골드를 ${meta.name.KR}에 몰아 주세요.`,
            `Every other family stops at Lv${MAX_LEVEL}. Pour the rest of your gold into ${meta.name.EN}.`)}
        </p>
        <div className={styles.masteryPips} aria-hidden="true">
          {Array.from({ length: MASTERY_LEVEL - MAX_LEVEL }, (_, i) => (
            <span key={i} className={styles.masteryPip} style={{ animationDelay: `${i * 90}ms` }} />
          ))}
        </div>
        <button className="btn btn-primary" onClick={onClose}>{tx(lang, '확인', 'Got it')}</button>
      </div>
    </div>
  );
};

const FamilyCard: React.FC<{
  family: Family; lang: Language;
  onAdvance: (family: Family, tier: number) => void;
  onMastery: (family: Family) => void;
}> = ({ family, lang, onAdvance, onMastery }) => {
  const level = useRunStore(s => s.levels[family]);
  const levels = useRunStore(s => s.levels);
  const baseLevels = useRunStore(s => s.baseLevels);
  const gold = useRunStore(s => s.gold);
  const upgradeFamily = useRunStore(s => s.upgradeFamily);
  const free = useRunStore(s => s.tickets > 0 || !s.campFreeUsed);
  const mastery = useRunStore(s => s.mastery);
  // 무한 모드에서는 극의를 따지지 않고 모든 계열이 Lv20까지 간다
  const endless = useRunStore(s => s.mode === 'ENDLESS');
  const meta = FAMILY_META[family];
  const tier = tierOf(level);
  // 극의를 가진 계열만 Lv20까지 올릴 수 있다
  const cap = maxLevelFor(family, mastery, endless);
  const maxed = level >= cap;
  // 아직 아무도 Lv15에 닿지 않았으면 이 계열이 극의를 가져갈 수 있다
  const canClaimMastery = !endless && mastery === null && level + 1 >= MAX_LEVEL;
  const cost = maxed ? 0 : upgradeCost(level + 1);
  const nextTierLevel = (tier + 1) * TIER_STEP;
  // 다음 강화가 전직이면 버튼 색을 달리해서 눈에 띄게 한다
  const advancing = !maxed && (level + 1) % TIER_STEP === 0;
  const color = FAMILY_COLOR[family];

  return (
    <div className={styles.upCard} style={{ '--fam': color } as React.CSSProperties}>
      <div className={styles.upHead}>
        <FamilyGlyph id={family} size={24} />
        <div>
          <div className={styles.upName}>{meta.name[lang]}</div>
          <div className={styles.upMinos}>{FAMILY_MINOS[family].join(' / ')} {tx(lang, '미노', 'minos')}</div>
        </div>
      </div>

      <div className={styles.upLevel}>
        <span className="num">Lv {level}</span>
        <span className={styles.upTier}>{TIER_NAME[tier][lang === 'KR' ? 0 : 1]}</span>
      </div>
      <div className={styles.pips} aria-label={`Lv ${level} / ${cap}`}>
        {Array.from({ length: cap }, (_, i) => (
          <span key={i} className={`${styles.pip} ${i < level ? styles.pipOn : ''} ${i >= MAX_LEVEL ? styles.pipMastery : ''}`} />
        ))}
      </div>
      {endless && (
        <div className={styles.upMastery}>{tx(lang, `무한 모드 · Lv${MASTERY_LEVEL}까지`, `Endless · up to Lv${MASTERY_LEVEL}`)}</div>
      )}
      {!endless && mastery === family && (
        <div className={styles.upMastery}>{tx(lang, `극의 개방 · Lv${MASTERY_LEVEL}까지`, `Mastery open · up to Lv${MASTERY_LEVEL}`)}</div>
      )}
      {!endless && mastery !== null && mastery !== family && level >= MAX_LEVEL && (
        <div className={styles.upMasteryLocked}>{tx(lang, `극의는 ${FAMILY_META[mastery].name.KR}이(가) 가져갔어요`, `${FAMILY_META[mastery].name.EN} took the mastery`)}</div>
      )}
      {canClaimMastery && (
        <div className={styles.upMastery}>{tx(lang, `이번 강화로 극의를 가져가요 (Lv${MASTERY_LEVEL}까지)`, `This upgrade claims the mastery (up to Lv${MASTERY_LEVEL})`)}</div>
      )}

      <PreviewRows rows={familyPreview(family, levels, baseLevels)} lang={lang} maxed={maxed} />
      <dl className={styles.upStats}>
        {tier > 0 && (
          <div>
            <dt>{tx(lang, '스킬 충전', 'Charge')}</dt>
            <dd className="num">{chargeText(family, tier)[lang]}</dd>
          </div>
        )}
      </dl>

      <div className={styles.upSkill}>
        {tier > 0 ? (
          <>
            <b>{meta.skills[tier - 1][lang]}</b>
            <span>{meta.skillDesc[tier - 1][lang]}</span>
          </>
        ) : (
          <span className={styles.upLocked}>{tx(lang, '스킬 없음', 'No skill yet')}</span>
        )}
        {tier < 3 && (
          <span className={styles.upNext}>
            {tx(lang, `Lv${nextTierLevel}: ${meta.skills[tier][lang]}`, `Lv${nextTierLevel}: ${meta.skills[tier][lang]}`)}
            <em>{meta.skillDesc[tier][lang]}</em>
          </span>
        )}
      </div>

      <button
        className={`btn ${!maxed && !advancing && (free || gold >= cost) ? 'btn-primary' : ''} ${styles.upBuy} ${advancing ? styles.upAdvance : free ? styles.upFree : ''}`}
        disabled={maxed || (!free && gold < cost)}
        onClick={() => {
          const before = useRunStore.getState().mastery;
          if (!upgradeFamily(family)) return;
          // 극의를 막 가져갔으면 전직 안내 대신 극의 안내를 띄운다
          if (!endless && before === null && useRunStore.getState().mastery === family) onMastery(family);
          else if (advancing) onAdvance(family, (level + 1) / TIER_STEP);
        }}
      >
        {maxed ? 'MAX' : (
          <>
            {advancing ? tx(lang, '전직', 'Advance') : tx(lang, '강화', 'Upgrade')}
            <span className="num">{free ? tx(lang, '무료', 'FREE') : `${cost}G`}</span>
          </>
        )}
      </button>
    </div>
  );
};

const BASE_ICON: Record<BaseStat, PixIconType> = { SINGLE: Sword, MULTI: ArrowUp, TSPIN: Zap, COMBO: Repeat };

const BaseCard: React.FC<{ stat: BaseStat; lang: Language }> = ({ stat, lang }) => {
  const level = useRunStore(s => s.baseLevels[stat]);
  const levels = useRunStore(s => s.levels);
  const baseLevels = useRunStore(s => s.baseLevels);
  const gold = useRunStore(s => s.gold);
  const upgradeBase = useRunStore(s => s.upgradeBase);
  const free = useRunStore(s => s.tickets > 0 || !s.campFreeUsed);
  const act = useRunStore(s => s.act);
  const endless = useRunStore(s => s.mode === 'ENDLESS');
  const meta = BASE_META[stat];
  // 3막까지는 Lv5에서 멈추고, 4막부터 Lv10까지 열린다
  const cap = baseCapForAct(act, endless);
  const maxed = level >= cap;
  const cost = maxed ? 0 : baseUpgradeCost(level + 1);
  return (
    <div className={styles.upCard} style={{ '--fam': 'var(--accent)' } as React.CSSProperties}>
      <div className={styles.upHead}>
        <Pix icon={BASE_ICON[stat]} size={24} color="var(--accent)" />
        <div className={styles.upName}>{meta.name[lang]}</div>
      </div>
      <div className={styles.upLevel}>
        <span className="num">Lv {level}</span>
        <span className={styles.upTier}>/ {cap}</span>
      </div>
      <div className={`${styles.pips} ${styles.pipsShort}`} aria-label={`Lv ${level} / ${cap}`}>
        {Array.from({ length: cap }, (_, i) => (
          <span key={i} className={`${styles.pip} ${i < level ? styles.pipOn : ''}`} />
        ))}
      </div>
      <PreviewRows rows={basePreview(stat, levels, baseLevels)} lang={lang} maxed={maxed} />
      <button
        className={`btn ${!maxed && (free || gold >= cost) ? 'btn-primary' : ''} ${styles.upBuy} ${free ? styles.upFree : ''}`}
        disabled={maxed || (!free && gold < cost)}
        onClick={() => upgradeBase(stat)}
      >
        {maxed ? (cap < BASE_MAX_LEVEL ? tx(lang, '4막 해금', 'Act 4') : 'MAX') : (
          <>
            {tx(lang, '강화', 'Upgrade')}
            <span className="num">{free ? tx(lang, '무료', 'FREE') : `${cost}G`}</span>
          </>
        )}
      </button>
    </div>
  );
};

export const UpgradeModal: React.FC<{ lang: Language; onClose: () => void }> = ({ lang, onClose }) => {
  const gold = useRunStore(s => s.gold);
  const levels = useRunStore(s => s.levels);
  const baseLevels = useRunStore(s => s.baseLevels);
  const tickets = useRunStore(s => s.tickets);
  const campFree = useRunStore(s => !s.campFreeUsed);
  const act = useRunStore(s => s.act);
  const total = totalUpgradeLevel(levels, baseLevels);
  const recommended = recommendedLevelForAct(act);
  // 전직으로 열린 스킬 안내
  const [unlock, setUnlock] = useState<{ family: Family; tier: number } | null>(null);
  const showUnlock = useCallback((family: Family, tier: number) => setUnlock({ family, tier }), []);
  // 극의는 런에 한 번뿐이라 따로 알린다
  const [mastered, setMastered] = useState<Family | null>(null);
  const showMastery = useCallback((family: Family) => setMastered(family), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className={`${styles.overlay} ${styles.overlayTop}`}>
      <div className={`${styles.modal} ${styles.modalWide}`} role="dialog" aria-modal="true" aria-labelledby="upgrade-title">
        <div className={styles.modalHead}>
          <div className={styles.modalIcon} style={{ color: 'var(--gold)' }}><Pix icon={Coins} size={36} /></div>
          <div style={{ flex: 1 }}>
            <h3 id="upgrade-title" className={styles.modalTitle}>{tx(lang, '강화', 'Upgrades')}</h3>
            {(campFree || tickets > 0) && (
              <p className={styles.modalMeta}>
                {[campFree && tx(lang, '캠프 무료 강화 1회', '1 free campfire upgrade'),
                  tickets > 0 && tx(lang, `무료 강화권 ${tickets}장`, `${tickets} free ticket(s)`)].filter(Boolean).join(' · ')}
              </p>
            )}
          </div>
          <div className={styles.upStat}>
            <span>{tx(lang, '보유 골드', 'Gold')}</span>
            <b className="num" style={{ color: 'var(--gold)' }}><Pix icon={Coins} size={24} /> {gold}</b>
          </div>
          <div className={styles.upStat}>
            <span>{tx(lang, `강화 합계 · ${actLabel(act, 'KR')} 보스 권장 Lv${recommended}`, `Total · ${actLabel(act, 'EN')} boss needs Lv${recommended}`)}</span>
            <b className="num" style={{ color: total >= recommended ? 'var(--hp)' : 'var(--danger)' }}>Lv {total}</b>
          </div>
          <button className="btn btn-ghost btn-icon" onClick={onClose} aria-label={tx(lang, '닫기', 'Close')}>
            <Pix icon={Close} />
          </button>
        </div>
        <p className={styles.upIntro}>
          {tx(lang,
            '계열마다 맡은 공격이 하나씩 있어요. 그 계열을 올리면 해당 공격의 데미지가 올라가요. 5레벨마다 전직해서 전투 스킬이 열리고, 그 계열 칸을 지워 충전해요. 강화는 턴을 쓰지 않아요.',
            'Each family boosts one kind of clear. Every 5 levels unlocks a battle skill, charged by clearing that family\'s cells. Upgrading never costs a turn.')}
        </p>
        <h4 className={styles.upSection}>{tx(lang, '블록 강화', 'Block upgrades')}</h4>
        <div className={styles.upGrid}>
          {FAMILIES.map(f => <FamilyCard key={f} family={f} lang={lang} onAdvance={showUnlock} onMastery={showMastery} />)}
        </div>
        <h4 className={styles.upSection}>{tx(lang, '기본 강화 (모든 블록 공통)', 'Base upgrades (all blocks)')}</h4>
        <div className={`${styles.upGrid} ${styles.upGridBase}`}>
          {BASE_STATS.map(stat => <BaseCard key={stat} stat={stat} lang={lang} />)}
        </div>
      </div>
      {unlock && <SkillUnlock family={unlock.family} tier={unlock.tier} lang={lang} onClose={() => setUnlock(null)} />}
      {mastered && <MasteryUnlock family={mastered} lang={lang} onClose={() => setMastered(null)} />}
    </div>
  );
};
