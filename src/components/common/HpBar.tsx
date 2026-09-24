import React, { useEffect, useState } from 'react';
import styles from './HpBar.module.css';

type Props = {
  hp: number;
  max: number;
  color?: string;
  label?: React.ReactNode;
  /** 막대 높이. 숫자가 막대 안에 들어간다. */
  height?: number;
  /** 피격 연출: 막대가 비스듬히 부풀었다 줄고, 깎인 구간과 데미지 숫자가 보인다 */
  impact?: boolean;
  /** 이 값이 바뀌면 데미지가 없어도 흰 섬광과 잔상을 한 번 재생한다 */
  flashTick?: number;
};

/** 깎인 체력이 하얗게 남아 있는 시간 */
const TRAIL_DELAY_MS = 450;
/** 데미지 숫자가 떠 있는 시간 */
const HIT_NUM_MS = 800;

export const HpBar: React.FC<Props> = React.memo(({ hp, max, color = 'var(--hp)', label, height = 18, impact = false, flashTick = 0 }) => {
  const ratio = max > 0 ? Math.max(0, Math.min(1, hp / max)) : 0;
  const [trail, setTrail] = useState(hp);
  const [prevHp, setPrevHp] = useState(hp);
  const [hits, setHits] = useState(0);
  const [damage, setDamage] = useState(0);
  const [prevFlash, setPrevFlash] = useState(flashTick);
  // 데미지 없이 연출만 재생하는 잔상
  const [ghost, setGhost] = useState(0);

  // 체력이 줄면 연출을 다시 재생한다 (렌더 중 상태 조정 패턴)
  if (hp !== prevHp) {
    setPrevHp(hp);
    if (impact && hp < prevHp) {
      setHits(n => n + 1);
      setDamage(Math.round(prevHp - hp));
    }
  }

  if (flashTick !== prevFlash) {
    setPrevFlash(flashTick);
    if (impact) {
      setHits(n => n + 1);
      setGhost(g => g + 1);
    }
  }

  // 깎인 부분은 잠시 뒤에 따라 줄어든다. 회복은 바로 따라간다.
  useEffect(() => {
    const timer = window.setTimeout(() => setTrail(hp), hp < trail ? TRAIL_DELAY_MS : 0);
    return () => clearTimeout(timer);
  }, [hp, trail]);

  // 데미지 숫자는 잠깐만 떠 있는다
  useEffect(() => {
    if (!hits) return;
    const timer = window.setTimeout(() => setDamage(0), HIT_NUM_MS);
    return () => clearTimeout(timer);
  }, [hits]);

  const trailRatio = max > 0 ? Math.max(ratio, Math.min(1, trail / max)) : 0;
  // 데미지가 없을 때도 막대 끝에 잔상을 잠깐 보여 준다
  const ghostRatio = Math.min(1, ratio + 0.04);
  // 같은 애니메이션을 다시 재생하려고 두 이름을 번갈아 쓴다
  const hitClass = impact && hits > 0 ? (hits % 2 ? styles.hitA : styles.hitB) : '';

  return (
    <div className={`${styles.wrap} ${impact ? styles.wrapImpact : ''}`}>
      {label && <div className={styles.label}>{label}</div>}
      <div
        className={`${styles.track} ${hitClass}`}
        style={{ height }}
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={Math.ceil(hp)}
      >
        {impact && <div className={styles.trail} style={{ width: `${trailRatio * 100}%` }} />}
        {impact && ghost > 0 && <div key={`ghost-${ghost}`} className={styles.ghost} style={{ width: `${ghostRatio * 100}%` }} />}
        <div className={`${styles.fill} ${impact ? styles.fillImpact : ''}`} style={{ width: `${ratio * 100}%`, backgroundColor: color }} />
        {impact && hits > 0 && <span key={hits} className={styles.hitFlash} aria-hidden="true" />}
        {impact && hits > 0 && <span key={`slash-${hits}`} className={styles.hitSlash} style={{ left: `${ratio * 100}%` }} aria-hidden="true" />}
        <span className={`${styles.value} num outlined`}>{Math.ceil(hp)}/{max}</span>
      </div>
      {impact && damage > 0 && (
        <span key={`num-${hits}`} className={`${styles.hitNum} num`} style={{ left: `${ratio * 100}%` }} aria-hidden="true">
          -{damage}
        </span>
      )}
    </div>
  );
});
