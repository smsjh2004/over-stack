import React from 'react';
import { Home, Reload } from 'pixelarticons/react';
import { Pix } from './common/GameIcons';
import { useGameStore } from '../store/useGameStore';
import { actLabel, useRunStore } from '../store/useRunStore';
import { tx } from '../core/i18n';
import styles from './EndScreen.module.css';

export const EndScreen: React.FC<{ victory: boolean }> = ({ victory }) => {
  const lang = useGameStore(s => s.settings.language);
  const setStatus = useGameStore(s => s.setStatus);
  const { act, gold, stats } = useRunStore();

  const rows: [string, string | number][] = [
    [tx(lang, '도달한 막', 'Act reached'), actLabel(act, lang)],
    [tx(lang, '진행한 턴', 'Turns'), stats.turns],
    [tx(lang, '승리한 전투', 'Battles won'), stats.battlesWon],
    [tx(lang, '열 클리어', 'Columns cleared'), stats.columnsCleared],
    [tx(lang, '천장 충돌', 'Top outs'), stats.topOuts],
    [tx(lang, '남은 골드', 'Gold left'), gold],
  ];

  return (
    <div className={styles.container}>
      <header className={styles.head}>
        <h1 className={`${styles.title} ${victory ? styles.victory : styles.defeat}`}>
          {victory ? tx(lang, '공허를 정복했어요', 'The void is conquered') : tx(lang, '이번 런은 여기까지', 'This run is over')}
        </h1>
        <p className={styles.sub}>
          {victory
            ? tx(lang, '다섯 막의 보스를 모두 쓰러뜨렸어요.', 'You defeated the bosses of all five acts.')
            : tx(lang, `${actLabel(act, 'KR')}에서 쓰러졌어요. 기록을 보고 다시 도전해 보세요.`, `You fell in ${actLabel(act, 'EN')}. Check the numbers and try again.`)}
        </p>
      </header>

      <dl className={styles.stats}>
        {rows.map(([label, value]) => (
          <div key={label} className={styles.stat}>
            <dt className={styles.statLabel}>{label}</dt>
            <dd className={`${styles.statValue} num`}>{value}</dd>
          </div>
        ))}
      </dl>

      <div className={styles.actions}>
        <button className="btn btn-primary btn-lg" onClick={() => setStatus('MODE')}>
          <Pix icon={Reload} /> {tx(lang, '새 런 시작', 'New run')}
        </button>
        <button className="btn btn-lg" onClick={() => setStatus('MENU')}>
          <Pix icon={Home} /> {tx(lang, '메인 메뉴', 'Main menu')}
        </button>
      </div>
    </div>
  );
};
