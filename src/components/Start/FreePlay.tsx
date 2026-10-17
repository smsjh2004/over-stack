import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Reload } from 'pixelarticons/react';
import { useGameStore } from '../../store/useGameStore';
import { tx } from '../../core/i18n';
import { LOCK_DELAY_MS, describeClear, useTetris } from '../../core/useTetris';
import type { LockEvent } from '../../core/useTetris';
import type { ClearInfo } from '../../core/TetrisEngine';
import { TOTAL_HEIGHT } from '../../core/constants';
import { uid } from '../../core/random';
import {
  BASE_META, BASE_STATS, ENDLESS_BASE_MAX_LEVEL, FAMILIES, FAMILY_COLOR, FAMILY_META, MASTERY_LEVEL,
  FAMILY_OF, emptyBaseLevels, emptyLevels, skillCharge, tierOf,
} from '../../core/battle/upgrades';
import type { BaseLevels, BaseStat, Family, Levels } from '../../core/battle/upgrades';
import { trinketEffects } from '../../core/items/effects';
import { useBattleSkills } from '../Battle/useBattleSkills';
import { CastScene, ClearFxLayer, FreezeChains, GuardBackdrop, TimeStopBackdrop } from '../Battle/SkillFx';
import { BoardCanvas, PiecePreview } from '../Battle/BoardCanvas';
import SettingsMenu from '../Settings/SettingsMenu';
import { DamageTable } from '../common/DamageTable';
import { FamilyGlyph, Pix } from '../common/GameIcons';
import battle from '../Battle/Battle.module.css';
import styles from './Training.module.css';

/**
 * 자유 연습: 규칙이 없는 테트리스 판.
 *
 * 적도, 방해줄도, 변형 규칙도 없다. 천장에 닿아도 판이 끝나지 않고 위쪽 절반만 지워진다.
 * 판 왼쪽에는 강화 패널을 두어, 골드 없이 레벨을 올려 가며 데미지를 재 볼 수 있다.
 * 오른쪽에는 설정 패널이 있어 DAS/ARR/SDR을 바꾸면서 바로 손에 맞는지 확인할 수 있다.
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

/** 데미지 숫자가 판 위에 떠 있는 시간 */
const POP_MS = 900;

/** 스킬 시전 컷신이 걸리는 시간. 그동안 블록이 떨어지지 않는다. */
const CAST_MS = 1500;
/** 드릴이 뚫기 시작할 때까지와, 뚫는 장면을 보여 주는 시간 */
const DRILL_DELAY_MS = 900;
const DRILL_FX_MS = 1400;
/** 줄 제거 연출이 남아 있는 시간 */
const CLEAR_FX_MS = 700;
/** 시간 정지나 시전 같은 것을 다시 재는 간격 */
const SKILL_TICK_MS = 100;

/** 장신구는 자유 연습에 없다. 전투와 같은 계산을 쓰되 빈 값으로 넘긴다. */
const NO_TRINKETS = trinketEffects([]);

type Fx = { id: string; rows: number[]; drill: boolean; power: number; tier?: number };

const formatTime = (ms: number) => {
  const total = Math.floor(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
};

type Pop = { id: number; text: string };

type RunProps = {
  speedMs: number;
  levels: Levels;
  baseLevels: BaseLevels;
};

/** 한 판. 초기화 버튼은 이 컴포넌트를 통째로 다시 만들어 기록까지 비운다. */
const FreeRun: React.FC<RunProps> = ({ speedMs, levels, baseLevels }) => {
  const lang = useGameStore(s => s.settings.language);
  const startedAt = useRef(0);
  const popId = useRef(0);
  const [elapsed, setElapsed] = useState(0);
  const [lines, setLines] = useState(0);
  const [pieces, setPieces] = useState(0);
  const [topOuts, setTopOuts] = useState(0);
  const [last, setLast] = useState<string | null>(null);
  const [damage, setDamage] = useState(0);
  const [best, setBest] = useState(0);
  const [combo, setCombo] = useState(0);
  const [pops, setPops] = useState<Pop[]>([]);
  const [now, setNow] = useState(() => Date.now());
  const [cast, setCast] = useState<{ id: string; family: Family; tier: number } | null>(null);
  const [clearFx, setClearFx] = useState<Fx | null>(null);
  /** 시전이 끝나는 시각. 그 전까지는 블록이 떨어지지 않는다. */
  const castUntil = useRef(0);
  const [castUntilAt, setCastUntilAt] = useState(0);

  // 강화 레벨이 바뀌어도 계산은 늘 최신 값으로 한다
  const levelsRef = useRef({ levels, baseLevels });
  useLayoutEffect(() => {
    levelsRef.current = { levels, baseLevels };
  });

  useEffect(() => {
    startedAt.current = Date.now();
    const id = setInterval(() => setElapsed(Date.now() - startedAt.current), TICK_MS);
    return () => clearInterval(id);
  }, []);

  /** 데미지를 기록하고 판 위에 숫자를 띄운다 */
  const addDamage = useCallback((dealt: number) => {
    if (dealt <= 0) return;
    setDamage(n => n + dealt);
    setBest(n => Math.max(n, dealt));
    const id = (popId.current += 1);
    setPops(list => [...list, { id, text: `${dealt}` }]);
    window.setTimeout(() => setPops(list => list.filter(p => p.id !== id)), POP_MS);
  }, []);

  // 스킬이 판을 바꿀 때 쓰는 손잡이. 아래 useTetris가 만들어 준다.
  const tetrisOps = useRef<{
    drillRows: (n: number) => ReturnType<typeof useTetris>['drillRows'] extends (n: number) => infer R ? R : never;
    convertGarbage: () => number;
    currentCombo: () => number;
    stackHeight: () => number;
  } | null>(null);

  const showClearFx = useCallback((rows: number[], power: number) => {
    if (rows.length === 0) return;
    const id = uid('clear');
    setClearFx({ id, rows, drill: false, power });
    window.setTimeout(() => setClearFx(cur => (cur?.id === id ? null : cur)), CLEAR_FX_MS);
  }, []);

  const onCast = useCallback((family: Family, tier: number) => {
    const id = uid('cast');
    const until = Date.now() + CAST_MS;
    castUntil.current = until;
    setCastUntilAt(until);
    setCast({ id, family, tier });
    window.setTimeout(() => setCast(cur => (cur?.id === id ? null : cur)), CAST_MS);
  }, []);

  const onDrill = useCallback((rows: number, tier: number) => {
    const until = Date.now() + DRILL_DELAY_MS + DRILL_FX_MS;
    castUntil.current = Math.max(castUntil.current, until);
    setCastUntilAt(cur => Math.max(cur, until));
    const id = uid('drill');
    window.setTimeout(() => {
      setClearFx({ id, rows: Array.from({ length: Math.min(rows, TOTAL_HEIGHT) }, (_, i) => TOTAL_HEIGHT - 1 - i), drill: true, power: 3, tier });
      window.setTimeout(() => setClearFx(cur => (cur?.id === id ? null : cur)), DRILL_FX_MS);
    }, DRILL_DELAY_MS);
  }, []);

  /**
   * 전투와 같은 스킬을 그대로 쓴다.
   * 적이 없으므로 때린 데미지는 기록으로만 쌓이고, 회복과 골드는 아무 데도 가지 않는다.
   */
  const skills = useBattleSkills({
    levels,
    baseLevels,
    lang,
    armor: false,
    tArmor: false,
    trinkets: NO_TRINKETS,
    playerHpRatio: () => 1,
    enemyHpRatio: () => 1,
    stackHeight: () => tetrisOps.current?.stackHeight() ?? 0,
    fighting: () => true,
    hitEnemy: addDamage,
    showFlash: text => setLast(text),
    drillRows: n => tetrisOps.current?.drillRows(n) ?? {},
    convertGarbage: () => tetrisOps.current?.convertGarbage() ?? 0,
    currentCombo: () => tetrisOps.current?.currentCombo() ?? -1,
    healPlayer: () => {},
    addGold: () => {},
    onCast,
    onDrill,
  });

  const onLock = useCallback((event: LockEvent) => {
    const info: ClearInfo = event.info;
    setPieces(n => n + 1);
    setCombo(Math.max(0, info.combo));

    // 스킬 블록을 놓으면 자동으로 발동한다. 전투와 같은 규칙이다.
    const family = info.pieceType !== 'CURSE' ? FAMILY_OF[info.pieceType] : null;
    if (family && skills.isReady(family)) window.setTimeout(() => skills.activateSkill(family), 0);
    skills.chargeFrom(info);
    skills.countClear(info, 0);

    if (info.lines === 0) return;
    setLines(n => n + info.lines);
    setLast(describeClear(info)?.text ?? null);
    addDamage(event.damage);
    showClearFx(info.rows, info.lines >= 4 || info.isTSpin ? 3 : 1);
  }, [skills, addDamage, showClearFx]);

  const onTopOut = useCallback(() => {
    // 성채를 들고 있으면 천장 충돌을 한 번 막는다
    if (skills.guardTopOut()) {
      setLast('GUARD');
      return;
    }
    setTopOuts(n => n + 1);
  }, [skills]);

  // 시간 정지와 시전 같은 것을 재려면 시계가 돌아야 한다
  useEffect(() => {
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      skills.tick(t);
    }, SKILL_TICK_MS);
    return () => clearInterval(id);
  }, [skills]);

  const tetris = useTetris({
    active: true,
    gravityMs: speedMs || 1000,
    previewCount: 5,
    holdLocked: false,
    computeDamage: skills.computeDamage,
    // 중력 끄기, 시간 정지, 스킬 시전 중에는 블록이 떨어지지 않는다
    frozen: speedMs === 0 || now < skills.fx.frozenUntil || now < castUntilAt,
    keepCombo: now < skills.fx.frenzyUntil,
    absorbGarbage: skills.absorbGarbage,
    mirrorIntervalMs: null,
    lockDelayMs: LOCK_DELAY_MS,
    hexEvery: 0,
    onLock,
    onTopOut,
  });

  const { drillRows, convertGarbage, currentCombo, stackHeight } = tetris;
  useEffect(() => {
    tetrisOps.current = { drillRows, convertGarbage, currentCombo, stackHeight };
  }, [drillRows, convertGarbage, currentCombo, stackHeight]);

  const seconds = elapsed / 1000;
  const pps = seconds > 1 ? pieces / seconds : 0;
  const dps = seconds > 1 ? damage / seconds : 0;

  return (
    <>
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
        {now < skills.fx.frozenUntil && (
          <div className={battle.box}>
            <div className={battle.boxTitle}>{tx(lang, '시간 정지', 'Time stop')}</div>
            <FreezeChains tier={skills.fx.chronoTier} secondsLeft={(skills.fx.frozenUntil - now) / 1000} lang={lang} />
          </div>
        )}
        <div className={battle.box}>
          <div className={battle.boxTitle}>{tx(lang, '데미지', 'Damage')}</div>
          <dl className={battle.statList}>
            <div><dt>{tx(lang, '합계', 'Total')}</dt><dd className="num">{damage}</dd></div>
            <div><dt>{tx(lang, '최고 한 방', 'Best hit')}</dt><dd className="num">{best}</dd></div>
            <div><dt>{tx(lang, '초당', 'Per second')}</dt><dd className="tnum">{dps.toFixed(1)}</dd></div>
            <div><dt>{tx(lang, '콤보', 'Combo')}</dt><dd className="num">{combo}</dd></div>
          </dl>
        </div>
      </div>

      {cast && <CastScene key={cast.id} family={cast.family} tier={cast.tier} lang={lang} />}
      {now < skills.fx.frozenUntil && skills.fx.chronoTier >= 3 && <TimeStopBackdrop state="on" />}
      {skills.fx.keepGuard > 0 && <GuardBackdrop />}

      <div className={battle.boardWrap}>
        <BoardCanvas grid={tetris.grid} activePiece={tetris.activePiece} ghostPiece={tetris.ghostPiece} now={0} shake={false} />
        {clearFx && <ClearFxLayer rows={clearFx.rows} drill={clearFx.drill} power={clearFx.power} tier={clearFx.tier} />}
        {last && <div className={styles.freeLast}>{last}</div>}
        <div className={styles.freePops} aria-hidden="true">
          {pops.map(p => <span key={p.id} className={`${styles.freePop} num`}>{p.text}</span>)}
        </div>
      </div>

      <div className={styles.freeSide}>
        <div className={battle.box}>
          <div className={battle.boxTitle}>NEXT</div>
          <div className={battle.nextList}>
            {tetris.nextQueue.map((type, i) => <PiecePreview key={i} type={type} />)}
          </div>
        </div>

        <div className={battle.box}>
          <div className={battle.boxTitle}>SKILL</div>
          <div className={battle.skillList}>
            {FAMILIES.map(f => {
              const tier = tierOf(levels[f]);
              const need = skillCharge(f, tier);
              const ready = need > 0 && skills.charges[f] >= need;
              const meta = FAMILY_META[f];
              return (
                <div
                  key={f}
                  className={`${battle.skill} ${ready ? battle.skillReady : ''}`}
                  title={tier > 0 ? meta.skillDesc[tier - 1][lang] : tx(lang, 'Lv5에 해금', 'Unlocks at Lv5')}
                >
                  <FamilyGlyph id={f} size={12} color={tier ? undefined : 'var(--text-3)'} />
                  <span className={battle.skillName}>
                    {tier > 0 ? meta.skills[tier - 1][lang] : `${meta.name[lang]} Lv${levels[f]}`}
                  </span>
                  {tier > 0 && (
                    <span className={battle.skillCharge} aria-hidden="true">
                      <span style={{ transform: `scaleX(${Math.min(1, skills.charges[f] / need)})` }} />
                    </span>
                  )}
                </div>
              );
            })}
          </div>
          <p className={styles.skillHint}>
            {tx(lang, '게이지가 차면 그 계열 블록을 놓을 때 저절로 터져요.', 'When the gauge fills, placing that family\'s piece fires the skill.')}
          </p>
        </div>

        {skills.fx.shields > 0 && (
          <div className={battle.box}>
            <div className={battle.boxTitle}>{tx(lang, '보호막', 'Shields')}</div>
            <div className={`${styles.upLevel} num`}>{skills.fx.shields}</div>
          </div>
        )}
      </div>
    </>
  );
};

type UpgradeProps = {
  levels: Levels;
  baseLevels: BaseLevels;
  setFamily: (family: Family, level: number) => void;
  setBase: (stat: BaseStat, level: number) => void;
  onAllMin: () => void;
  onAllMax: () => void;
};

/**
 * 강화 패널.
 *
 * 던전에서는 골드를 내고 한 단계씩 올린다. 여기에서는 값을 바로 바꿔 가며
 * 어느 강화가 어느 공격을 얼마나 올리는지 눈으로 비교한다.
 */
const UpgradePanel: React.FC<UpgradeProps> = ({ levels, baseLevels, setFamily, setBase, onAllMin, onAllMax }) => {
  const lang = useGameStore(s => s.settings.language);

  return (
    <div className={styles.freeUpgrade}>
      <div className={battle.box}>
        <div className={battle.boxTitle}>{tx(lang, '강화', 'Upgrades')}</div>

        <div className={styles.upRows}>
          {FAMILIES.map(family => (
            <div key={family} className={styles.upRow} style={{ '--fam': FAMILY_COLOR[family] } as React.CSSProperties}>
              <span className={styles.upName}>
                <FamilyGlyph id={family} size={12} />
                {FAMILY_META[family].name[lang]}
              </span>
              <span className={styles.upStep}>
                <button
                  className={styles.upButton}
                  onClick={() => setFamily(family, levels[family] - 1)}
                  disabled={levels[family] <= 0}
                  aria-label="-1"
                >−</button>
                <b className={`${styles.upLevel} num`}>{levels[family]}</b>
                <button
                  className={styles.upButton}
                  onClick={() => setFamily(family, levels[family] + 1)}
                  disabled={levels[family] >= MASTERY_LEVEL}
                  aria-label="+1"
                >+</button>
              </span>
            </div>
          ))}
        </div>

        <div className={styles.upRows}>
          {BASE_STATS.map(stat => (
            <div key={stat} className={styles.upRow}>
              <span className={styles.upName}>{BASE_META[stat].name[lang]}</span>
              <span className={styles.upStep}>
                <button
                  className={styles.upButton}
                  onClick={() => setBase(stat, baseLevels[stat] - 1)}
                  disabled={baseLevels[stat] <= 0}
                  aria-label="-1"
                >−</button>
                <b className={`${styles.upLevel} num`}>{baseLevels[stat]}</b>
                <button
                  className={styles.upButton}
                  onClick={() => setBase(stat, baseLevels[stat] + 1)}
                  disabled={baseLevels[stat] >= ENDLESS_BASE_MAX_LEVEL}
                  aria-label="+1"
                >+</button>
              </span>
            </div>
          ))}
        </div>

        <div className={styles.upButtons}>
          <button className={`btn ${styles.freeSpeed}`} onClick={onAllMin}>{tx(lang, '전부 0', 'All 0')}</button>
          <button className={`btn ${styles.freeSpeed}`} onClick={onAllMax}>{tx(lang, '전부 최대', 'All max')}</button>
        </div>
      </div>

      <div className={battle.box}>
        <div className={battle.boxTitle}>{tx(lang, '공격별 데미지', 'Damage by clear')}</div>
        <DamageTable levels={levels} baseLevels={baseLevels} lang={lang} compact />
      </div>
    </div>
  );
};

export const FreePlay: React.FC = () => {
  const lang = useGameStore(s => s.settings.language);
  const [speedMs, setSpeedMs] = useState(1000);
  const [runKey, setRunKey] = useState(0);
  // 강화는 판을 다시 시작해도 그대로 둔다. 같은 강화로 여러 번 재 볼 수 있다.
  const [levels, setLevels] = useState<Levels>(emptyLevels);
  const [baseLevels, setBaseLevels] = useState<BaseLevels>(emptyBaseLevels);

  const clamp = (value: number, max: number) => Math.max(0, Math.min(max, value));

  const setFamily = (family: Family, level: number) =>
    setLevels(cur => ({ ...cur, [family]: clamp(level, MASTERY_LEVEL) }));

  const setBase = (stat: BaseStat, level: number) =>
    setBaseLevels(cur => ({ ...cur, [stat]: clamp(level, ENDLESS_BASE_MAX_LEVEL) }));

  const allMin = () => {
    setLevels(emptyLevels());
    setBaseLevels(emptyBaseLevels());
  };

  const allMax = () => {
    setLevels(Object.fromEntries(FAMILIES.map(f => [f, MASTERY_LEVEL])) as Levels);
    setBaseLevels(Object.fromEntries(BASE_STATS.map(s => [s, ENDLESS_BASE_MAX_LEVEL])) as BaseLevels);
  };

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

        <div className={styles.freeBoard}>
          <UpgradePanel
            levels={levels}
            baseLevels={baseLevels}
            setFamily={setFamily}
            setBase={setBase}
            onAllMin={allMin}
            onAllMax={allMax}
          />
          <FreeRun key={runKey} speedMs={speedMs} levels={levels} baseLevels={baseLevels} />
        </div>
      </div>

      <div className={styles.freePanel}>
        <SettingsMenu embedded />
      </div>
    </div>
  );
};
