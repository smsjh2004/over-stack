import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Gamepad, Play } from 'pixelarticons/react';
import { useGameStore } from '../../store/useGameStore';
import { tx } from '../../core/i18n';
import { FAMILIES, FAMILY_COLOR, FAMILY_META, TIER_STEP } from '../../core/battle/upgrades';
import type { Family } from '../../core/battle/upgrades';
import { TOTAL_HEIGHT, TETROMINOS } from '../../core/constants';
import type { TetrominoType } from '../../types/tetromino';
import { CastScene, ClearFxLayer, FreezeChains, GuardBackdrop, TimeStopBackdrop } from '../Battle/SkillFx';
import { FamilyGlyph, Pix } from '../common/GameIcons';
import { FreePlay } from './FreePlay';
import battle from '../Battle/Battle.module.css';
import start from './Start.module.css';
import styles from './Training.module.css';

/** 컷신이 걷힌 뒤 효과가 시작되기까지 */
const CAST_MS = 1500;
const DRILL_DELAY_MS = 900;
const DRILL_FX_MS = 1400;
/** 시간 정지 연출을 보여 주는 시간 */
const FREEZE_DEMO_MS = 4000;

/** 드릴이 뚫는 줄 수 (전직 단계별) */
const DRILL_ROWS = [0, 4, 8, TOTAL_HEIGHT, TOTAL_HEIGHT];

/** 연출을 보기 좋게 만든 예시 판 */
const DEMO_ROWS = [
  '..........',
  '..........',
  '..........',
  '..........',
  '..........',
  '..........',
  '..........',
  '..........',
  '..........',
  '..........',
  '...OO.....',
  '...OO.....',
  '.T........',
  'TTT....SS.',
  'IIII..SS..',
  'JJJ..ZZ...',
  '..J...ZZ..',
  'LLL..OO...',
  'L....OO...',
  'SS..IIII..',
  '.SS.TTT...',
  'ZZ...T....',
];

type Demo = { id: string; family: Family; tier: number };

const DemoBoard: React.FC<{ clear: { rows: number[]; drill: boolean; tier: number } | null }> = ({ clear }) => (
  <div className={styles.boardWrap}>
    <div className={battle.board}>
      {DEMO_ROWS.flatMap((row, y) => row.split('').map((ch, x) => {
        const filled = ch !== '.';
        const color = filled ? TETROMINOS[ch as TetrominoType].color : undefined;
        return (
          <div
            key={`${y}-${x}`}
            className={`${battle.cell} ${filled ? battle.filled : ''}`}
            style={{ backgroundColor: color, borderColor: 'rgba(255,255,255,0.1)', borderWidth: 1 }}
          />
        );
      }))}
    </div>
    {clear && <ClearFxLayer rows={clear.rows} drill={clear.drill} power={3} tier={clear.tier} />}
  </div>
);

/** 스킬 연출을 골라서 볼 수 있는 훈련장 */
export const TrainingScreen: React.FC = () => {
  const lang = useGameStore(s => s.settings.language);
  const setStatus = useGameStore(s => s.setStatus);
  const [cast, setCast] = useState<Demo | null>(null);
  const [clear, setClear] = useState<{ rows: number[]; drill: boolean; tier: number } | null>(null);
  const [freeze, setFreeze] = useState(0);
  const [stop, setStop] = useState<'on' | 'off' | null>(null);
  const [shields, setShields] = useState(0);
  const [guard, setGuard] = useState(false);
  const [shieldHit, setShieldHit] = useState(0);
  const [current, setCurrent] = useState<Family>('DRILL');
  const [free, setFree] = useState(false);
  const timers = useRef<number[]>([]);
  const seq = useRef(0);

  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  useEffect(() => clearTimers, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // F4는 자유 연습 판을 열고 닫는다. 자유 연습 중의 Esc는 연습만 닫는다.
      if (e.key === 'F4') {
        e.preventDefault();
        setFree(on => !on);
        return;
      }
      if (e.key !== 'Escape') return;
      setFree(on => {
        if (!on) setStatus('MENU');
        return false;
      });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setStatus]);

  /** 고른 스킬의 연출을 처음부터 다시 재생한다 */
  const play = (family: Family, tier: number) => {
    clearTimers();
    seq.current += 1;
    const id = `${family}-${tier}-${seq.current}`;
    setCurrent(family);
    setClear(null);
    setFreeze(0);
    setStop(null);
    setShields(0);
    setGuard(false);
    setCast({ id, family, tier });
    const wait = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms));

    wait(CAST_MS, () => setCast(null));

    if (family === 'DRILL') {
      const rows = DRILL_ROWS[tier];
      wait(DRILL_DELAY_MS, () => {
        setClear({ rows: Array.from({ length: rows }, (_, i) => TOTAL_HEIGHT - 1 - i), drill: true, tier });
        wait(DRILL_DELAY_MS + DRILL_FX_MS, () => setClear(null));
      });
    }

    if (family === 'GUARD') {
      const total = [0, 4, 12, 30, 100][tier];
      wait(DRILL_DELAY_MS, () => {
        setShields(total);
        if (tier >= 3) setGuard(true);
        // 두 번 막아 내는 모습을 보여준다
        wait(DRILL_DELAY_MS + 1200, () => { setShields(Math.max(0, total - 2)); setShieldHit(n => n + 1); });
        wait(DRILL_DELAY_MS + 2600, () => { setShields(Math.max(0, total - 5)); setShieldHit(n => n + 1); });
        wait(DRILL_DELAY_MS + FREEZE_DEMO_MS, () => { setShields(0); setGuard(false); });
      });
    }

    if (family === 'CHRONO') {
      wait(DRILL_DELAY_MS, () => {
        setFreeze(tier);
        if (tier >= 3) setStop('on');
        wait(DRILL_DELAY_MS + FREEZE_DEMO_MS, () => {
          setFreeze(0);
          setStop(cur => (cur === 'on' ? 'off' : cur));
          wait(DRILL_DELAY_MS + FREEZE_DEMO_MS + 900, () => setStop(null));
        });
      });
    }
  };


  return (
    <div className={`${battle.screen} ${styles.screen}`}>
      {stop && <TimeStopBackdrop state={stop} />}
      {guard && <GuardBackdrop />}
      {cast && <CastScene key={cast.id} family={cast.family} tier={cast.tier} lang={lang} />}

      <header className={styles.head}>
        <h1 className={start.title}>{tx(lang, '훈련장', 'Training')}</h1>
        <p className={start.sub}>
          {free
            ? tx(lang, '규칙 없는 연습 판이에요. 옆에서 감도를 바꾸면 바로 적용돼요.', 'A rule-free practice board. Tweak handling on the right and it applies at once.')
            : tx(lang, '스킬 연출을 골라서 볼 수 있어요. 전투에는 영향을 주지 않아요.', 'Preview any skill effect. Nothing here affects a run.')}
        </p>
        <button className={`btn ${styles.freeToggle}`} onClick={() => setFree(on => !on)}>
          <Pix icon={Gamepad} size={12} />
          {free ? tx(lang, '스킬 연출 보기', 'Skill preview') : tx(lang, '자유 연습', 'Free play')}
          <kbd>F4</kbd>
        </button>
      </header>

      {free && <FreePlay />}

      {!free && (
      <div className={styles.stage}>
        <div className={styles.boardSide}>
          <section className={`${battle.enemyBar} ${freeze ? `${battle.frozenBar} ${battle[`frozenT${freeze}`]}` : ''}`}>
            {freeze > 0 && <FreezeChains tier={freeze} secondsLeft={FREEZE_DEMO_MS / 1000} lang={lang} />}
            <div className={battle.enemyIcon}><FamilyGlyph id={current} size={48} /></div>
            <div className={battle.enemyInfo}>
              <div className={battle.enemyTitle}>
                <h2 className={battle.enemyName}>{tx(lang, '허수아비', 'Dummy')}</h2>
              </div>
            </div>
          </section>
          <div className={styles.boardRow}>
            <div className={battle.incoming}>
              {shields > 0 && (
                <div
                  key={shieldHit}
                  className={`${battle.shieldStack} ${shieldHit ? battle.shieldHit : ''}`}
                  style={{ height: `${(Math.min(shields, 20) / 20) * 100}%` }}
                  aria-hidden="true"
                >
                  {Array.from({ length: Math.min(shields, 20) }, (_, i) => (
                    <span key={i} className={battle.shieldPip} />
                  ))}
                </div>
              )}
              {shields > 0 && <span className={`${battle.shieldCount} num`}>{shields}</span>}
            </div>
            <DemoBoard clear={clear} />
          </div>
        </div>

        <div className={styles.list}>
          {FAMILIES.map(family => (
            <div key={family} className={styles.row} style={{ '--fam': FAMILY_COLOR[family] } as React.CSSProperties}>
              <div className={styles.rowHead}>
                <FamilyGlyph id={family} size={24} />
                <b>{FAMILY_META[family].name[lang]}</b>
              </div>
              <div className={styles.tiers}>
                {[1, 2, 3, 4].map(tier => (
                  <button
                    key={tier}
                    className={`btn ${styles.tierButton}`}
                    onClick={() => play(family, tier)}
                    title={FAMILY_META[family].skillDesc[tier - 1][lang]}
                  >
                    <Pix icon={Play} size={12} />
                    <span>Lv{tier * TIER_STEP}</span>
                    <em>{FAMILY_META[family].skills[tier - 1][lang]}</em>
                  </button>
                ))}
              </div>
            </div>
          ))}
          <p className={styles.note}>
            {tx(lang,
              '드릴과 시공은 판 위에서 바로 보여요. 나머지 계열은 시전 장면만 나와요.',
              'Drill and Chrono play out on the board. Other families show the cast scene only.')}
          </p>
        </div>
      </div>
      )}

      <footer className={start.foot}>
        <button className="btn btn-ghost" onClick={() => setStatus('MENU')}>
          <Pix icon={ArrowLeft} /> {tx(lang, '메뉴로', 'Back to menu')}
        </button>
      </footer>
    </div>
  );
};
