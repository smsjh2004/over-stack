import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Reload } from 'pixelarticons/react';
import { useGameStore } from '../../store/useGameStore';
import { tx } from '../../core/i18n';
import { LOCK_DELAY_MS, describeClear, useTetris } from '../../core/useTetris';
import type { LockEvent } from '../../core/useTetris';
import { BoardCanvas, PiecePreview } from '../Battle/BoardCanvas';
import SettingsMenu from '../Settings/SettingsMenu';
import { Pix } from '../common/GameIcons';
import battle from '../Battle/Battle.module.css';
import styles from './Training.module.css';

/**
 * 자유 연습: 규칙이 없는 테트리스 판.
 *
 * 적도, 방해줄도, 변형 규칙도 없다. 천장에 닿아도 판이 끝나지 않고 위쪽 절반만 지워진다.
 * 설정 패널을 옆에 함께 띄워, DAS/ARR/SDR을 바꾸면서 바로 손에 맞는지 확인할 수 있다.
 */

/** 고를 수 있는 낙하 속도 (ms). 0이면 중력을 끈다. */
const SPEEDS = [
  { ms: 0, kr: '중력 없음', en: 'No gravity' },
  { ms: 2000, kr: '느리게', en: 'Slow' },
  { ms: 1000, kr: '보통', en: 'Normal' },
  { ms: 400, kr: '빠르게', en: 'Fast' },
];

/** 경과 시간 표시를 새로 고치는 간격 */
const TICK_MS = 250;

const formatTime = (ms: number) => {
  const total = Math.floor(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
};

type RunProps = { speedMs: number };

/** 한 판. 초기화 버튼은 이 컴포넌트를 통째로 다시 만들어 기록까지 비운다. */
const FreeRun: React.FC<RunProps> = ({ speedMs }) => {
  const lang = useGameStore(s => s.settings.language);
  const startedAt = useRef(0);
  const [elapsed, setElapsed] = useState(0);
  const [lines, setLines] = useState(0);
  const [pieces, setPieces] = useState(0);
  const [topOuts, setTopOuts] = useState(0);
  const [last, setLast] = useState<string | null>(null);

  useEffect(() => {
    startedAt.current = Date.now();
    const id = setInterval(() => setElapsed(Date.now() - startedAt.current), TICK_MS);
    return () => clearInterval(id);
  }, []);

  const onLock = useCallback((event: LockEvent) => {
    setPieces(n => n + 1);
    if (event.info.lines > 0) {
      setLines(n => n + event.info.lines);
      setLast(describeClear(event.info)?.text ?? null);
    }
  }, []);

  const onTopOut = useCallback(() => setTopOuts(n => n + 1), []);

  const tetris = useTetris({
    active: true,
    gravityMs: speedMs || 1000,
    previewCount: 5,
    holdLocked: false,
    computeDamage: () => 0,
    frozen: speedMs === 0,
    keepCombo: false,
    mirrorIntervalMs: null,
    lockDelayMs: LOCK_DELAY_MS,
    hexEvery: 0,
    onLock,
    onTopOut,
  });

  const seconds = elapsed / 1000;
  const pps = seconds > 1 ? pieces / seconds : 0;

  return (
    <div className={styles.freeBoard}>
      <div className={styles.freeSide}>
        <div className={battle.box}>
          <div className={battle.boxTitle}>HOLD</div>
          <PiecePreview type={tetris.holdPiece} />
        </div>
        <div className={battle.box}>
          <div className={battle.boxTitle}>{tx(lang, '기록', 'Stats')}</div>
          <dl className={battle.statList}>
            <div><dt>{tx(lang, '시간', 'Time')}</dt><dd className="tnum">{formatTime(elapsed)}</dd></div>
            <div><dt>{tx(lang, '지운 줄', 'Lines')}</dt><dd className="num">{lines}</dd></div>
            <div><dt>{tx(lang, '블록', 'Pieces')}</dt><dd className="num">{pieces}</dd></div>
            <div><dt>PPS</dt><dd className="tnum">{pps.toFixed(2)}</dd></div>
            <div><dt>{tx(lang, '천장 충돌', 'Top outs')}</dt><dd className="num">{topOuts}</dd></div>
          </dl>
        </div>
      </div>

      <div className={battle.boardWrap}>
        <BoardCanvas grid={tetris.grid} activePiece={tetris.activePiece} ghostPiece={tetris.ghostPiece} now={0} shake={false} />
        {last && <div className={styles.freeLast}>{last}</div>}
      </div>

      <div className={styles.freeSide}>
        <div className={battle.box}>
          <div className={battle.boxTitle}>NEXT</div>
          <div className={battle.nextList}>
            {tetris.nextQueue.map((type, i) => <PiecePreview key={i} type={type} />)}
          </div>
        </div>
      </div>
    </div>
  );
};

export const FreePlay: React.FC = () => {
  const lang = useGameStore(s => s.settings.language);
  const [speedMs, setSpeedMs] = useState(1000);
  const [runKey, setRunKey] = useState(0);

  return (
    <div className={styles.freeStage}>
      <div className={styles.freeLeft}>
        <div className={styles.freeBar}>
          {SPEEDS.map(speed => (
            <button
              key={speed.ms}
              className={`btn ${styles.freeSpeed} ${speedMs === speed.ms ? styles.freeSpeedOn : ''}`}
              onClick={() => setSpeedMs(speed.ms)}
            >
              {tx(lang, speed.kr, speed.en)}
            </button>
          ))}
          <button className={`btn ${styles.freeSpeed}`} onClick={() => setRunKey(n => n + 1)}>
            <Pix icon={Reload} size={12} /> {tx(lang, '다시', 'Reset')}
          </button>
        </div>
        <FreeRun key={runKey} speedMs={speedMs} />
      </div>

      <div className={styles.freePanel}>
        <SettingsMenu embedded />
      </div>
    </div>
  );
};
