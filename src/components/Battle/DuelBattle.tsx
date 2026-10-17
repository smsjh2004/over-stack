import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowBarUp, ArrowRight, Clock, EyeOff, Fire, Heart, Lock, Pause, Shield, Snowflake, Skull, Sword, WarningDiamond, Zap } from 'pixelarticons/react';
import { useGameStore } from '../../store/useGameStore';
import { battleGold, useRunStore } from '../../store/useRunStore';
import { LOCK_DELAY_MS, useTetris, describeClear } from '../../core/useTetris';
import type { LockEvent } from '../../core/useTetris';
import {
  ARCHETYPES, ENRAGE_EXTRA_LINES, ENRAGE_INTERVAL_MULT, MODIFIERS, PHASE2_HP_RATIO, modifierParams, rollAttackLines,
} from '../../core/battle/encounters';
import type { Archetype, Encounter } from '../../core/battle/encounters';
import { DAMAGE, DAMAGE_PER_GARBAGE_LINE } from '../../core/battle/damage';
import { GRID_HEIGHT, TOTAL_HEIGHT } from '../../core/constants';
import { tx } from '../../core/i18n';
import { uid } from '../../core/random';
import { HpBar } from '../common/HpBar';
import { EnemyGlyph, FamilyGlyph, ModifierGlyph, Pix } from '../common/GameIcons';
import type { PixIconType } from '../common/GameIcons';
import { BASE_EFFECT, FAMILIES, FAMILY_META, FAMILY_OF, skillCharge, tierOf } from '../../core/battle/upgrades';
import type { Family } from '../../core/battle/upgrades';
import type { PieceKind } from '../../types/tetromino';
import type { KindCounts } from '../../core/TetrisEngine';
import { FRENZY_MS, useBattleSkills } from './useBattleSkills';
import { PENALTY_META, TRIAL_META, trialSpec } from '../../core/battle/trial';
import { BoardCanvas as TetrisBoard, PiecePreview } from './BoardCanvas';
import { CastScene, ClearFxLayer, FreezeChains, GuardBackdrop, StunOverlay, TimeStopBackdrop } from './SkillFx';
import { isDangerStack } from '../../core/battle/danger';
import { DamageTable } from '../common/DamageTable';
import { trinketEffects } from '../../core/items/effects';
import { TRINKET_BY_ID } from '../../core/items/trinkets';
import { TrinketGlyph } from '../common/ItemGlyph';
import { ItemTip } from '../common/ItemTip';
import { playSound, preloadSounds } from '../../core/audio';
import styles from './Battle.module.css';

type Phase = 'INTRO' | 'FIGHT' | 'WIN' | 'LOSE';
type Popup = { id: string; text: string; kind: 'damage' | 'big' | 'cancel' };
type ImpactKind = 'TETRIS' | 'TSPIN' | 'COMBO' | 'PERFECT';
type Impact = { id: string; text: string; kind: ImpactKind };

/** 대형 공격 연출 시간 */
const IMPACT_MS = 900;
/** 시간 붕괴(시공 3차)가 풀릴 때 배경이 서서히 돌아오는 시간 */
const TIME_STOP_FADE_MS = 900;
/** 정지가 이만큼 남으면 곧 풀린다는 뜻으로 깜빡인다 */
const TIME_STOP_WARN_MS = 2000;
/** 스킬 시전 컷신이 화면에 머무는 시간 */
const CAST_MS = 1500;
/** 줄 제거 연출이 남아 있는 시간 */
const CLEAR_FX_MS = 520;
/** 드릴 연출은 더 오래 끌고, 도는 동안 게임을 멈춘다 */
const DRILL_FX_MS = 1400;
/** 시전 컷신이 걷힐 때까지 기다렸다가 뚫기 시작한다 */
const DRILL_DELAY_MS = 900;
/** 이 데미지부터 줄 제거 연출을 보여준다 */
const CLEAR_FX_MIN_DAMAGE = 10;
/** 데미지에 따른 연출 세기 (1~3단계) */
const clearPower = (damage: number) => (damage >= 50 ? 3 : damage >= 25 ? 2 : 1);
/** 광폭화 연출이 화면에 남는 시간 */
const ENRAGE_FX_MS = 2200;
/** 이 콤보부터 대형 공격 연출 */
const IMPACT_COMBO = 3;

const impactOf = (info: LockEvent['info']): Impact | null => {
  const tspin = info.isTSpin && !info.isTSpinMini;
  if (info.lines === 0) return null;
  const names = ['', 'SINGLE', 'DOUBLE', 'TRIPLE'];
  let kind: ImpactKind | null = null;
  let text = '';
  if (info.isPerfectClear) { kind = 'PERFECT'; text = 'PERFECT CLEAR!'; }
  else if (tspin) { kind = 'TSPIN'; text = `T-SPIN ${names[info.lines] ?? ''}`.trim() + '!'; }
  else if (info.lines >= 4) { kind = 'TETRIS'; text = 'TETRIS!'; }
  else if (info.combo >= IMPACT_COMBO) { kind = 'COMBO'; text = `${info.combo} COMBO!`; }
  return kind ? { id: uid('impact'), text, kind } : null;
};
type TetrisOps = {
  drillRows: (n: number) => KindCounts;
  convertGarbage: () => number;
  currentCombo: () => number;
  plantBomb: (fuse: number) => boolean;
  tickBombs: () => number;
  queueGarbage: (lines: number) => void;
  stackHeight: () => number;
};

/** 3, 2, 1, 시작 */
const COUNT_STEP_MS = 700;
const COUNT_GO_MS = 500;
const TICK_MS = 100;

const ARCHETYPE_ICON: Record<Archetype, PixIconType> = {
  STANDARD: Sword, TANK: Shield, SWIFT: Zap, STRIKER: Sword,
  REGEN: Heart, FRENZY: Fire, IRONCLAD: Shield, BOMBER: ArrowBarUp,
};

/** 전투가 이만큼 지날 때마다 낙하가 빨라진다 */
const GRAVITY_RAMP_EVERY_MS = 20000;
/** 한 번에 오르는 비율 */
const GRAVITY_RAMP_STEP = 0.25;
/** 더는 오르지 않는 한계 (기본의 3배) */
const GRAVITY_RAMP_MAX = 2;
/** 낙하 간격이 더는 짧아지지 않는 하한 */
const GRAVITY_MIN_MS = 120;

/** 재생 유형은 이 시간 동안 맞지 않아야 회복을 시작한다 */
const REGEN_DELAY_MS = 3000;

const KIND_LABEL = {
  NORMAL: { KR: '전투', EN: 'BATTLE' },
  ELITE: { KR: '엘리트', EN: 'ELITE' },
  BOSS: { KR: '보스', EN: 'BOSS' },
};

const formatTime = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}.${Math.floor((ms % 1000) / 100)}`;
};

const Duel: React.FC<{ encounter: Encounter }> = ({ encounter }) => {
  const lang = useGameStore(s => s.settings.language);
  const effects = useGameStore(s => s.settings.effects);
  const hp = useRunStore(s => s.hp);
  const maxHp = useRunStore(s => s.maxHp);
  const damagePlayer = useRunStore(s => s.damagePlayer);
  const finishEncounter = useRunStore(s => s.finishEncounter);
  const finishTrial = useRunStore(s => s.finishTrial);
  const levels = useRunStore(s => s.levels);
  const baseLevels = useRunStore(s => s.baseLevels);
  const healPlayer = useRunStore(s => s.healPlayer);
  const addGold = useRunStore(s => s.addGold);
  const trinkets = useRunStore(s => s.trinkets);
  // 시작 특전이 이 런 내내 걸어 두는 제약들
  const topOutMult = useRunStore(s => s.topOutMult);
  const lockHold = useRunStore(s => s.lockHold);
  const previewLimit = useRunStore(s => s.previewLimit);
  const gravityMult = useRunStore(s => s.gravityMult);
  // 지니고 있는 장신구를 한 번만 합쳐 둔다
  const tr = useMemo(() => trinketEffects(trinkets), [trinkets]);

  const params = modifierParams(encounter.act);
  const [phase2, setPhase2] = useState(false);
  const activeMods = phase2 ? [...encounter.modifiers, ...encounter.phase2Modifiers] : encounter.modifiers;
  const mods = new Set(activeMods);
  const arch = encounter.archetype ? ARCHETYPES[encounter.archetype] : null;

  const [phase, setPhase] = useState<Phase>('INTRO');
  // 모든 전투는 설명 화면을 먼저 보여준다.
  // 엘리트·보스는 변형 규칙을, 일반 몬스터는 유형(튼튼함 등)을 알려준다.
  const [introStep, setIntroStep] = useState<'BRIEF' | 'COUNT'>('BRIEF');
  const [count, setCount] = useState(3);
  const [enemyHp, setEnemyHp] = useState(encounter.maxHp);
  // 지금 쌓인 콤보와, 공격할 때마다 튀는 연출을 위한 카운터
  const [combo, setCombo] = useState(0);
  const [comboTick, setComboTick] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [nextLines, setNextLines] = useState(() => rollAttackLines(encounter));
  const [popups, setPopups] = useState<Popup[]>([]);
  const [action, setAction] = useState<{ id: string; text: string; type: string } | null>(null);
  const [flash, setFlash] = useState<{ id: string; text: string } | null>(null);
  const [shake, setShake] = useState(false);
  const [enemyHit, setEnemyHit] = useState(0);
  const [topOuts, setTopOuts] = useState(0);
  const [startedAt, setStartedAt] = useState(0);
  const [endedAt, setEndedAt] = useState(0);
  const [gauge, setGauge] = useState(0);
  const [enrageClock, setEnrageClock] = useState(0);
  // 광폭화에 들어간 순간 잠깐 크게 연출한다
  const [enrageFx, setEnrageFx] = useState<string | null>(null);
  // 스킬 시전 컷신. 도는 동안에는 낙하와 적 공격이 멈춘다.
  const [cast, setCast] = useState<{ id: string; family: Family; tier: number } | null>(null);
  // 컷신이 끝나는 시각. 렌더에서 읽을 수 있게 상태로도 둔다.
  const [castUntilAt, setCastUntilAt] = useState(0);
  // 시간 붕괴 배경. 정지가 끝나면 잠깐 남아서 서서히 풀린다.
  const [timeStop, setTimeStop] = useState<'on' | 'off' | null>(null);
  const [prevDeepStop, setPrevDeepStop] = useState(false);
  const castUntil = useRef(0);
  const [impact, setImpact] = useState<Impact | null>(null);
  const [impactCount, setImpactCount] = useState(0);
  // 데미지가 없어도 체력바에 흰 섬광과 잔상을 한 번 준다
  const [barFlash, setBarFlash] = useState(0);
  // 방벽이 공격을 막은 횟수. 늘어날 때마다 공격 게이지가 금색으로 번쩍인다.
  const [shieldTick, setShieldTick] = useState(0);
  // 시련의 방. 적을 때리는 대신 과제를 풀고 빠져나간다.
  const trial = encounter.trial;
  const spec = trialSpec(encounter.act);
  // 과제 진행도: 지운 줄, 캔 보물, 해체한 폭탄, T-스핀·테트리스 횟수
  const [progress, setProgress] = useState(0);
  // 폭탄이 터진 횟수 (정해진 수를 넘기면 실패)
  const [blown, setBlown] = useState(0);
  // 폭탄 해체: 블록을 몇 개 놓았는가
  const locksRef = useRef(0);
  const progressRef = useRef(0);
  const blownRef = useRef(0);
  const trialDoneRef = useRef(false);
  const trialRef = useRef(trial);
  const specRef = useRef(spec);
  useEffect(() => {
    trialRef.current = trial;
    specRef.current = spec;
  });
  // 줄이 지워질 때 그 줄 자리에서 터지는 연출
  const [clearFx, setClearFx] = useState<{ id: string; rows: number[]; drill: boolean; power: number; tier?: number } | null>(null);

  const enemyHpRef = useRef(encounter.maxHp);
  const gaugeMs = useRef(0);
  const lastTick = useRef(0);
  const nextLinesRef = useRef(nextLines);
  const phaseRef = useRef<Phase>('INTRO');
  const enrageMsRef = useRef(0);
  const enragedRef = useRef(false);
  const tetrisOps = useRef<TetrisOps | null>(null);
  const lastHitAt = useRef(0);
  const attackCount = useRef(0);
  const frenziedRef = useRef(false);
  const phase2Ref = useRef(false);
  const [frenzied, setFrenzied] = useState(false);
  const [attacksDone, setAttacksDone] = useState(0);

  useEffect(() => {
    preloadSounds([
      'move', 'rotate', 'hold', 'harddrop', 'lock',
      'clear1', 'clear2', 'clear3', 'tetris', 'tspin', 'perfect',
      'hit', 'hitbig', 'garbage', 'shield', 'shieldbreak',
      'skillready', 'cast', 'topout', 'win', 'lose',
    ]);
  }, []);

  const changePhase = useCallback((next: Phase) => {
    phaseRef.current = next;
    setPhase(next);
    if (next === 'WIN' || next === 'LOSE') {
      setEndedAt(Date.now());
      playSound(next === 'WIN' ? 'win' : 'lose');
    }
  }, []);

  const pushPopup = useCallback((text: string, kind: Popup['kind']) => {
    const id = uid('pop');
    setPopups(p => [...p, { id, text, kind }]);
    window.setTimeout(() => setPopups(p => p.filter(x => x.id !== id)), 900);
  }, []);

  const showFlash = useCallback((text: string) => {
    const id = uid('flash');
    setFlash({ id, text });
    window.setTimeout(() => setFlash(f => (f?.id === id ? null : f)), 1400);
  }, []);

  const hitEnemy = useCallback((damage: number, big = false) => {
    if (damage <= 0 || phaseRef.current !== 'FIGHT') return;
    enemyHpRef.current = Math.max(0, enemyHpRef.current - damage);
    lastHitAt.current = Date.now();
    setEnemyHp(Math.ceil(enemyHpRef.current));
    setEnemyHit(n => n + 1);
    pushPopup(`-${damage}`, big ? 'big' : 'damage');
    if (enemyHpRef.current <= 0) changePhase('WIN');
  }, [pushPopup, changePhase]);

  const showClearFx = useCallback((rows: number[], power: number, drill = false) => {
    if (rows.length === 0) return;
    const id = uid('clear');
    setClearFx({ id, rows, drill, power });
    window.setTimeout(() => setClearFx(cur => (cur?.id === id ? null : cur)), CLEAR_FX_MS);
  }, []);

  const onDrill = useCallback((rows: number, tier: number) => {
    // 드릴은 아래에서부터 뚫는다. 뚫는 동안 낙하와 적 공격을 멈춘다.
    const until = Date.now() + DRILL_DELAY_MS + DRILL_FX_MS;
    castUntil.current = Math.max(castUntil.current, until);
    setCastUntilAt(cur => Math.max(cur, until));
    const id = uid('drill');
    // 시전 컷신이 걷힌 뒤에 뚫는 장면을 보여준다
    window.setTimeout(() => {
      setClearFx({ id, rows: Array.from({ length: Math.min(rows, TOTAL_HEIGHT) }, (_, i) => TOTAL_HEIGHT - 1 - i), drill: true, power: 3, tier });
      window.setTimeout(() => setClearFx(cur => (cur?.id === id ? null : cur)), DRILL_FX_MS);
    }, DRILL_DELAY_MS);
  }, []);

  const onCast = useCallback((family: Family, tier: number) => {
    const id = uid('cast');
    const until = Date.now() + CAST_MS;
    castUntil.current = until;
    setCastUntilAt(until);
    playSound('cast');
    setCast({ id, family, tier });
    window.setTimeout(() => setCast(cur => (cur?.id === id ? null : cur)), CAST_MS);
  }, []);

  const skills = useBattleSkills({
    levels,
    baseLevels,
    lang,
    armor: mods.has('ARMOR'),
    tArmor: mods.has('T_ARMOR'),
    trinkets: tr,
    playerHpRatio: () => (maxHp > 0 ? hp / maxHp : 1),
    stackHeight: () => tetrisOps.current?.stackHeight() ?? 0,
    enemyHpRatio: () => (encounter.maxHp > 0 ? enemyHpRef.current / encounter.maxHp : 1),
    fighting: () => phaseRef.current === 'FIGHT',
    hitEnemy,
    showFlash,
    drillRows: n => tetrisOps.current?.drillRows(n) ?? {},
    convertGarbage: () => tetrisOps.current?.convertGarbage() ?? 0,
    currentCombo: () => tetrisOps.current?.currentCombo() ?? -1,
    healPlayer,
    addGold,
    onCast,
    onDrill,
  });
  const { chargeFrom, countClear, guardTopOut, absorbGarbage, tick: skillTick, isFrozen, isStunned, isFrenzied, isReady, activateSkill } = skills;
  // 시공 3차 정지 동안에는 세상이 멈춘 듯한 배경을 깐다
  const deepStop = phase === 'FIGHT' && skills.fx.chronoTier >= 3 && now < skills.fx.frozenUntil;
  // 2초 남으면 곧 풀린다는 뜻으로 깜빡인다
  const stopEnding = deepStop && skills.fx.frozenUntil - now <= TIME_STOP_WARN_MS;
  if (deepStop !== prevDeepStop) {
    setPrevDeepStop(deepStop);
    setTimeStop(deepStop ? 'on' : 'off');
  }
  // 풀린 뒤에는 잠깐 남았다가 사라진다
  useEffect(() => {
    if (timeStop !== 'off') return;
    const timer = window.setTimeout(() => setTimeStop(cur => (cur === 'off' ? null : cur)), TIME_STOP_FADE_MS);
    return () => clearTimeout(timer);
  }, [timeStop]);
  const familyOf = (type: PieceKind | null | undefined) => (type && type !== 'CURSE' ? FAMILY_OF[type] : null);

  const onLock = useCallback(({ info, damage, canceled, garbageTaken, garbageBlocked }: LockEvent) => {
    // 줄을 지울 때마다 콤보를 갱신한다. 연쇄 유지 중에는 줄을 못 지워도 콤보가 남는다.
    if (info.lines > 0) {
      setCombo(info.combo);
      setComboTick(n => n + 1);
    } else if (!isFrenzied(Date.now())) {
      setCombo(0);
    }
    // 테트리스, T-스핀, 3콤보 이상, 퍼펙트는 화면 전체가 흔들리는 대형 공격 연출
    // 데미지도 상쇄도 없는 공격은 연출을 주지 않는다 (줄을 못 지운 T-스핀 등)
    const hit = damage > 0 || canceled > 0;
    const big = phaseRef.current === 'FIGHT' && hit ? impactOf(info) : null;
    if (big) {
      setImpact(big);
      setImpactCount(n => n + 1);
      setBarFlash(n => n + 1);
      window.setTimeout(() => setImpact(cur => (cur?.id === big.id ? null : cur)), IMPACT_MS);
    }
    // 약한 공격은 연출을 주지 않는다. 데미지가 클수록 연출이 커진다.
    const power = damage + canceled * DAMAGE_PER_GARBAGE_LINE;
    if (info.lines > 0 && power >= CLEAR_FX_MIN_DAMAGE) showClearFx(info.rows, clearPower(power));
    const desc = describeClear(info);
    if (desc) {
      const combo = info.combo > 0 ? ` · ${info.combo} Combo` : '';
      setAction({ id: uid('act'), text: `${desc.text}${combo}${info.isPerfectClear ? ' · PERFECT' : ''}`, type: desc.type });
    }
    // 특수 전투 규칙
    // 시련: 과제 진행을 센다
    const t = trialRef.current;
    if (t && phaseRef.current === 'FIGHT' && !trialDoneRef.current) {
      const sp = specRef.current;
      let gained = 0;
      if (t === 'BOMB') {
        locksRef.current += 1;
        const ops = tetrisOps.current;
        const exploded = ops?.tickBombs() ?? 0;
        if (exploded > 0) {
          blownRef.current += exploded;
          setBlown(blownRef.current);
          ops?.queueGarbage(exploded * 3);
          showFlash(tx(lang, `폭탄 폭발! (${blownRef.current}/${sp.bombAllowed})`, `Bomb! (${blownRef.current}/${sp.bombAllowed})`));
        }
        gained = info.defused;
        if (gained > 0) showFlash(tx(lang, `폭탄 ${gained}개 해체`, `${gained} bomb(s) defused`));
        if (locksRef.current % sp.bombEvery === 0) ops?.plantBomb(sp.bombFuse);
      }
      if (t === 'DIG') gained = info.treasures;
      if (t === 'SPRINT') gained = info.lines;
      if (t === 'PUZZLE') gained = (info.isTSpin && !info.isTSpinMini && info.lines > 0) || info.lines === 4 ? 1 : 0;
      if (gained > 0) {
        progressRef.current += gained;
        setProgress(progressRef.current);
      }
      const goal = t === 'BOMB' ? sp.bombGoal : t === 'DIG' ? sp.digTreasures : t === 'SPRINT' ? sp.sprintLines : sp.puzzleGoal;
      if (progressRef.current >= goal) {
        trialDoneRef.current = true;
        changePhase('WIN');
      } else if (t === 'BOMB' && blownRef.current >= sp.bombAllowed) {
        trialDoneRef.current = true;
        changePhase('LOSE');
      }
    }

    // 스킬 블록을 놓으면 자동 발동. 새 블록이 나온 뒤에 발동해야 드릴 등이 보드를 안전하게 바꾼다.
    // 게이지는 발동 판정 뒤에 채운다. 준비됐다는 표시를 한 번 보고 나서 다음 블록으로 쓰게 한다.
    const fam = info.pieceType !== 'CURSE' ? FAMILY_OF[info.pieceType] : null;
    if (fam && isReady(fam)) window.setTimeout(() => activateSkill(fam), 0);
    chargeFrom(info);
    // 장신구가 세는 것들 (T-스핀 횟수, 상쇄 횟수)
    countClear(info, canceled);
    // 철벽: 줄 제거 데미지를 한 번에 일정량 깎는다
    const armor = arch?.flatArmor ?? 0;
    if (armor > 0 && damage > 0) {
      const dealt = Math.max(0, damage - armor);
      if (dealt < damage) pushPopup(tx(lang, `철벽 -${damage - dealt}`, `Ironclad -${damage - dealt}`), 'cancel');
      hitEnemy(dealt, !!big);
    } else {
      hitEnemy(damage, !!big);
    }
    if (canceled > 0) pushPopup(tx(lang, `상쇄 ${canceled}`, `Blocked ${canceled}`), 'cancel');
    if (garbageBlocked > 0) {
      pushPopup(tx(lang, `방벽 ${garbageBlocked}줄 막음`, `Shield blocked ${garbageBlocked}`), 'cancel');
      setShieldTick(n => n + 1);
    }
    if (garbageTaken > 0) {
      // 거울 조각: 맞은 방해줄만큼 적에게 되돌려준다
      if (tr.garbageThorns > 0) hitEnemy(garbageTaken * tr.garbageThorns);
      setShake(true);
      window.setTimeout(() => setShake(false), 300);
    }
  }, [lang, pushPopup, hitEnemy, chargeFrom, countClear, arch, isReady, activateSkill, showClearFx, isFrenzied, showFlash, changePhase, tr.garbageThorns]);

  const onTopOut = useCallback(() => {
    if (phaseRef.current !== 'FIGHT') return;
    if (trialRef.current) {
      if (trialDoneRef.current) return;
      trialDoneRef.current = true;
      changePhase('LOSE');
      return;
    }
    if (guardTopOut()) {
      showFlash(tx(lang, '불굴의 성채가 충돌을 막았다', 'The Keep held the top out'));
      return;
    }
    // 재가 된 부적은 피해를 줄이고, 유리 심장은 늘린다
    const dmg = Math.round(maxHp * tr.topOutRatio * topOutMult);
    const left = damagePlayer(dmg);
    setTopOuts(n => n + 1);
    showFlash(tx(lang, `천장 충돌, 체력 -${dmg}`, `Top out, -${dmg} HP`));
    if (left <= 0) changePhase('LOSE');
  }, [damagePlayer, maxHp, tr.topOutRatio, topOutMult, lang, showFlash, changePhase, guardTopOut]);

  /**
   * 지금 낙하 간격 (2026-09-30).
   *
   * 전투가 길어질수록 블록이 빨리 떨어진다. 오래 끌수록 판이 조여 오게 해서,
   * 방해줄을 상쇄하며 버티기만 하는 싸움이 끝없이 이어지지 않게 한다.
   */
  const fightMs = startedAt > 0 ? Math.max(0, (endedAt || now) - startedAt) : 0;
  const pressureMul = 1 + Math.min(
    GRAVITY_RAMP_MAX,
    GRAVITY_RAMP_STEP * Math.floor(fightMs / GRAVITY_RAMP_EVERY_MS),
  );
  const gravityMs = Math.max(
    GRAVITY_MIN_MS,
    Math.round((mods.has('HASTE') ? 1000 / params.hasteMul : 1000) / (gravityMult * pressureMul)),
  );

  const onMirror = useCallback(() => showFlash(tx(lang, '거울 반전', 'Mirrored')), [lang, showFlash]);

  const tetris = useTetris({
    active: phase === 'FIGHT',
    gravityMs,
    previewCount: Math.min(mods.has('PREVIEW_LOCK') ? params.previewCount : 5, previewLimit || 5),
    holdLocked: mods.has('HOLD_LOCK') || lockHold,
    computeDamage: skills.computeDamage,
    frozen: now < skills.fx.frozenUntil || now < castUntilAt,
    keepCombo: now < skills.fx.frenzyUntil,
    absorbGarbage,
    mirrorIntervalMs: mods.has('MIRROR') ? params.mirrorMs : null,
    lockDelayMs: mods.has('STICKY') ? 0 : LOCK_DELAY_MS,
    hexEvery: mods.has('HEX') ? params.hexEvery : 0,
    bagExtra: tr.bagExtra,
    onLock,
    onTopOut,
    onMirror,
  });
  const { queueGarbage, drillRows, convertGarbage, currentCombo, seedDig, plantBomb, tickBombs, stackHeight } = tetris;
  useEffect(() => {
    tetrisOps.current = { drillRows, convertGarbage, currentCombo, plantBomb, tickBombs, queueGarbage, stackHeight };
  }, [drillRows, convertGarbage, currentCombo, plantBomb, tickBombs, queueGarbage, stackHeight]);

  // 이번 시련의 목표 수치
  const trialGoal = trial === 'BOMB' ? spec.bombGoal
    : trial === 'DIG' ? spec.digTreasures
      : trial === 'SPRINT' ? spec.sprintLines
        : spec.puzzleGoal;

  // 시련 제한 시간. 시련의 징표와 모래시계가 늘려 준다.
  const trialSeconds = spec.seconds + tr.trialSeconds;
  // 시련에 남은 시간. 다 되면 실패로 끝난다.
  const trialLeft = trial && startedAt > 0
    ? Math.max(0, trialSeconds - (now - startedAt) / 1000)
    : 0;
  useEffect(() => {
    if (!trial || phase !== 'FIGHT' || startedAt === 0) return;
    // 도중에 시간이 늘어나도 시작 시각을 기준으로 다시 잡는다
    const timer = window.setTimeout(() => {
      if (trialDoneRef.current) return;
      trialDoneRef.current = true;
      changePhase('LOSE');
    }, Math.max(0, startedAt + trialSeconds * 1000 - Date.now()));
    return () => clearTimeout(timer);
  }, [trial, phase, startedAt, trialSeconds, changePhase]);

  // 발굴: 시련이 시작되면 방해줄을 깔고 보물을 묻는다
  useEffect(() => {
    if (phase !== 'FIGHT' || trial !== 'DIG') return;
    seedDig(spec.digRows, spec.digTreasures);
  }, [phase, trial, seedDig, spec.digRows, spec.digTreasures]);

  // 카운트다운 3, 2, 1, 시작 → 전투
  useEffect(() => {
    if (phase !== 'INTRO' || introStep !== 'COUNT') return;
    const timers = [1, 2, 3].map(i => window.setTimeout(() => setCount(3 - i), COUNT_STEP_MS * i));
    timers.push(window.setTimeout(() => {
      const t = Date.now();
      setStartedAt(t);
      setNow(t);
      changePhase('FIGHT');
    }, COUNT_STEP_MS * 3 + COUNT_GO_MS));
    return () => timers.forEach(clearTimeout);
  }, [phase, introStep, changePhase]);

  // 설명 화면은 Enter / Space로 넘긴다
  useEffect(() => {
    if (introStep !== 'BRIEF') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      setIntroStep('COUNT');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [introStep]);

  // 적 공격 게이지. 시련의 방에는 적이 없어서 돌리지 않는다.
  useEffect(() => {
    if (phase !== 'FIGHT' || trial) return;
    lastTick.current = Date.now();
    lastHitAt.current = Date.now();
    const interval = window.setInterval(() => {
      const t = Date.now();
      const dt = t - lastTick.current;
      lastTick.current = t;
      skillTick(t);
      // 시간 정지와 스킬 시전 중에는 적의 공격과 광폭화 시계가 멈춘다. 기절은 공격만 멈춘다.
      if (!isFrozen(t) && t >= castUntil.current) {
        if (encounter.enrageMs) {
          enrageMsRef.current += dt;
          setEnrageClock(enrageMsRef.current);
          if (!enragedRef.current && enrageMsRef.current >= encounter.enrageMs) {
            enragedRef.current = true;
            const fxId = uid('enrage');
            setEnrageFx(fxId);
            window.setTimeout(() => setEnrageFx(cur => (cur === fxId ? null : cur)), ENRAGE_FX_MS);
          }
        }
        if (!isStunned(t)) gaugeMs.current += dt;
        // 재생: 한동안 맞지 않으면 체력 회복
        const hp = enemyHpRef.current;
        if (arch?.regenPerSec && hp > 0 && hp < encounter.maxHp && t - lastHitAt.current >= REGEN_DELAY_MS) {
          enemyHpRef.current = Math.min(encounter.maxHp, hp + encounter.maxHp * arch.regenPerSec * dt / 1000);
          setEnemyHp(Math.ceil(enemyHpRef.current));
        }
      }
      // 최종 보스 2페이즈: 체력 절반에서 변형 규칙 추가
      if (encounter.phase2Modifiers.length > 0 && !phase2Ref.current && enemyHpRef.current > 0
        && enemyHpRef.current <= encounter.maxHp * PHASE2_HP_RATIO) {
        phase2Ref.current = true;
        setPhase2(true);
        const added = encounter.phase2Modifiers.map(m => MODIFIERS[m].name[lang]).join(', ');
        showFlash(tx(lang, `2페이즈! ${added} 추가`, `Phase 2! ${added} added`));
      }
      // 광란: 체력이 낮아지면 공격이 빨라진다
      if (arch?.frenzyBelow && !frenziedRef.current && enemyHpRef.current > 0 && enemyHpRef.current <= encounter.maxHp * arch.frenzyBelow) {
        frenziedRef.current = true;
        setFrenzied(true);
        showFlash(tx(lang, `${encounter.enemy.name.KR} 광란!`, `${encounter.enemy.name.EN} goes into a frenzy!`));
      }
      const attackEvery = encounter.attackIntervalMs
        * (enragedRef.current ? ENRAGE_INTERVAL_MULT : 1)
        * (frenziedRef.current ? arch?.frenzyMul ?? 1 : 1);
      if (gaugeMs.current >= attackEvery) {
        gaugeMs.current = 0;
        attackCount.current += 1;
        setAttacksDone(attackCount.current);
        // 폭격: n번째 공격마다 방해줄 2배
        const bombard = !!arch?.bombardEvery && attackCount.current % arch.bombardEvery === 0;
        queueGarbage((nextLinesRef.current + (enragedRef.current ? ENRAGE_EXTRA_LINES : 0)) * (bombard ? 2 : 1));
        const roll = rollAttackLines(encounter);
        nextLinesRef.current = roll;
        setNextLines(roll);
      }
      setNow(t);
      setGauge(gaugeMs.current);
    }, TICK_MS);
    return () => clearInterval(interval);
  }, [phase, trial, encounter, arch, queueGarbage, skillTick, isFrozen, isStunned, lang, showFlash]);

  // 개발용 치트: F9 = 적 즉시 처치, F6 = 작은 타격, F7 = 대형 공격 연출 시험 (테트리스 → T-스핀 → 콤보 → 퍼펙트 순)
  const testImpact = useRef(0);
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const onKey = (e: KeyboardEvent) => {
      if (phaseRef.current !== 'FIGHT') return;
      if (e.key === 'F9') {
        enemyHpRef.current = 0;
        setEnemyHp(0);
        changePhase('WIN');
      }
      if (e.key === 'F6') {
        onLock({
          info: { lines: 1, rows: [TOTAL_HEIGHT - 1], isTSpin: false, isTSpinMini: false, isPerfectClear: false, combo: 0, pieceType: 'I', kinds: {}, treasures: 0, defused: 0 },
          damage: 7, canceled: 0, garbageTaken: 0, garbageBlocked: 0,
        });
      }
      if (e.key === 'F7') {
        const n = testImpact.current++ % 5;
        onLock({
          info: {
            lines: [4, 2, 2, 4, 0][n], rows: [TOTAL_HEIGHT - 1, TOTAL_HEIGHT - 2, TOTAL_HEIGHT - 3, TOTAL_HEIGHT - 4].slice(0, [4, 2, 2, 4, 0][n]),
            isTSpin: n === 1 || n === 4, isTSpinMini: false, isPerfectClear: n === 3,
            combo: n === 2 ? 4 : 0, pieceType: n === 1 || n === 4 ? 'T' : 'I', kinds: {}, treasures: 0, defused: 0,
          },
          damage: n === 4 ? 0 : 10, canceled: 0, garbageTaken: 0, garbageBlocked: 0,
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [changePhase, onLock]);

  const elapsed = phase === 'INTRO' ? 0 : Math.max(0, (endedAt || now) - startedAt);
  const result = phase === 'WIN' ? battleGold(encounter, elapsed, topOuts) : null;

  const finish = useCallback(() => {
    // 시련은 실패해도 런이 끝나지 않는다. 보상이나 대가만 치르고 던전으로 돌아간다.
    if (trial) {
      if (phase === 'WIN' || phase === 'LOSE') finishTrial(phase === 'WIN');
      return;
    }
    if (phase === 'WIN') finishEncounter({ won: true, timeMs: elapsed, topOuts });
    if (phase === 'LOSE') finishEncounter({ won: false, timeMs: elapsed, topOuts });
  }, [phase, elapsed, topOuts, finishEncounter, trial, finishTrial]);

  useEffect(() => {
    if (phase !== 'WIN' && phase !== 'LOSE') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter') finish();
    };
    // 하드드롭 연타가 결과 화면을 바로 넘기지 않도록 Enter만 받는다.
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, finish]);

  const enraged = !!encounter.enrageMs && enrageClock >= encounter.enrageMs;
  const attackInterval = encounter.attackIntervalMs
    * (enraged ? ENRAGE_INTERVAL_MULT : 1)
    * (frenzied ? arch?.frenzyMul ?? 1 : 1);
  const nextIsBombard = !!arch?.bombardEvery && (attacksDone + 1) % arch.bombardEvery === 0;
  const shownLines = (nextLines + (enraged ? ENRAGE_EXTRA_LINES : 0)) * (nextIsBombard ? 2 : 1);
  const gaugeRatio = Math.min(1, gauge / attackInterval);
  const secondsToAttack = Math.max(0, (attackInterval - gauge) / 1000);
  const { fx, charges } = skills;
  const frozenLeft = Math.max(0, fx.frozenUntil - now) / 1000;
  const frenzyLeft = Math.max(0, fx.frenzyUntil - now) / 1000;
  // 콤보 1당 늘어나는 데미지 비율과, 연쇄 유지 스킬의 전체 시간
  const comboRate = DAMAGE.COMBO_RATE + baseLevels.COMBO * BASE_EFFECT.COMBO_PER_LEVEL;
  const frenzyTotal = FRENZY_MS[fx.berserkTier] || 1;
  const stunLeft = Math.max(0, fx.stunUntil - now) / 1000;
  const enrageLeft = encounter.enrageMs ? Math.max(0, (encounter.enrageMs - enrageClock) / 1000) : 0;
  const readyOf = (type: PieceKind | null | undefined) => {
    const fam = familyOf(type);
    if (!fam) return false;
    const need = skillCharge(fam, tierOf(levels[fam]));
    return need > 0 && charges[fam] >= need;
  };
  const name = encounter.enemy.name[lang];
  // 스킬 연출이 도는 동안에는 데미지 숫자와 방해줄 막대를 감춘다
  const casting = !!cast || !!clearFx?.drill;
  // 방벽이 남아 있으면 다음 공격 중 몇 줄을 막아 내는지 미리 보여준다
  const shieldBlocks = Math.min(shownLines, fx.shields);
  const frozen = phase === 'FIGHT' && now < fx.frozenUntil;
  // 기절 중에는 정보줄 전체를 덮어서 크게 알린다
  const stunned = phase === 'FIGHT' && stunLeft > 0;
  const frozenLeftSec = Math.max(0, (fx.frozenUntil - now) / 1000);
  // 블록이 천장 가까이 쌓이면 화면 전체로 위험을 알린다
  const danger = phase === 'FIGHT' && isDangerStack(tetris.grid);
  // 이펙트 강도. 흔들림과 화면을 덮는 연출을 단계별로 줄인다.
  const shakeOn = effects === 'HIGH';
  const overlayOn = effects === 'HIGH' || effects === 'MEDIUM';
  // 끄기: 꾸미는 연출을 모두 빼고 게임에 필요한 표시만 남긴다
  const fxOn = effects !== 'OFF';
  // 매번 새로 만들면 HpBar의 memo가 소용없어진다
  const hpLabel = useMemo(() => <><Pix icon={Heart} size={12} color="var(--danger)" /> {tx(lang, '내 체력', 'Your HP')}</>, [lang]);

  return (
    <div className={`${styles.screen} ${encounter.kind === 'BOSS' ? styles.bossScreen : ''} ${!shakeOn ? '' : clearFx?.drill ? styles[`drillShake${clearFx.tier ?? 1}`] : enrageFx ? styles.enrageShake : ''}`}>
      {overlayOn && impact && <div key={impact.id} className={`${styles.impactFlash} ${styles[`impact${impact.kind}`]}`} aria-hidden="true" />}
      {overlayOn && enrageFx && <div key={enrageFx} className={styles.enrageFlash} aria-hidden="true" />}
      {overlayOn && timeStop && <TimeStopBackdrop state={timeStop} ending={stopEnding} />}
      {overlayOn && fx.keepGuard > 0 && phase === 'FIGHT' && <GuardBackdrop />}
      {fxOn && cast && <CastScene key={cast.id} family={cast.family} tier={cast.tier} lang={lang} />}
      {danger && (
        <>
          {overlayOn && <div className={styles.dangerAura} aria-hidden="true" />}
          <div className={styles.dangerTag} role="status">{tx(lang, '천장 위험', 'Stack too high')}</div>
        </>
      )}
      {phase === 'INTRO' && introStep === 'BRIEF' && (
        <div className={styles.brief} role="dialog" aria-modal="true" aria-labelledby="brief-title">
          <div className={`${styles.briefPanel} ${encounter.kind === 'BOSS' ? styles.briefBoss : ''}`}>
            <div className={styles.briefHead}>
              <div className={styles.briefIcon}><EnemyGlyph id={encounter.enemy.icon} size={72} /></div>
              <div>
                <span className={`${styles.kindTag} ${styles[`kind${encounter.kind}`]}`}>
                  {encounter.title && encounter.rewardMult > 1
                    ? encounter.title[lang]
                    : encounter.kind === 'BOSS' ? tx(lang, '보스 출현', 'BOSS')
                      : encounter.kind === 'ELITE' ? tx(lang, '엘리트 출현', 'ELITE')
                        : encounter.title ? encounter.title[lang] : tx(lang, '전투', 'BATTLE')}
                </span>
                <h2 id="brief-title" className={styles.briefName}>{name}</h2>
                <p className={styles.briefSub}>
                  {encounter.modifiers.length > 0
                    ? tx(lang, `체력 ${encounter.maxHp} · 이번 전투에 걸리는 변형 규칙`, `HP ${encounter.maxHp} · Rules in this fight`)
                    : encounter.roomNotes.length > 0
                      ? tx(lang, `체력 ${encounter.maxHp} · 이 방의 효과`, `HP ${encounter.maxHp} · What this room does`)
                      : tx(lang, `체력 ${encounter.maxHp} · 상대 유형`, `HP ${encounter.maxHp} · What this foe does`)}
                </p>
              </div>
            </div>
            {encounter.roomNotes.length > 0 && (
              <ul className={styles.roomNotes}>
                {encounter.roomNotes.map((note, i) => (
                  <li key={i}><Pix icon={ArrowRight} size={12} /> {note[lang]}</li>
                ))}
              </ul>
            )}
            <ul className={styles.briefList}>
              {trial && (
                <li className={`${styles.briefRule} ${styles.briefRuleSpecial}`}>
                  <span className={styles.briefRuleIcon}><Pix icon={WarningDiamond} size={36} /></span>
                  <b>{tx(lang, `시련: ${TRIAL_META[trial].name.KR}`, `Trial: ${TRIAL_META[trial].name.EN}`)}</b>
                  <span>{TRIAL_META[trial].goal(spec)[lang]}</span>
                </li>
              )}
              {trial && encounter.trialPenalty && (
                <li className={`${styles.briefRule} ${styles.briefRuleLater}`}>
                  <span className={styles.briefRuleIcon}><Pix icon={Skull} size={36} /></span>
                  <b>{tx(lang, `실패하면 ${PENALTY_META[encounter.trialPenalty].name.KR}`, `Fail: ${PENALTY_META[encounter.trialPenalty].name.EN}`)}</b>
                  <span>{PENALTY_META[encounter.trialPenalty].desc(spec)[lang]}</span>
                </li>
              )}
              {arch && encounter.archetype && (
                <li className={`${styles.briefRule} ${styles.briefRuleFoe}`}>
                  <span className={styles.briefRuleIcon}><Pix icon={ARCHETYPE_ICON[encounter.archetype]} size={36} /></span>
                  <b>{arch.name[lang]}</b>
                  <span>{arch.desc[lang]}</span>
                </li>
              )}
              {encounter.modifiers.map(m => (
                <li key={m} className={styles.briefRule}>
                  <span className={styles.briefRuleIcon}><ModifierGlyph id={m} size={36} /></span>
                  <b>{MODIFIERS[m].name[lang]}</b>
                  <span>{MODIFIERS[m].desc(params)[lang]}</span>
                </li>
              ))}
              {encounter.phase2Modifiers.map(m => (
                <li key={`p2-${m}`} className={`${styles.briefRule} ${styles.briefRuleLater}`}>
                  <span className={styles.briefRuleIcon}><ModifierGlyph id={m} size={36} /></span>
                  <b>{tx(lang, `2페이즈: ${MODIFIERS[m].name.KR}`, `Phase 2: ${MODIFIERS[m].name.EN}`)}</b>
                  <span>{tx(lang, `체력 ${PHASE2_HP_RATIO * 100}% 이하부터. `, `From ${PHASE2_HP_RATIO * 100}% HP. `)}{MODIFIERS[m].desc(params)[lang]}</span>
                </li>
              ))}
              {encounter.enrageMs !== null && (
                <li className={`${styles.briefRule} ${styles.briefRuleLater}`}>
                  <span className={styles.briefRuleIcon}><Pix icon={Fire} size={36} /></span>
                  <b>{tx(lang, '광폭화', 'Enrage')}</b>
                  <span>{tx(lang, `${Math.round(encounter.enrageMs / 1000)}초가 지나면 공격 간격 절반, 방해줄 +${ENRAGE_EXTRA_LINES}`, `After ${Math.round(encounter.enrageMs / 1000)}s: attacks twice as fast, +${ENRAGE_EXTRA_LINES} lines`)}</span>
                </li>
              )}
            </ul>
            <button className="btn btn-primary btn-lg" onClick={() => setIntroStep('COUNT')} autoFocus>
              {tx(lang, '전투 시작', 'Start the fight')} <kbd>Enter</kbd>
            </button>
          </div>
        </div>
      )}
      <section className={`${styles.enemyBar} ${stunned ? styles.stunnedBar : ''} ${frozen ? `${styles.frozenBar} ${styles[`frozenT${fx.chronoTier || 1}`]}` : ''}`}>
        {frozen && <FreezeChains tier={fx.chronoTier} secondsLeft={frozenLeftSec} lang={lang} />}
        {stunned && <StunOverlay secondsLeft={stunLeft} lang={lang} />}
        <div key={enemyHit} className={`${styles.enemyIcon} ${fxOn && enemyHit ? (impact ? styles.enemyBigHit : styles.enemyHit) : ''}`}>
          <EnemyGlyph id={encounter.enemy.icon} size={48} />
        </div>
        {trial ? (
          <div className={styles.enemyInfo}>
            <div className={styles.enemyTitle}>
              <span className={`${styles.kindTag} ${styles.kindELITE}`}>{tx(lang, '시련', 'Trial')}</span>
              <h1 className={styles.enemyName}>{TRIAL_META[trial].name[lang]}</h1>
            </div>
            <HpBar hp={Math.min(progress, trialGoal)} max={trialGoal} color="var(--gold)" height={21} />
            <div className={styles.attackRow}>
              <Pix icon={Clock} size={12} />
              <span className={styles.attackText}>
                {tx(lang, `${progress} / ${trialGoal} · 남은 시간`, `${progress} / ${trialGoal} · time left`)}
              </span>
              <div className={styles.gaugeTrack} aria-hidden="true">
                <div className={styles.gaugeFill} style={{ transform: `scaleX(${trialSeconds > 0 ? trialLeft / trialSeconds : 0})` }} />
              </div>
              <span className={`${styles.attackTime} tnum`}>{trialLeft.toFixed(1)}s</span>
            </div>
          </div>
        ) : (
        <div className={styles.enemyInfo}>
          <div className={styles.enemyTitle}>
            <span className={`${styles.kindTag} ${styles[`kind${encounter.kind}`]}`}>{encounter.title ? encounter.title[lang] : KIND_LABEL[encounter.kind][lang]}</span>
            <h1 className={styles.enemyName}>{name}</h1>
            {encounter.weakened && <span className={styles.weakTag}>{tx(lang, '기습당함, 체력 -30%', 'Ambushed, HP -30%')}</span>}
          </div>
          <HpBar hp={enemyHp} max={encounter.maxHp} color="var(--danger)" height={21} impact flashTick={barFlash} />
          <div className={styles.attackRow}>
            <Pix icon={Sword} size={12} />
            <span className={styles.attackText}>
              {tx(lang, `${shownLines}줄 공격`, `${shownLines}-line attack`)}
              {nextIsBombard && <b className={styles.bombard}>{tx(lang, ' 폭격', ' Bombard')}</b>}
            </span>
            <div key={shieldTick} className={`${styles.gaugeTrack} ${shieldBlocks > 0 ? styles.gaugeShield : ''} ${shieldTick ? styles.gaugeBlocked : ''}`} aria-hidden="true">
              <div className={styles.gaugeFill} style={{ transform: `scaleX(${gaugeRatio})` }} />
            </div>
            <span className={`${styles.attackTime} tnum`}>{secondsToAttack.toFixed(1)}s</span>
          </div>
          {encounter.enrageMs !== null && (
            <div className={`${styles.enrageRow} ${enraged ? styles.enraged : ''}`}>
              <Pix icon={Fire} size={12} />
              {enraged
                ? tx(lang, '광폭화: 공격 간격 절반, 방해줄 +2', 'Enraged: attacks twice as fast, +2 lines')
                : tx(lang, `광폭화까지 ${Math.ceil(enrageLeft)}초`, `Enrage in ${Math.ceil(enrageLeft)}s`)}
            </div>
          )}
          {(activeMods.length > 0 || (arch && encounter.archetype !== 'STANDARD')) && (
            <div className={styles.modifiers}>
              {arch && encounter.archetype && encounter.archetype !== 'STANDARD' && (
                <span className={`${styles.modChip} ${styles.archChip} ${frenzied ? styles.archActive : ''}`} title={arch.desc[lang]}>
                  <Pix icon={ARCHETYPE_ICON[encounter.archetype]} size={12} />
                  <b>{arch.name[lang]}</b>
                  <span>{arch.desc[lang]}</span>
                </span>
              )}
              {activeMods.map(m => (
                <span key={m} className={styles.modChip} title={MODIFIERS[m].desc(params)[lang]}>
                  <ModifierGlyph id={m} />
                  <b>{MODIFIERS[m].name[lang]}</b>
                  <span>{MODIFIERS[m].desc(params)[lang]}</span>
                </span>
              ))}
            </div>
          )}
        </div>
        )}
        <div className={styles.popups} style={{ opacity: casting ? 0 : 1 }} aria-live="polite">
          {popups.map(p => (
            <span key={p.id} className={`${p.kind === 'cancel' ? styles.popCancel : styles.popDamage} ${p.kind === 'big' ? styles.popBig : ''} num`}>{p.text}</span>
          ))}
        </div>
      </section>

      <section className={styles.arena}>
        <div className={styles.sidebar}>
          <div className={styles.box}>
            <div className={styles.boxTitle}>
              HOLD {mods.has('HOLD_LOCK') && <Pix icon={Lock} size={12} />}
            </div>
            <PiecePreview type={tetris.holdPiece} dim={mods.has('HOLD_LOCK')} glow={readyOf(tetris.holdPiece)} />
          </div>
          <div className={styles.box}>
            <HpBar hp={hp} max={maxHp} label={hpLabel} />
            <dl className={styles.statList}>
              <div><dt><Pix icon={Clock} size={12} /> {tx(lang, '시간', 'Time')}</dt><dd className="tnum">{formatTime(elapsed)}</dd></div>
              <div><dt><Pix icon={ArrowBarUp} size={12} /> {tx(lang, '천장 충돌', 'Top outs')}</dt><dd className="num">{topOuts}</dd></div>
            </dl>
          </div>
          {trial && phase === 'FIGHT' && (
            <div className={styles.specialBox}>
              <div className={styles.specialName}>{TRIAL_META[trial].name[lang]}</div>
              <div className={styles.specialValue}>
                {tx(lang, `${progress} / ${trialGoal} · ${trialLeft.toFixed(0)}초`, `${progress} / ${trialGoal} · ${trialLeft.toFixed(0)}s`)}
              </div>
              {trial === 'BOMB' && (
                <div className={styles.specialValue}>{tx(lang, `폭발 ${blown} / ${spec.bombAllowed}`, `Blown ${blown} / ${spec.bombAllowed}`)}</div>
              )}
            </div>
          )}
          {trinkets.length > 0 && (
            <div className={styles.box}>
              <div className={styles.boxTitle}>{tx(lang, '소지품', 'Items')}</div>
              {trinkets.length > 0 && (
                <div className={styles.trinketRow}>
                  {trinkets.map((id, i) => {
                    const trinket = TRINKET_BY_ID[id];
                    if (!trinket) return null;
                    return (
                      <ItemTip
                        key={`${id}-${i}`}
                        name={trinket.name[lang]}
                        desc={trinket.desc[lang]}
                        rarity={trinket.rarity}
                        cursed={trinket.cursed}
                        lang={lang}
                        side="right"
                      >
                        <span className={styles.trinketSlot}>
                          <TrinketGlyph id={id} size={18} />
                        </span>
                      </ItemTip>
                    );
                  })}
                </div>
              )}
            </div>
          )}
          {(combo > 0 || frenzyLeft > 0) && (
            <div
              key={comboTick}
              className={`${styles.comboMeter} ${frenzyLeft > 0 ? styles.comboHold : ''}`}
              role="status"
            >
              <div className={styles.comboHead}>
                <b className={`${styles.comboNum} num`}>{combo}</b>
                <span className={styles.comboWord}>COMBO</span>
              </div>
              <div className={styles.comboBonus}>
                {tx(lang, `데미지 +${Math.round(combo * comboRate * 100)}%`, `Damage +${Math.round(combo * comboRate * 100)}%`)}
              </div>
              {frenzyLeft > 0 && (
                <>
                  <div className={styles.comboHoldTag}>
                    <Pix icon={Fire} size={12} /> {tx(lang, `연쇄 유지 ${frenzyLeft.toFixed(1)}초`, `Chain hold ${frenzyLeft.toFixed(1)}s`)}
                  </div>
                  <div className={styles.comboHoldBar} aria-hidden="true">
                    <span style={{ transform: `scaleX(${Math.min(1, frenzyLeft / (frenzyTotal / 1000))})` }} />
                  </div>
                </>
              )}
            </div>
          )}
          {pressureMul > 1 && phase === 'FIGHT' && (
            <div className={styles.fxList}>
              <span className={`${styles.fxChip} ${styles.fxPressure}`}>
                <Pix icon={ArrowBarUp} size={12} /> {tx(lang, `낙하 가속 x${pressureMul.toFixed(2)}`, `Gravity x${pressureMul.toFixed(2)}`)}
              </span>
            </div>
          )}
          {(fx.shields > 0 || frozenLeft > 0 || stunLeft > 0 || fx.keepGuard > 0) && (
            <div className={styles.fxList}>
              {frozenLeft > 0 && <span className={styles.fxChip}><Pix icon={Snowflake} size={12} /> {tx(lang, '정지', 'Frozen')} {frozenLeft.toFixed(1)}s</span>}
              {stunLeft > 0 && <span className={styles.fxChip}><Pix icon={Pause} size={12} /> {tx(lang, '기절', 'Stun')} {stunLeft.toFixed(1)}s</span>}
              {fx.shields > 0 && <span className={styles.fxChip}><Pix icon={Shield} size={12} /> {tx(lang, '보호막', 'Shield')} {fx.shields}{fx.counter > 0 ? ` / ${tx(lang, '반격', 'Counter')} ${fx.counter}` : ''}</span>}
              {fx.keepGuard > 0 && <span className={styles.fxChip}><Pix icon={Shield} size={12} /> {tx(lang, `성채 대기 ${fx.keepGuard}`, `Keep ready ${fx.keepGuard}`)}</span>}
            </div>
          )}
          <div className={styles.actionSlot}>
            {action && <div key={action.id} className={`${styles.actionText} ${styles[`act${action.type.replace('-', '')}`]}`}>{action.text}</div>}
          </div>
          <details className={styles.dmgBox} open>
            <summary className={styles.dmgSummary}>{tx(lang, '공격 데미지', 'Attack damage')}</summary>
            <DamageTable levels={levels} baseLevels={baseLevels} lang={lang} flat={tr.flatDamage} comboBonus={tr.comboRate} perfect={tr.perfectBonus} compact />
          </details>
        </div>

        <div
          className={styles.incoming}
          style={{ opacity: casting ? 0 : 1 }}
          title={tx(lang, `대기 중인 방해줄 · 보호막 ${fx.shields}`, `Incoming garbage · ${fx.shields} shields`)}
        >
          {fx.shields <= 0 && (
            <div className={styles.incomingFill} style={{ height: `${(Math.min(tetris.incoming, GRID_HEIGHT) / GRID_HEIGHT) * 100}%` }} />
          )}
          {fx.shields > 0 && (
            <div
              key={shieldTick}
              className={`${styles.shieldStack} ${shieldTick ? styles.shieldHit : ''}`}
              style={{ height: `${(Math.min(fx.shields, GRID_HEIGHT) / GRID_HEIGHT) * 100}%` }}
              aria-hidden="true"
            >
              {Array.from({ length: Math.min(fx.shields, GRID_HEIGHT) }, (_, i) => (
                <span key={i} className={styles.shieldPip} />
              ))}
            </div>
          )}
          {fx.shields > 0
            ? <span className={`${styles.shieldCount} num`}>{fx.shields}</span>
            : tetris.incoming > 0 && <span className={`${styles.incomingCount} num`}>{tetris.incoming}</span>}
        </div>

        <div className={`${styles.boardWrap} ${shakeOn && impact ? (impactCount % 2 ? styles.impactShakeA : styles.impactShakeB) : ''}`}>
          <TetrisBoard
            grid={tetris.grid}
            activePiece={tetris.activePiece}
            ghostPiece={tetris.ghostPiece}
            // 시각은 판을 0.1초마다 다시 그리지 않도록 고정해 둔다
            now={0}
            shake={shake}
            glowActive={phase === 'FIGHT' && readyOf(tetris.activePiece?.type)}
          />
          {fxOn && enraged && <div className={styles.enrageRing} aria-hidden="true" />}
          {fxOn && clearFx && (
            <ClearFxLayer key={clearFx.id} rows={clearFx.rows} drill={clearFx.drill} power={clearFx.power} tier={clearFx.tier} />
          )}
          {danger && <div className={styles.dangerHaze} aria-hidden="true" />}
          {enrageFx && (
            <div key={enrageFx} className={styles.enrageBanner} role="alert">
              <b>{tx(lang, '보스 광폭화!', 'BOSS ENRAGED!')}</b>
              <span>{tx(lang, `공격 간격 절반 · 방해줄 +${ENRAGE_EXTRA_LINES}`, `Attacks twice as fast · +${ENRAGE_EXTRA_LINES} lines`)}</span>
            </div>
          )}
          {flash && <div key={flash.id} className={styles.flash}>{flash.text}</div>}
          {fxOn && impact && (
            <div key={impact.id} className={`${styles.impactText} ${styles[`impact${impact.kind}`]}`} aria-live="polite">
              {impact.text}
            </div>
          )}

          {phase === 'INTRO' && introStep === 'COUNT' && (
            <div className={styles.overlay}>
              <div className={styles.introIcon}><EnemyGlyph id={encounter.enemy.icon} size={72} /></div>
              <div className={styles.introName}>{name}</div>
              <div key={count} className={`${styles.countNum} ${count === 0 ? styles.countGo : ''}`}>
                {count > 0 ? count : tx(lang, '시작!', 'GO!')}
              </div>
            </div>
          )}
          {trial && phase === 'WIN' && (
            <div className={styles.overlay}>
              <div className={styles.resultTitle}>{tx(lang, '탈출', 'Escaped')}</div>
              <dl className={styles.resultList}>
                <div><dt>{TRIAL_META[trial].name[lang]}</dt><dd className="num">{progress} / {trialGoal}</dd></div>
                <div><dt>{tx(lang, '골드', 'Gold')}</dt><dd className="num" style={{ color: 'var(--gold)' }}>+{spec.gold}</dd></div>
                <div><dt>{tx(lang, '블록', 'Blocks')}</dt><dd className="num">+{spec.blocks}</dd></div>
              </dl>
              <button className="btn btn-primary" onClick={finish}>
                {tx(lang, '나가기', 'Leave')} <kbd>Enter</kbd>
              </button>
            </div>
          )}
          {trial && phase === 'LOSE' && encounter.trialPenalty && (
            <div className={styles.overlay}>
              <div className={styles.resultTitle} style={{ color: 'var(--danger)' }}>{tx(lang, '시련 실패', 'Trial failed')}</div>
              <dl className={styles.resultList}>
                <div><dt>{TRIAL_META[trial].name[lang]}</dt><dd className="num">{progress} / {trialGoal}</dd></div>
                <div>
                  <dt>{PENALTY_META[encounter.trialPenalty].name[lang]}</dt>
                  <dd>{PENALTY_META[encounter.trialPenalty].desc(spec)[lang]}</dd>
                </div>
              </dl>
              <button className="btn" onClick={finish}>
                {tx(lang, '나가기', 'Leave')} <kbd>Enter</kbd>
              </button>
            </div>
          )}
          {!trial && phase === 'WIN' && result && (
            <div className={styles.overlay}>
              <div className={styles.resultTitle}>{tx(lang, '승리', 'Victory')}</div>
              <div className={`${styles.grade} ${styles[`grade${result.grade}`]}`}>{result.grade}</div>
              <dl className={styles.resultList}>
                <div><dt>{tx(lang, '시간', 'Time')}</dt><dd className="tnum">{formatTime(elapsed)}</dd></div>
                <div><dt>{tx(lang, '천장 충돌', 'Top outs')}</dt><dd className="num">{topOuts}</dd></div>
                <div><dt>{tx(lang, '골드', 'Gold')}</dt><dd className="num" style={{ color: 'var(--gold)' }}>+{result.gold}</dd></div>
              </dl>
              <button className="btn btn-primary" onClick={finish}>
                {tx(lang, '계속하기', 'Continue')} <kbd>Enter</kbd>
              </button>
            </div>
          )}
          {!trial && phase === 'LOSE' && (
            <div className={styles.overlay}>
              <div className={styles.resultTitle} style={{ color: 'var(--danger)' }}>{tx(lang, '쓰러졌어요', 'You fell')}</div>
              <button className="btn" onClick={finish}>
                {tx(lang, '결과 보기', 'See results')} <kbd>Enter</kbd>
              </button>
            </div>
          )}
        </div>

        <div className={styles.sidebar}>
          <div className={styles.box}>
            <div className={styles.boxTitle}>
              NEXT {mods.has('PREVIEW_LOCK') && <Pix icon={EyeOff} size={12} />}
            </div>
            <div className={styles.nextList}>
              {tetris.nextQueue.map((type, i) => <PiecePreview key={i} type={type} glow={readyOf(type)} />)}
              {tetris.nextQueue.length === 0 && mods.has('PREVIEW_LOCK') && <span className={styles.nextHidden}>?</span>}
            </div>
          </div>
          <div className={styles.box}>
            <div className={styles.boxTitle}>SKILL</div>
            <div className={styles.skillList}>
              {FAMILIES.map(f => {
                const tier = tierOf(levels[f]);
                const need = skillCharge(f, tier);
                const ready = need > 0 && charges[f] >= need;
                const meta = FAMILY_META[f];
                return (
                  <div
                    key={f}
                    className={`${styles.skill} ${ready ? styles.skillReady : ''}`}
                    title={tier > 0 ? meta.skillDesc[tier - 1][lang] : tx(lang, 'Lv5에 해금', 'Unlocks at Lv5')}
                  >
                    <FamilyGlyph id={f} size={12} color={tier ? undefined : 'var(--text-3)'} />
                    <span className={styles.skillName}>
                      {tier > 0 ? meta.skills[tier - 1][lang] : `${meta.name[lang]} Lv${levels[f]}`}
                    </span>
                    {tier > 0 && (
                      <span className={styles.skillCharge} aria-hidden="true">
                        <span style={{ transform: `scaleX(${Math.min(1, charges[f] / need)})` }} />
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export const DuelBattle: React.FC = () => {
  const encounter = useRunStore(s => s.currentEncounter);
  if (!encounter) return null;
  return <Duel key={encounter.id} encounter={encounter} />;
};
