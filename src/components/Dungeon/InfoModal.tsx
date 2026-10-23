import React, { useEffect } from 'react';
import { Close, Heart, Coins } from 'pixelarticons/react';
import type { Language } from '../../types/game';
import { tx } from '../../core/i18n';
import {
  BASE_META, BASE_STATS, CLEAR_KIND_NAME, FAMILIES, FAMILY_BONUS_OF, FAMILY_COLOR, FAMILY_META,
  chargeText, familyBonus, maxLevelFor, recommendedLevelForAct, tierOf, totalUpgradeLevel,
} from '../../core/battle/upgrades';
import { useRunStore } from '../../store/useRunStore';
import { flatWithLevels, trinketEffects } from '../../core/items/effects';
import { FamilyGlyph, Pix } from '../common/GameIcons';
import { DamageTable } from '../common/DamageTable';
import styles from './Dungeon.module.css';

/** 지금 내 강화와 공격 데미지를 한 화면에서 본다 */
export const InfoModal: React.FC<{ lang: Language; onClose: () => void }> = ({ lang, onClose }) => {
  const levels = useRunStore(s => s.levels);
  const baseLevels = useRunStore(s => s.baseLevels);
  const trinkets = useRunStore(s => s.trinkets);
  const endless = useRunStore(s => s.mode === 'ENDLESS');
  // 지니고 있는 장신구가 더해 주는 몫도 함께 보여준다
  const gear = trinketEffects(trinkets);
  const gold = useRunStore(s => s.gold);
  const hp = useRunStore(s => s.hp);
  const maxHp = useRunStore(s => s.maxHp);
  const act = useRunStore(s => s.act);
  const stage = useRunStore(s => s.stage);
  const mastery = useRunStore(s => s.mastery);
  const total = totalUpgradeLevel(levels, baseLevels);
  const recommended = recommendedLevelForAct(act);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className={`${styles.overlay} ${styles.overlayTop}`}>
      <div className={`${styles.modal} ${styles.modalWide}`} role="dialog" aria-modal="true" aria-labelledby="info-title">
        <div className={styles.modalHead}>
          <div className={styles.modalIcon} style={{ color: 'var(--accent)' }}><Pix icon={Heart} size={36} /></div>
          <div style={{ flex: 1 }}>
            <h3 id="info-title" className={styles.modalTitle}>{tx(lang, '내 정보', 'My info')}</h3>
            <p className={styles.modalMeta}>
              {tx(lang, `${act}막 ${stage}스테이지`, `Act ${act}, stage ${stage}`)}
              {tx(lang, ` · 강화 합계 Lv${total} / 권장 Lv${recommended}`, ` · Total Lv${total} / recommended Lv${recommended}`)}
            </p>
          </div>
          <button className="btn btn-ghost btn-icon" onClick={onClose} aria-label={tx(lang, '닫기', 'Close')}>
            <Pix icon={Close} />
          </button>
        </div>

        <ul className={styles.infoTop}>
          <li><Pix icon={Heart} size={12} color="var(--danger)" /> {tx(lang, '체력', 'HP')} <b className="num">{hp}/{maxHp}</b></li>
          <li><Pix icon={Coins} size={12} color="var(--gold)" /> {tx(lang, '골드', 'Gold')} <b className="num">{gold}</b></li>
        </ul>

        <h4 className={styles.upSection}>{tx(lang, '지금 공격 데미지', 'Attack damage right now')}</h4>
        <DamageTable
          levels={levels}
          baseLevels={baseLevels}
          lang={lang}
          flat={flatWithLevels(gear, levels)}
          comboBonus={gear.comboRate}
          perfect={gear.perfectBonus}
        />

        <h4 className={styles.upSection}>{tx(lang, '블록 강화', 'Block upgrades')}</h4>
        <ul className={styles.infoList}>
          {FAMILIES.map(family => {
            const level = levels[family];
            const tier = tierOf(level);
            const kind = FAMILY_BONUS_OF[family];
            return (
              <li key={family} className={styles.infoRow} style={{ '--fam': FAMILY_COLOR[family] } as React.CSSProperties}>
                <FamilyGlyph id={family} size={24} />
                <div className={styles.infoName}>
                  <b>{FAMILY_META[family].name[lang]}</b>
                  <span>Lv {level} / {maxLevelFor(family, mastery, endless)}</span>
                </div>
                <div className={styles.infoEffect}>
                  <span>{tx(lang, `${CLEAR_KIND_NAME[kind].KR} +${familyBonus(level)}`, `${CLEAR_KIND_NAME[kind].EN} +${familyBonus(level)}`)}</span>
                  {tier > 0 ? (
                    <em>
                      {FAMILY_META[family].skills[tier - 1][lang]} · {tx(lang, `${chargeText(family, tier).KR}로 충전`, `charges after ${chargeText(family, tier).EN}`)}
                    </em>
                  ) : (
                    <em>{tx(lang, 'Lv5에 스킬 해금', 'Skill at Lv5')}</em>
                  )}
                </div>
              </li>
            );
          })}
        </ul>

        <h4 className={styles.upSection}>{tx(lang, '기본 강화', 'Base upgrades')}</h4>
        <ul className={styles.infoList}>
          {BASE_STATS.map(stat => (
            <li key={stat} className={styles.infoRow} style={{ '--fam': 'var(--accent)' } as React.CSSProperties}>
              <div className={styles.infoName}>
                <b>{BASE_META[stat].name[lang]}</b>
                <span>Lv {baseLevels[stat]}</span>
              </div>
              <div className={styles.infoEffect}>
                <span>{BASE_META[stat].desc(baseLevels[stat])[lang]}</span>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};
