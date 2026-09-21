import React from 'react';
import { Lock } from 'pixelarticons/react';
import type { Language } from '../../types/game';
import { tx } from '../../core/i18n';
import { FAMILY_COLOR, FAMILY_META } from '../../core/battle/upgrades';
import type { Family } from '../../core/battle/upgrades';
import { FamilyGlyph, Pix } from '../common/GameIcons';
import styles from './Battle.module.css';

/** 적이 기절한 동안 정보줄 전체를 덮는 연출. 한눈에 알아보게 크게 띄운다. */
export const StunOverlay: React.FC<{ secondsLeft: number; lang: Language }> = ({ secondsLeft, lang }) => (
  <>
    <div className={styles.stunStripes} aria-hidden="true" />
    <div className={styles.stunStars} aria-hidden="true">
      <span>★</span><span>★</span><span>★</span>
    </div>
    <div className={styles.stunBanner} role="status">
      <b>{tx(lang, '기절', 'STUNNED')}</b>
      <em className="tnum">{secondsLeft.toFixed(1)}s</em>
    </div>
  </>
);

/** 스킬 시전 컷신. 전투와 훈련장이 같이 쓴다. */
export const CastScene: React.FC<{ family: Family; tier: number; lang: Language }> = ({ family, tier, lang }) => (
  <div className={styles.castScene} style={{ '--fam': FAMILY_COLOR[family] } as React.CSSProperties} role="status">
    <div className={styles.castFlash} aria-hidden="true" />
    <div className={styles.castLines} aria-hidden="true" />
    <div className={styles.castBurst} aria-hidden="true" />
    <div className={styles.castBody}>
      <div className={styles.castGlyph}><FamilyGlyph id={family} size={72} /></div>
      <div className={styles.castTier}>
        {tx(lang, `${FAMILY_META[family].name.KR} ${tier}차 전직`, `${FAMILY_META[family].name.EN} tier ${tier}`)}
      </div>
      <div className={styles.castName}>{FAMILY_META[family].skills[tier - 1][lang]}</div>
      <div className={styles.castDesc}>{FAMILY_META[family].skillDesc[tier - 1][lang]}</div>
    </div>
  </div>
);

export type ClearFxInfo = { rows: number[]; drill: boolean; power: number; tier?: number };

/** 줄이 지워질 때의 연출. 드릴 스킬은 전직 단계마다 모양이 다르다. */
export const ClearFxLayer: React.FC<ClearFxInfo> = ({ rows, drill, power, tier = 1 }) => (
  <div
    className={`${styles.clearFx} ${styles[`clearPow${power}`]} ${drill ? `${styles.clearFxDrill} ${styles[`drillT${tier}`]}` : ''}`}
    aria-hidden="true"
  >
    {rows.map((row, i) => (
      <div
        key={row}
        className={`${styles.clearRow} ${drill ? styles.clearRowDrill : ''}`}
        style={{
          top: `calc(var(--cell) * ${row})`,
          // 드릴은 아래에서 위로 한 줄씩 터진다
          animationDelay: drill ? `${i * 90}ms` : undefined,
        }}
      >
        <span className={styles.clearSpark} style={{ animationDelay: drill ? `${i * 90}ms` : undefined }} />
        {drill && <span className={styles.drillDebris} style={{ animationDelay: `${i * 90}ms` }} />}
      </div>
    ))}
    {drill && (
      <>
        {tier === 3 && <div className={styles.drillNova} />}
        <div className={styles.drillFlash} />
        <div
          className={styles.drillRig}
          style={{ '--deep': `calc(var(--cell) * ${Math.max(...rows) + 1})` } as React.CSSProperties}
        >
          <span className={styles.drillShaft} />
          <span className={styles.drillHead} />
        </div>
        <div className={styles.drillWave} style={{ top: `calc(var(--cell) * ${Math.max(...rows)})` }} />
      </>
    )}
  </div>
);

/** 시간 붕괴(시공 3차) 배경. 판 뒤에 깔린다. */
export const TimeStopBackdrop: React.FC<{ state: 'on' | 'off'; ending?: boolean }> = ({ state, ending }) => (
  <div
    className={`${styles.timeStop} ${state === 'off' ? styles.timeStopOut : ''} ${ending ? styles.timeStopEnding : ''}`}
    aria-hidden="true"
  >
    <div className={styles.timeStopVeil} />
    <div className={styles.timeStopDial} />
    <div className={styles.timeStopLines} />
  </div>
);

/** 수호 3차(불굴의 성채) 동안 깔리는 금빛 수호 배경. 판 뒤에 깔린다. */
export const GuardBackdrop: React.FC = () => (
  <div className={styles.guardAura} aria-hidden="true">
    <div className={styles.guardVeil} />
    <div className={styles.guardHalo} />
    <div className={styles.guardWings} />
  </div>
);

/** 시간 정지 중 적 정보줄에 걸리는 쇠사슬. 전직 단계마다 무거워진다. */
export const FreezeChains: React.FC<{ tier: number; secondsLeft: number; lang: Language }> = ({ tier, secondsLeft, lang }) => (
  <>
    <div className={`${styles.chains} ${styles[`chainsT${tier || 1}`]}`} aria-hidden="true" />
    {tier >= 2 && <div className={styles.frost} aria-hidden="true" />}
    {tier >= 3 && <div className={styles.spikes} aria-hidden="true" />}
    <div className={styles.frozenTag}>
      <Pix icon={Lock} size={12} /> {tx(lang, `시간 정지 ${secondsLeft.toFixed(1)}초`, `Time stop ${secondsLeft.toFixed(1)}s`)}
    </div>
  </>
);
