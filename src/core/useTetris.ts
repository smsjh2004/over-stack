import { useEffect, useLayoutEffect, useRef, useState, useCallback, useMemo } from 'react';
import { useGameStore } from '../store/useGameStore';
import { TetrisEngine } from './TetrisEngine';
import type { Piece } from './constants';
import type { PieceKind, TetrominoType } from '../types/tetromino';
import type { ClearInfo, KindCounts } from './TetrisEngine';
import { DAMAGE_PER_GARBAGE_LINE } from './battle/damage';
import { playSound } from './audio';
import type { Cue } from './audio';

/**
 * 이번 고정에 낼 소리 하나.
 * 퍼펙트 클리어가 가장 앞서고, 그다음 T-스핀(미니 제외), 테트리스, 지운 줄 수 순이다.
 * 줄을 못 지웠으면 고정 소리다.
 */
export const clearSoundOf = (info: Pick<ClearInfo, 'lines' | 'isTSpin' | 'isTSpinMini' | 'isPerfectClear'>): Cue => {
  if (info.lines === 0) return 'lock';
  if (info.isPerfectClear) return 'perfect';
  // T-스핀은 테트리스와 같은 소리를 낸다 (미니는 줄 수대로)
  if ((info.isTSpin && !info.isTSpinMini) || info.lines >= 4) return 'tetris';
  if (info.lines === 3) return 'clear3';
  if (info.lines === 2) return 'clear2';
  return 'clear1';
};

/** 콤보 타격음이 붙기 시작하는 콤보 (전투 화면의 "3 COMBO!" 연출과 같다) */
export const COMBO_SOUND_FROM = 3;

/** 콤보 타격이 두 번(6콤보), 세 번(9콤보) 이어지기 시작하는 콤보 */
export const COMBO_DOUBLE_FROM = 6;
export const COMBO_TRIPLE_FROM = 9;
/** 이어지는 타격 사이 간격 (ms) */
export const COMBO_HIT_GAP_MS = 65;

/**
 * 콤보 타격음 (2026-10-23 강화).
 * 3콤보부터 한 단계마다 높이 +8%, 크기 +12%씩 세게 올라가고 12콤보에서 멈춘다.
 * 6콤보부터는 "타타", 9콤보부터는 "타타타"로 연달아 치고, 뒤의 타격일수록 조금 더 높다.
 * 3콤보 미만이면 null (소리를 내지 않는다).
 */
export const comboPunch = (combo: number): { pitch: number; loud: number; hits: number } | null => {
  if (combo < COMBO_SOUND_FROM) return null;
  const step = Math.min(combo - COMBO_SOUND_FROM, 9);
  const hits = combo >= COMBO_TRIPLE_FROM ? 3 : combo >= COMBO_DOUBLE_FROM ? 2 : 1;
  return { pitch: 1 + step * 0.08, loud: 1.2 + step * 0.12, hits };
};

export const LOCK_DELAY_MS = 1500;
const MAX_LOCK_RESETS = 15;

export type LockEvent = {
  info: ClearInfo;
  /** 상쇄 후 적에게 들어가는 데미지 */
  damage: number;
  /** 대기 중인 방해줄을 상쇄한 양 */
  canceled: number;
  /** 이번 고정 후 올라온 방해줄 수 */
  garbageTaken: number;
  /** 보호막이 막은 방해줄 수 */
  garbageBlocked: number;
};

export type TetrisOptions = {
  active: boolean;
  gravityMs: number;
  previewCount: number;
  holdLocked: boolean;
  /** 줄을 지웠을 때 적에게 줄 데미지 (상쇄 전) */
  computeDamage: (info: ClearInfo) => number;
  /** 시간 정지: 자동 낙하 멈춤 */
  frozen: boolean;
  /** 줄을 못 지워도 콤보 유지 */
  keepCombo: boolean;
  /** 방해줄이 올라오기 직전에 막을 수 있는 줄 수를 돌려준다 */
  absorbGarbage?: (lines: number) => number;
  /** 거울: 반전 간격 [최소, 최대] */
  mirrorIntervalMs: [number, number] | null;
  /** 바닥에 닿은 뒤 고정까지 (접착제는 0) */
  lockDelayMs: number;
  /** 주술사: 미노 n개마다 저주 미노 (0이면 없음) */
  hexEvery: number;
  /** 가방마다 한 개씩 더 들어오는 블록 (긴 미노 교본). null이면 표준 7-가방 */
  bagExtra?: TetrominoType | null;
  onLock: (event: LockEvent) => void;
  onTopOut: () => void;
  onMirror?: () => void;
};

export const describeClear = (info: ClearInfo): { text: string; type: 'T-SPIN' | 'TETRIS' | 'CLEAR' } | null => {
  const names = ['', 'Single', 'Double', 'Triple', 'Tetris'];
  if (info.isTSpin) {
    const prefix = info.isTSpinMini ? 'T-Spin Mini' : 'T-Spin';
    return { text: `${prefix} ${names[info.lines]}`.trim(), type: 'T-SPIN' };
  }
  if (info.lines === 4) return { text: 'Tetris', type: 'TETRIS' };
  if (info.lines > 0) return { text: names[info.lines], type: 'CLEAR' };
  return null;
};

export const useTetris = (options: TetrisOptions) => {
  const settings = useGameStore(s => s.settings);
  const engine = useMemo(() => new TetrisEngine(), []);

  const optsRef = useRef(options);
  const activeRef = useRef(options.active);
  useLayoutEffect(() => {
    optsRef.current = options;
    activeRef.current = options.active;
  });

  useLayoutEffect(() => {
    engine.setHexEvery(options.hexEvery);
  }, [engine, options.hexEvery]);

  useLayoutEffect(() => {
    engine.setBagExtra(options.bagExtra ?? null);
  }, [engine, options.bagExtra]);

  const initialized = useRef(false);
  const activePieceRef = useRef<Piece | null>(null);
  const lockTimer = useRef<number | null>(null);
  const lockDelayCounter = useRef(0);
  const lastLockedY = useRef(-100);
  const incomingRef = useRef(0);
  const nextMirrorAt = useRef(0);

  const dasTimer = useRef<number | null>(null);
  const arrInterval = useRef<number | null>(null);
  const sdrInterval = useRef<number | null>(null);
  const currentMoveKey = useRef<'LEFT' | 'RIGHT' | null>(null);

  const [grid, setGrid] = useState(() => engine.grid);
  const [activePiece, setActivePiece] = useState<Piece | null>(null);
  const [nextQueue, setNextQueue] = useState<PieceKind[]>([]);
  const [holdPiece, setHoldPiece] = useState<PieceKind | null>(null);
  const [incoming, setIncoming] = useState(0);

  const ghostPiece = useMemo(() => {
    if (!activePiece) return null;
    let dy = 0;
    while (!engine.checkCollision(activePiece, 0, dy + 1)) dy++;
    return { ...activePiece, pos: { ...activePiece.pos, y: activePiece.pos.y + dy } };
    // grid가 바뀌면 고스트 위치도 다시 계산해야 한다.
  }, [activePiece, engine, grid]); // eslint-disable-line react-hooks/exhaustive-deps

  const syncGrid = useCallback(() => setGrid(engine.grid.map(row => [...row])), [engine]);

  const setPiece = useCallback((piece: Piece | null) => {
    activePieceRef.current = piece;
    setActivePiece(piece);
  }, []);

  const resetLockTimer = useCallback(() => {
    if (lockTimer.current) {
      clearTimeout(lockTimer.current);
      lockTimer.current = null;
    }
  }, []);

  /** 바닥에 닿은 상태에서 이동/회전하면 고정 타이머를 최대 15회까지 연장한다. */
  const handleLockDownAction = useCallback(() => {
    const piece = activePieceRef.current;
    if (!piece || !engine.checkCollision(piece, 0, 1)) return;
    if (piece.pos.y > lastLockedY.current) {
      lockDelayCounter.current = 0;
      lastLockedY.current = piece.pos.y;
    }
    if (lockDelayCounter.current < MAX_LOCK_RESETS) {
      lockDelayCounter.current++;
      resetLockTimer();
    }
  }, [engine, resetLockTimer]);

  const handleTopOut = useCallback(() => {
    playSound('topout');
    optsRef.current.onTopOut();
    engine.clearTopHalf();
    syncGrid();
  }, [engine, syncGrid]);

  const spawn = useCallback((type?: PieceKind, isNatural = true) => {
    const piece = engine.spawnPiece(type, isNatural);
    setNextQueue(engine.getNextFive());
    setHoldPiece(engine.holdPiece);
    lockDelayCounter.current = 0;
    lastLockedY.current = -100;
    resetLockTimer();
    if (engine.checkCollision(piece)) handleTopOut();
    // 저주 미노가 새로 나올 때만. 홀드에서 다시 꺼낼 때는 내지 않는다.
    else if (isNatural && piece.type === 'CURSE') playSound('curse');
    setPiece(piece);
  }, [engine, resetLockTimer, handleTopOut, setPiece]);

  const scheduleMirror = useCallback(() => {
    const range = optsRef.current.mirrorIntervalMs;
    if (!range) return;
    nextMirrorAt.current = Date.now() + range[0] + Math.random() * (range[1] - range[0]);
  }, []);

  const lockAndSpawn = useCallback(() => {
    const piece = activePieceRef.current;
    if (!piece || !activeRef.current) return;
    resetLockTimer();

    const opts = optsRef.current;
    const info = engine.lockPiece(piece, { keepCombo: opts.keepCombo });
    const rawDamage = info.lines > 0 ? opts.computeDamage(info) : 0;
    // 데미지 10당 대기 중인 방해줄 1줄을 상쇄한다
    const canceled = Math.min(incomingRef.current, Math.ceil(rawDamage / DAMAGE_PER_GARBAGE_LINE));
    incomingRef.current -= canceled;
    const damage = Math.max(0, rawDamage - canceled * DAMAGE_PER_GARBAGE_LINE);

    let garbageTaken = 0;
    let garbageBlocked = 0;
    if (info.lines === 0 && incomingRef.current > 0) {
      const lines = incomingRef.current;
      incomingRef.current = 0;
      garbageBlocked = Math.min(lines, opts.absorbGarbage?.(lines) ?? 0);
      garbageTaken = lines - garbageBlocked;
      if (garbageTaken > 0) engine.addGarbage(garbageTaken);
    }
    setIncoming(incomingRef.current);

    if (opts.mirrorIntervalMs && Date.now() >= nextMirrorAt.current) {
      engine.mirror();
      scheduleMirror();
      opts.onMirror?.();
    }

    // 줄을 못 지웠으면 고정 소리, 지웠으면 공격의 크기에 맞는 소리 하나만 낸다
    playSound(clearSoundOf(info));
    // 3콤보부터 주먹 한 방을 겹친다. 콤보가 이어질수록 높고 크게.
    const punch = info.lines > 0 ? comboPunch(info.combo) : null;
    if (punch) {
      // 6콤보부터는 연달아 친다. 뒤의 타격일수록 조금씩 더 높다.
      for (let i = 0; i < punch.hits; i++) {
        const play = () => playSound('combo', punch.pitch * (1 + i * 0.05), punch.loud);
        if (i === 0) play();
        else window.setTimeout(play, i * COMBO_HIT_GAP_MS);
      }
    }
    if (garbageTaken > 0) playSound('garbage');
    opts.onLock({ info, damage, canceled, garbageTaken, garbageBlocked });
    syncGrid();
    spawn(undefined, true);
  }, [engine, spawn, resetLockTimer, syncGrid, scheduleMirror]);

  const tryMove = useCallback((dx: number, dy: number) => {
    const piece = activePieceRef.current;
    if (!piece) return false;
    const next = engine.movePiece(piece, dx, dy);
    if (!next) return false;
    setPiece(next);
    return true;
  }, [engine, setPiece]);

  const drop = useCallback(() => {
    if (activeRef.current) tryMove(0, 1);
  }, [tryMove]);

  // 좌우로 한 칸 옮길 때마다 "득". 누르고 있어 자동 반복되면 "드르륵"으로 이어진다.
  const shift = useCallback((dir: -1 | 1) => {
    if (!tryMove(dir, 0)) return;
    playSound('move');
    handleLockDownAction();
  }, [tryMove, handleLockDownAction]);

  // ARR 0은 끝까지 한 번에 미끄러진다. 소리는 한 번만 낸다.
  const instantMove = useCallback((dir: -1 | 1) => {
    let moved = false;
    while (tryMove(dir, 0)) moved = true;
    if (moved) {
      playSound('move');
      handleLockDownAction();
    }
  }, [tryMove, handleLockDownAction]);

  const rotatePiece = useCallback((direction: 'CW' | 'CCW') => {
    const piece = activePieceRef.current;
    if (!piece) return;
    const next = engine.rotatePiece(piece, direction);
    if (!next) return;
    setPiece(next);
    handleLockDownAction();
    if (settings.arr === 0 && currentMoveKey.current) {
      instantMove(currentMoveKey.current === 'LEFT' ? -1 : 1);
    }
  }, [engine, settings.arr, instantMove, handleLockDownAction, setPiece]);

  const hardDrop = useCallback(() => {
    const piece = activePieceRef.current;
    if (!piece) return;
    let dy = 0;
    while (!engine.checkCollision(piece, 0, dy + 1)) dy++;
    activePieceRef.current = { ...piece, pos: { ...piece.pos, y: piece.pos.y + dy } };
    lockAndSpawn();
  }, [engine, lockAndSpawn]);

  const hold = useCallback(() => {
    const piece = activePieceRef.current;
    // 저주 미노는 홀드할 수 없다
    if (!piece || optsRef.current.holdLocked) return;
    if (!engine.canHold) return;
    const nextType = engine.hold(piece.type);
    resetLockTimer();
    spawn(nextType || undefined, false);
  }, [engine, spawn, resetLockTimer]);

  /** 드릴 스킬: 맨 아래 n줄 제거. 떠 있는 블록이 겹치면 위로 올린다. */
  const drillRows = useCallback((n: number): KindCounts => {
    const kinds = engine.removeBottomRows(n);
    let piece = activePieceRef.current;
    while (piece && engine.checkCollision(piece)) {
      piece = { ...piece, pos: { ...piece.pos, y: piece.pos.y - 1 } };
    }
    if (piece !== activePieceRef.current) setPiece(piece);
    syncGrid();
    return kinds;
  }, [engine, setPiece, syncGrid]);

  /** 발굴: 시작할 때 방해줄을 깔고 맨 아래 depth줄 안에 보물을 묻는다 */
  const seedDig = useCallback((rows: number, treasures: number, depth?: number) => {
    engine.seedDig(rows, treasures, depth);
    syncGrid();
  }, [engine, syncGrid]);

  const convertGarbage = useCallback(() => {
    const count = engine.convertGarbage();
    syncGrid();
    return count;
  }, [engine, syncGrid]);

  const currentCombo = useCallback(() => engine.combo, [engine]);

  /** 지금 쌓인 높이 (줄 수). 산악 측연선이 읽는다. */
  const stackHeight = useCallback(() => engine.stackHeight(), [engine]);

  const queueGarbage = useCallback((lines: number) => {
    incomingRef.current += lines;
    setIncoming(incomingRef.current);
  }, []);

  // 바닥에 닿으면 고정 타이머 시작, 떠 있으면 해제
  useEffect(() => {
    if (!activePiece || !options.active) return;
    if (engine.checkCollision(activePiece, 0, 1)) {
      if (!lockTimer.current) {
        lockTimer.current = window.setTimeout(() => {
          lockTimer.current = null;
          lockAndSpawn();
        }, options.lockDelayMs);
      }
    } else {
      resetLockTimer();
    }
  }, [activePiece, grid, options.active, options.lockDelayMs, engine, lockAndSpawn, resetLockTimer]);

  useEffect(() => {
    if (options.frozen) return;
    const interval = setInterval(drop, options.gravityMs);
    return () => clearInterval(interval);
  }, [drop, options.gravityMs, options.frozen]);

  const stopMovement = useCallback(() => {
    if (dasTimer.current) clearTimeout(dasTimer.current);
    if (arrInterval.current) clearInterval(arrInterval.current);
    dasTimer.current = null;
    arrInterval.current = null;
    currentMoveKey.current = null;
  }, []);

  const startMovement = useCallback((key: 'LEFT' | 'RIGHT') => {
    if (currentMoveKey.current === key) return;
    stopMovement();
    currentMoveKey.current = key;
    const dir = key === 'LEFT' ? -1 : 1;
    shift(dir);
    dasTimer.current = window.setTimeout(() => {
      if (settings.arr === 0) {
        instantMove(dir);
      } else {
        arrInterval.current = window.setInterval(() => shift(dir), settings.arr);
      }
    }, settings.das);
  }, [shift, settings.das, settings.arr, stopMovement, instantMove]);

  const startSoftDrop = useCallback(() => {
    if (sdrInterval.current) return;
    if (settings.sdr === 0) {
      while (tryMove(0, 1)) { /* 즉시 바닥까지 */ }
    } else {
      drop();
      sdrInterval.current = window.setInterval(drop, settings.sdr);
    }
  }, [drop, settings.sdr, tryMove]);

  const stopSoftDrop = useCallback(() => {
    if (sdrInterval.current) clearInterval(sdrInterval.current);
    sdrInterval.current = null;
  }, []);

  useEffect(() => {
    const { keys } = settings;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!activeRef.current) return;
      if (e.repeat && [keys.moveLeft, keys.moveRight, keys.softDrop].includes(e.code)) {
        e.preventDefault();
        return;
      }
      switch (e.code) {
        case keys.moveLeft: e.preventDefault(); startMovement('LEFT'); break;
        case keys.moveRight: e.preventDefault(); startMovement('RIGHT'); break;
        case keys.rotateCW: if (!e.repeat) { e.preventDefault(); rotatePiece('CW'); } break;
        case keys.rotateCCW: if (!e.repeat) { e.preventDefault(); rotatePiece('CCW'); } break;
        case keys.softDrop: e.preventDefault(); startSoftDrop(); break;
        case keys.hardDrop: if (!e.repeat) { e.preventDefault(); hardDrop(); } break;
        case keys.hold: if (!e.repeat) { e.preventDefault(); hold(); } break;
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === keys.moveLeft || e.code === keys.moveRight) {
        const keyId = e.code === keys.moveLeft ? 'LEFT' : 'RIGHT';
        if (currentMoveKey.current === keyId) stopMovement();
      }
      if (e.code === keys.softDrop) stopSoftDrop();
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      stopMovement();
      stopSoftDrop();
    };
  }, [settings, rotatePiece, hardDrop, hold, startMovement, stopMovement, startSoftDrop, stopSoftDrop]);

  // 비활성화되면 모든 타이머 정지, 처음 활성화될 때 첫 블록 소환
  useEffect(() => {
    if (!options.active) {
      resetLockTimer();
      stopMovement();
      stopSoftDrop();
      return;
    }
    if (!initialized.current) {
      initialized.current = true;
      scheduleMirror();
      spawn(undefined, true);
    }
  }, [options.active, spawn, resetLockTimer, stopMovement, stopSoftDrop, scheduleMirror]);

  useEffect(() => resetLockTimer, [resetLockTimer]);

  return {
    grid,
    activePiece,
    ghostPiece,
    nextQueue: nextQueue.slice(0, options.previewCount),
    holdPiece,
    incoming,
    queueGarbage,
    drillRows,
    convertGarbage,
    currentCombo,
    seedDig,
    stackHeight,
  };
};
