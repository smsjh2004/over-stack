import React from 'react';
import { ArrowLeft, Infinity as InfinityIcon, Lock, Skull, Sword } from 'pixelarticons/react';
import { useGameStore } from '../../store/useGameStore';
import { useRunStore } from '../../store/useRunStore';
import type { RunMode } from '../../store/useRunStore';
import { tx } from '../../core/i18n';
import { Pix, type PixIconType } from '../common/GameIcons';
import styles from './Start.module.css';

type ModeCard = {
  mode: RunMode;
  icon: PixIconType;
  name: [string, string];
  desc: [string, string];
  locked: boolean;
};

const MODES: ModeCard[] = [
  {
    mode: 'NORMAL',
    icon: Sword,
    name: ['일반 모드', 'Normal'],
    desc: ['5막을 지나 공허의 화신을 쓰러뜨린다', 'Clear 5 acts and beat the Void Incarnate'],
    locked: false,
  },
  {
    mode: 'ENDLESS',
    icon: InfinityIcon,
    name: ['무한 모드', 'Endless'],
    desc: ['5막을 지나도 막이 이어진다. 한 막마다 적이 더 세진다', 'Acts keep coming past the fifth. Each one is harsher'],
    locked: false,
  },
  {
    mode: 'HARD',
    icon: Skull,
    name: ['난이도 모드', 'Ascension'],
    desc: ['단계마다 규칙이 가혹해진다', 'Each step makes the rules harsher'],
    locked: true,
  },
];

export const ModeSelect: React.FC = () => {
  const lang = useGameStore(s => s.settings.language);
  const setStatus = useGameStore(s => s.setStatus);
  const startRun = useRunStore(s => s.startRun);

  return (
    <div className={styles.screen}>
      <header className={styles.head}>
        <h1 className={styles.title}>{tx(lang, '모드 선택', 'Choose a mode')}</h1>
        <p className={styles.sub}>{tx(lang, '어떤 방식으로 던전에 들어갈지 고르세요.', 'Pick how you want to enter the dungeon.')}</p>
      </header>

      <div className={styles.cards}>
        {MODES.map(m => (
          <button
            key={m.mode}
            className={`${styles.card} ${m.locked ? styles.cardLocked : ''}`}
            disabled={m.locked}
            onClick={() => startRun(m.mode)}
          >
            <div className={styles.cardArt}>
              <Pix icon={m.icon} size={48} color={m.locked ? 'var(--text-3)' : 'var(--accent)'} />
              {m.locked && <span className={styles.lockTag}><Pix icon={Lock} size={12} /> {tx(lang, '잠김', 'Locked')}</span>}
            </div>
            <b className={styles.cardName}>{lang === 'KR' ? m.name[0] : m.name[1]}</b>
            <span className={styles.cardDesc}>{lang === 'KR' ? m.desc[0] : m.desc[1]}</span>
          </button>
        ))}
      </div>

      <footer className={styles.foot}>
        <button className="btn btn-ghost" onClick={() => setStatus('MENU')}>
          <Pix icon={ArrowLeft} /> {tx(lang, '메뉴로', 'Back to menu')}
        </button>
      </footer>
    </div>
  );
};
