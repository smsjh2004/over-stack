import React, { useState } from 'react';
import { useGameStore } from '../../store/useGameStore';
import { tx } from '../../core/i18n';
import styles from './Guards.module.css';

/**
 * 터치 기기 안내 (2026-12-07).
 *
 * 전투는 키보드로만 할 수 있다. 마우스도 키보드도 없을 법한 기기(손가락으로만 누르는 휴대폰·태블릿)로
 * 들어오면, 막힌 채 헤매지 않도록 처음에 한 번 알려 준다. 그래도 둘러볼 수는 있다.
 */
const touchOnly = () => {
  try {
    return window.matchMedia('(pointer: coarse)').matches && !window.matchMedia('(any-pointer: fine)').matches;
  } catch {
    return false;
  }
};

export const TouchNotice: React.FC = () => {
  const lang = useGameStore(s => s.settings.language);
  const [open, setOpen] = useState(touchOnly);
  if (!open) return null;
  return (
    <div className={styles.overlay} role="dialog" aria-modal="true" aria-labelledby="touch-title">
      <div className={styles.panel}>
        <h2 id="touch-title" className={styles.title}>{tx(lang, '키보드가 필요해요', 'A keyboard is required')}</h2>
        <p className={styles.body}>
          {tx(lang,
            '오버스택의 전투는 키보드로 블록을 움직여 싸워요. 지금 기기에는 키보드가 없는 것 같아요. PC에서 키보드로 즐겨 주세요.',
            'Battles in Overstack are played with a keyboard, and this device does not seem to have one. Please play on a computer.')}
        </p>
        <div className={styles.actions}>
          <button className="btn" onClick={() => setOpen(false)}>{tx(lang, '그래도 둘러보기', 'Look around anyway')}</button>
        </div>
      </div>
    </div>
  );
};
