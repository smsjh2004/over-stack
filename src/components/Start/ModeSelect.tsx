import React, { useState } from 'react';
import { ArrowLeft, Infinity as InfinityIcon, Lock, Skull, Sword } from 'pixelarticons/react';
import { useGameStore } from '../../store/useGameStore';
import { useRunStore } from '../../store/useRunStore';
import { isAscensionUnlocked, useStatsStore } from '../../store/useStatsStore';
import { MAX_ASCENSION, describeAscension } from '../../core/battle/ascension';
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
    desc: ['1~10단계. 단계마다 적이 세지고 규칙이 가혹해진다', 'Steps 1 to 10. Each step makes foes and rules harsher'],
    locked: false,
  },
];

/** 난이도 모드: 1~10단계 중 하나를 골라 들어간다 */
const AscensionPick: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const lang = useGameStore(s => s.settings.language);
  const startRun = useRunStore(s => s.startRun);
  const cleared = useStatsStore(s => s.ascensionCleared);
  // 처음에는 아직 못 이긴 가장 낮은 단계를 고른다
  const [level, setLevel] = useState(() => Math.min(MAX_ASCENSION, cleared + 1));
  const rules = describeAscension(level);

  return (
    <div className={styles.screen}>
      <header className={styles.head}>
        <h1 className={styles.title}>{tx(lang, '난이도 모드', 'Ascension')}</h1>
        <p className={styles.sub}>
          {tx(lang, '단계를 이기면 다음 단계가 열려요. 앞 단계의 규칙은 그대로 남아요.',
            'Win a step to open the next. Earlier rules stay in effect.')}
        </p>
      </header>

      <div className={styles.ascGrid} role="radiogroup" aria-label={tx(lang, '난이도 단계', 'Ascension step')}>
        {Array.from({ length: MAX_ASCENSION }, (_, i) => i + 1).map(n => {
          const open = isAscensionUnlocked(n, cleared);
          return (
            <button
              key={n}
              role="radio"
              aria-checked={level === n}
              disabled={!open}
              className={`${styles.ascStep} ${level === n ? styles.ascStepOn : ''} ${n <= cleared ? styles.ascStepDone : ''}`}
              onClick={() => setLevel(n)}
            >
              <b>{n}</b>
              {!open && <Pix icon={Lock} size={12} />}
            </button>
          );
        })}
      </div>

      <section className={styles.ascInfo}>
        <b className={styles.ascInfoTitle}>{tx(lang, `${level}단계`, `Step ${level}`)}</b>
        <ul className={styles.effects}>
          {rules.map((r, i) => (
            <li key={i} className={r.harsh ? styles.bad : styles.good}>
              <Pix icon={r.harsh ? Skull : Sword} size={12} /> {lang === 'KR' ? r.text.KR : r.text.EN}
            </li>
          ))}
        </ul>
      </section>

      <footer className={styles.foot}>
        <button className="btn btn-ghost" onClick={onBack}>
          <Pix icon={ArrowLeft} /> {tx(lang, '모드 선택으로', 'Back to modes')}
        </button>
        <button className="btn btn-primary" onClick={() => startRun('HARD', level)}>
          {tx(lang, `${level}단계 시작`, `Start step ${level}`)}
        </button>
      </footer>
    </div>
  );
};

export const ModeSelect: React.FC = () => {
  const lang = useGameStore(s => s.settings.language);
  const setStatus = useGameStore(s => s.setStatus);
  const startRun = useRunStore(s => s.startRun);
  const [pickingAscension, setPickingAscension] = useState(false);

  if (pickingAscension) return <AscensionPick onBack={() => setPickingAscension(false)} />;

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
            onClick={() => (m.mode === 'HARD' ? setPickingAscension(true) : startRun(m.mode))}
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
