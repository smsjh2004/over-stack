import React from 'react';
import { Chart, Gear, Notebook, Play, Zap } from 'pixelarticons/react';
import { Pix } from './common/GameIcons';
import styles from './MainMenu.module.css';
import { useGameStore } from '../store/useGameStore';
import { TRANSLATIONS, tx } from '../core/i18n';
import { TETROMINOS } from '../core/constants';
import type { TetrominoType } from '../types/tetromino';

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
          <button className="btn btn-lg" onClick={() => useGameStore.getState().setStatus('CODEX')}>
            <Pix icon={Notebook} size={24} /> {tx(lang, '도감', 'Codex')}
          </button>
          <button className="btn btn-lg" onClick={() => useGameStore.getState().setStatus('STATS')}>
            <Pix icon={Chart} size={24} /> {tx(lang, '통계', 'Statistics')}
          </button>
          <button className="btn btn-lg" onClick={openSettings}>
            <Pix icon={Gear} size={24} /> {t.settings}
          </button>
        </div>
      </section>
      <MenuPreview />
    </div>
  );
};

export default MainMenu;
