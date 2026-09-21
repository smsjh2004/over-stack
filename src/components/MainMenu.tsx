import React, { useEffect, useState } from 'react';
import { Chart, Gear, Play, Zap } from 'pixelarticons/react';
import { Pix } from './common/GameIcons';
import styles from './MainMenu.module.css';
import { useGameStore } from '../store/useGameStore';
import { TRANSLATIONS, tx } from '../core/i18n';
import { TETROMINOS } from '../core/constants';
import type { TetrominoType } from '../types/tetromino';
import type { Language } from '../types/game';
import { TIPS } from '../core/tips';
import { randInt } from '../core/random';

/** 메뉴 오른쪽에 보여주는 실제 보드 모양의 미리보기 (행: 위→아래, '.'은 빈칸) */
const PREVIEW_ROWS = [
  '..........',
  '....TTT...',
  '.....T....',
  '..........',
  'I.........',
  'I.......OO',
  'I....ZZ.OO',
  'I...LZZSS.',
  'JJ.LLLSSJ.',
  'JSSZZ.JJJ.',
  'JSSOOZZIII',
  'LLLOOTZZ.I',
];

const MenuPreview: React.FC = () => (
  <div className={styles.preview} aria-hidden="true">
    {PREVIEW_ROWS.flatMap((row, y) =>
      row.split('').map((ch, x) => (
        <div
          key={`${y}-${x}`}
          className={ch === '.' ? styles.previewEmpty : styles.previewCell}
          style={ch === '.' ? undefined : { backgroundColor: TETROMINOS[ch as TetrominoType].color, animationDelay: `${y * 40}ms` }}
        />
      )),
    )}
  </div>
);

const TIP_ROTATE_MS = 7000;

/** 팁 한 줄. 들어올 때 무작위로 하나 고르고, 일정 시간마다 다음 팁으로 넘긴다. */
const TipLine: React.FC<{ lang: Language }> = ({ lang }) => {
  const [index, setIndex] = useState(() => randInt(0, TIPS.length - 1));
  useEffect(() => {
    const timer = window.setInterval(() => setIndex(i => (i + 1) % TIPS.length), TIP_ROTATE_MS);
    return () => clearInterval(timer);
  }, []);
  return (
    <p className={styles.tip} aria-live="off">
      <b>TIP</b>
      <span key={index}>{TIPS[index][lang]}</span>
    </p>
  );
};

const MainMenu: React.FC = () => {
  const openSettings = useGameStore((state) => state.openSettings);
  const lang = useGameStore((state) => state.settings.language);
  const t = TRANSLATIONS[lang];

  return (
    <div className={styles.container}>
      <section className={styles.copy}>
        <h1 className={styles.title}>OVER STACK</h1>
        <div className={styles.rule} aria-hidden="true" />
        <p className={styles.subtitle}>
          {tx(lang, '테트리스 로그라이크.', 'Tetris roguelike')}
        </p>
        <div className={styles.actions}>
          <button className="btn btn-primary btn-lg" onClick={() => useGameStore.getState().setStatus('MODE')}>
            <Pix icon={Play} size={24} /> {t.startRun}
          </button>
          <button className="btn btn-lg" onClick={() => useGameStore.getState().setStatus('TRAINING')}>
            <Pix icon={Zap} size={24} /> {tx(lang, '훈련장', 'Training')}
          </button>
          <button className="btn btn-lg" onClick={() => useGameStore.getState().setStatus('STATS')}>
            <Pix icon={Chart} size={24} /> {tx(lang, '통계', 'Statistics')}
          </button>
          <button className="btn btn-lg" onClick={openSettings}>
            <Pix icon={Gear} size={24} /> {t.settings}
          </button>
        </div>
        <TipLine lang={lang} />
      </section>
      <MenuPreview />
    </div>
  );
};

export default MainMenu;
