import { CURSE_COLOR, CURSE_SHAPES, TETROMINOS, GRID_WIDTH, GRID_HEIGHT, BUFFER_HEIGHT, TOTAL_HEIGHT, SRS_KICKS, SRS_KICKS_I } from './constants';
import { TetrominoGenerator } from './TetrominoGenerator';
import type { Piece } from './constants';
import type { PieceKind, TetrominoType } from '../types/tetromino';

export const GARBAGE_COLOR = '#3d4148';
/** 폭탄 칸 색. 방해줄보다 붉게 해서 바로 눈에 띄게 한다. */
export const BOMB_COLOR = '#6d2320';

export type CellKind = PieceKind | 'GARBAGE';

/**
 * 보드 한 칸. 강화 시스템에서 칸마다 미노 종류를 읽을 수 있도록 색 외에 종류도 저장한다.
 * 특수 전투 규칙에서 쓰는 표시도 여기에 붙는다. 폭탄은 남은 숫자를, 보물은 참을 갖는다.
 */
export type Cell = { kind: CellKind; color: string; placedAt: number; bomb?: number; treasure?: boolean } | null;

/** 지운 칸의 종류별 개수 (강화 데미지 계산용) */
export type KindCounts = Partial<Record<CellKind, number>>;

export type ClearInfo = {
  lines: number;
  /** 이번에 지운 줄에 들어 있던 보물 칸 수 (발굴) */
  treasures: number;
  /** 이번에 지운 줄에서 없앤 폭탄 수 (폭탄 해체) */
  defused: number;
  /** 지워진 줄의 위치 (연출용). 지우기 전 격자 기준이다. */
  rows: number[];
  isTSpin: boolean;
  isTSpinMini: boolean;
  isPerfectClear: boolean;
  combo: number;
  pieceType: PieceKind;
  kinds: KindCounts;
};

const countRow = (row: Cell[], into: KindCounts) => {
  for (const cell of row) {
    if (cell) into[cell.kind] = (into[cell.kind] ?? 0) + 1;
  }
};

/**
 * 테트리스의 핵심 게임 로직과 그리드 상태를 관리하는 엔진 클래스입니다.
 */
export class TetrisEngine {
  grid: Cell[][];
  generator: TetrominoGenerator;
  holdPiece: PieceKind | null = null;
  canHold: boolean = true;
  lastMoveWasRotation: boolean = false;
  lastKickIndex: number = -1;

  combo: number = -1;

  /** 마지막 줄 제거에서 나온 보물 칸 수와 없앤 폭탄 수 (특수 전투 규칙) */
  lastTreasures: number = 0;
  lastDefused: number = 0;

  /** 주술사: 자연 소환 n개마다 저주 미노 (0이면 없음). 7-bag 순서는 건드리지 않는다. */
  hexEvery = 0;
  naturalSpawns = 0;

  constructor() {
    this.grid = this.createEmptyGrid();
    this.generator = new TetrominoGenerator();
  }

  createEmptyGrid(): Cell[][] {
    return Array.from({ length: TOTAL_HEIGHT }, () => Array(GRID_WIDTH).fill(null));
  }

  /**
   * 새로운 블록을 소환합니다.
   */
  spawnPiece(type?: PieceKind, isNatural: boolean = true): Piece {
    if (isNatural) {
      this.canHold = true;
    }

    if (isNatural && !type && this.hexEvery > 0) {
      this.naturalSpawns += 1;
      if (this.naturalSpawns % this.hexEvery === 0) return this.spawnCurse();
    }

    // 홀드에서 꺼낸 저주 미노는 모양을 다시 뽑아 소환한다
    if (type === 'CURSE') return this.spawnCurse();

    const finalType = type || this.generator.getNextPiece();

    const pieceData = TETROMINOS[finalType];
    this.lastMoveWasRotation = false;
    this.lastKickIndex = -1;

    return {
      type: finalType,
      shape: [...pieceData.shape.map(row => [...row])],
      pos: {
        x: Math.floor(GRID_WIDTH / 2) - Math.floor(pieceData.shape[0].length / 2),
        y: finalType === 'I' ? -1 : 0
      },
      color: pieceData.color,
      rotation: 0,
    };
  }

  setHexEvery(n: number): void {
    this.hexEvery = n;
  }

  /** 가방마다 더 넣을 블록을 정한다 (긴 미노 교본) */
  setBagExtra(type: TetrominoType | null): void {
    this.generator.setExtra(type);
  }

  /** 바닥부터 가장 높이 쌓인 칸까지의 줄 수 */
  stackHeight(): number {
    for (let y = 0; y < TOTAL_HEIGHT; y++) {
      if (this.grid[y].some(cell => cell !== null)) return TOTAL_HEIGHT - y;
    }
    return 0;
  }

  private spawnCurse(): Piece {
    const shape = CURSE_SHAPES[Math.floor(Math.random() * CURSE_SHAPES.length)];
    this.lastMoveWasRotation = false;
    this.lastKickIndex = -1;
    return {
      type: 'CURSE',
      shape: shape.map(row => [...row]),
      pos: { x: Math.floor(GRID_WIDTH / 2) - 1, y: 0 },
      color: CURSE_COLOR,
      rotation: 0,
    };
  }

  hold(currentType: PieceKind): PieceKind | null {
    if (!this.canHold) return null;

    const prevHold = this.holdPiece;
    this.holdPiece = currentType;
    this.canHold = false;
    return prevHold;
  }

  /** 다음 5개. 주술사가 있으면 저주 미노 차례를 끼워 넣는다 */
  getNextFive(): PieceKind[] {
    const bag = this.generator.getPreview(5);
    const out: PieceKind[] = [];
    for (let k = 1; out.length < 5; k++) {
      if (this.hexEvery > 0 && (this.naturalSpawns + k) % this.hexEvery === 0) out.push('CURSE');
      else out.push(bag.shift()!);
    }
    return out;
  }

  movePiece(piece: Piece, dx: number, dy: number): Piece | null {
    if (this.checkCollision(piece, dx, dy)) {
      return null;
    }
    this.lastMoveWasRotation = false;
    return {
      ...piece,
      pos: { x: piece.pos.x + dx, y: piece.pos.y + dy }
    };
  }

  rotatePiece(piece: Piece, direction: 'CW' | 'CCW'): Piece | null {
    const kick = this.getSRSKick(piece, direction);
    if (!kick) return null;

    const newShape = this.rotate(piece, direction);
    this.lastMoveWasRotation = true;
    return {
      ...piece,
      shape: newShape,
      pos: { x: piece.pos.x + kick.x, y: piece.pos.y + kick.y },
      rotation: kick.nextRotation
    };
  }

  checkCollision(piece: Piece, offsetX = 0, offsetY = 0, newShape?: number[][]): boolean {
    const shape = newShape || piece.shape;
    for (let y = 0; y < shape.length; y++) {
      for (let x = 0; x < shape[y].length; x++) {
        if (shape[y][x]) {
          const nextX = piece.pos.x + x + offsetX;
          const nextY = piece.pos.y + y + offsetY;

          if (nextX < 0 || nextX >= GRID_WIDTH || nextY >= TOTAL_HEIGHT) {
            return true;
          }

          if (nextY >= 0 && this.grid[nextY][nextX]) {
            return true;
          }
        }
      }
    }
    return false;
  }

  lockPiece(piece: Piece, opts: { keepCombo?: boolean } = {}): ClearInfo {
    const now = Date.now();
    piece.shape.forEach((row, y) => {
      row.forEach((value, x) => {
        if (value) {
          const gridY = piece.pos.y + y;
          const gridX = piece.pos.x + x;
          if (gridY >= 0 && gridY < TOTAL_HEIGHT && gridX >= 0 && gridX < GRID_WIDTH) {
            this.grid[gridY][gridX] = { kind: piece.type, color: piece.color, placedAt: now };
          }
        }
      });
    });

    const tspinInfo = this.checkTSpin(piece);
    const kinds: KindCounts = {};
    const clearedRows: number[] = [];
    const linesCleared = this.clearLines(kinds, clearedRows);
    const isPerfectClear = linesCleared > 0 && this.grid.every(row => row.every(cell => cell === null));

    // 광전사 스킬 중에는 줄을 못 지워도 콤보가 유지된다
    if (linesCleared > 0) this.combo += 1;
    else if (!opts.keepCombo) this.combo = -1;

    return {
      lines: linesCleared,
      treasures: this.lastTreasures,
      defused: this.lastDefused,
      rows: clearedRows,
      isTSpin: tspinInfo.isTSpin,
      isTSpinMini: tspinInfo.isMini,
      isPerfectClear,
      combo: this.combo,
      pieceType: piece.type,
      kinds,
    };
  }

  /** 드릴 스킬: 맨 아래 n줄을 채워짐과 상관없이 제거한다. */
  removeBottomRows(n: number): KindCounts {
    const kinds: KindCounts = {};
    const rows = Math.min(n, TOTAL_HEIGHT);
    const removed = this.grid.splice(TOTAL_HEIGHT - rows, rows);
    removed.forEach(row => countRow(row, kinds));
    for (let i = 0; i < rows; i++) this.grid.unshift(Array(GRID_WIDTH).fill(null));
    return kinds;
  }

  /** 연금술 스킬: 방해줄 칸을 L/J 칸으로 바꾸고, 바꾼 칸 수를 돌려준다. */
  convertGarbage(): number {
    let count = 0;
    this.grid.forEach(row => row.forEach((cell, x) => {
      if (cell?.kind !== 'GARBAGE' && cell?.kind !== 'CURSE') return;
      const kind = count % 2 === 0 ? 'L' : 'J';
      row[x] = { kind, color: TETROMINOS[kind].color, placedAt: cell.placedAt };
      count += 1;
    }));
    return count;
  }

/**
   * 바닥에서 방해줄을 밀어 올린다. 한 번에 들어오는 줄은 같은 열에 구멍이 뚫린다.
   * 천장 밖으로 밀려난 칸은 사라진다. 이것만으로는 천장 충돌이 되지 않는다.
   * 충돌은 새 블록이 나올 자리가 막혔을 때만 난다 (TETR.IO의 블록 아웃과 같다).
   */
  addGarbage(count: number): void {
    const hole = Math.floor(Math.random() * GRID_WIDTH);
    const now = Date.now();
    for (let i = 0; i < count; i++) {
      this.grid.shift();
      this.grid.push(Array.from({ length: GRID_WIDTH }, (_, x): Cell =>
        x === hole ? null : { kind: 'GARBAGE', color: GARBAGE_COLOR, placedAt: now }));
    }
  }

  /** 천장에 닿았을 때 보드 위쪽 절반을 비운다. */
  clearTopHalf(): void {
    for (let y = 0; y < BUFFER_HEIGHT + GRID_HEIGHT / 2; y++) {
      this.grid[y] = Array(GRID_WIDTH).fill(null);
    }
    this.combo = -1;
  }

  /**
   * 발굴: 바닥에 방해줄을 깔고 그 안에 보물을 묻는다.
   * 줄마다 구멍을 하나씩 다른 자리에 두어 한 번에 여러 줄이 지워지지 않게 한다.
   */
  seedDig(rows: number, treasures: number): void {
    const now = Date.now();
    const n = Math.min(rows, GRID_HEIGHT - 2);
    for (let i = 0; i < n; i++) {
      const hole = Math.floor(Math.random() * GRID_WIDTH);
      this.grid.shift();
      this.grid.push(Array.from({ length: GRID_WIDTH }, (_, x): Cell =>
        x === hole ? null : { kind: 'GARBAGE', color: GARBAGE_COLOR, placedAt: now }));
    }
    // 묻힌 칸 중에서 보물 자리를 고른다
    const spots: { y: number; x: number }[] = [];
    for (let y = TOTAL_HEIGHT - n; y < TOTAL_HEIGHT; y++) {
      for (let x = 0; x < GRID_WIDTH; x++) if (this.grid[y][x]) spots.push({ y, x });
    }
    for (let i = 0; i < treasures && spots.length > 0; i++) {
      const [spot] = spots.splice(Math.floor(Math.random() * spots.length), 1);
      const cell = this.grid[spot.y][spot.x];
      if (cell) cell.treasure = true;
    }
  }

  /**
   * 폭탄 해체: 쌓인 블록 위에 폭탄을 하나 얹는다.
   * 가장 낮게 쌓인 칸을 골라, 플레이어가 지울 수 있는 자리에 둔다.
   */
  plantBomb(fuse: number): boolean {
    const now = Date.now();
    let best = -1;
    let bestTop = -1;
    for (let x = 0; x < GRID_WIDTH; x++) {
      let top = TOTAL_HEIGHT;
      for (let y = 0; y < TOTAL_HEIGHT; y++) {
        if (this.grid[y][x]) { top = y; break; }
      }
      if (top > bestTop) { bestTop = top; best = x; }
    }
    const y = bestTop - 1;
    if (best < 0 || y < BUFFER_HEIGHT) return false;
    this.grid[y][best] = { kind: 'GARBAGE', color: BOMB_COLOR, placedAt: now, bomb: fuse };
    return true;
  }

  /** 블록을 놓을 때마다 폭탄 숫자를 하나씩 줄인다. 0이 된 폭탄은 사라지고 그 수를 돌려준다. */
  tickBombs(): number {
    let exploded = 0;
    for (let y = 0; y < TOTAL_HEIGHT; y++) {
      for (let x = 0; x < GRID_WIDTH; x++) {
        const cell = this.grid[y][x];
        if (!cell || cell.bomb === undefined) continue;
        cell.bomb -= 1;
        if (cell.bomb <= 0) {
          this.grid[y][x] = null;
          exploded += 1;
        }
      }
    }
    return exploded;
  }

  /** 엘리트 변형 '거울': 쌓인 블록을 좌우 반전한다. */
  mirror(): void {
    this.grid = this.grid.map(row => [...row].reverse());
  }

  clearLines(kinds?: KindCounts, rows?: number[]): number {
    let linesCleared = 0;
    // 지운 줄에 묻혀 있던 보물과 폭탄을 센다
    this.lastTreasures = 0;
    this.lastDefused = 0;
    // 위에서 몇 줄이 빠졌는지 세어, 지우기 전 위치를 그대로 알려 준다
    for (let y = TOTAL_HEIGHT - 1; y >= 0; y--) {
      if (this.grid[y].every(cell => cell !== null)) {
        for (const cell of this.grid[y]) {
          if (cell?.treasure) this.lastTreasures += 1;
          if (cell?.bomb !== undefined) this.lastDefused += 1;
        }
        if (kinds) countRow(this.grid[y], kinds);
        if (rows) rows.push(y + linesCleared);
        this.grid.splice(y, 1);
        this.grid.unshift(Array(GRID_WIDTH).fill(null));
        linesCleared++;
        y++;
      }
    }
    return linesCleared;
  }

  rotate(piece: Piece, direction: 'CW' | 'CCW' = 'CW'): number[][] {
    const size = piece.shape.length;
    const newShape = Array.from({ length: size }, () => Array(size).fill(0));
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (direction === 'CW') {
          newShape[x][size - 1 - y] = piece.shape[y][x];
        } else {
          newShape[size - 1 - x][y] = piece.shape[y][x];
        }
      }
    }
    return newShape;
  }

  getSRSKick(piece: Piece, direction: 'CW' | 'CCW'): { x: number, y: number, nextRotation: number } | null {
    const nextRotation = (piece.rotation + (direction === 'CW' ? 1 : 3)) % 4;
    const key = `${piece.rotation}-${nextRotation}`;
    const kicks = piece.type === 'I' ? SRS_KICKS_I[key] : SRS_KICKS[key];
    const newShape = this.rotate(piece, direction);

    for (let i = 0; i < kicks.length; i++) {
      const kick = kicks[i];
      if (!this.checkCollision(piece, kick.x, kick.y, newShape)) {
        this.lastKickIndex = i;
        return { x: kick.x, y: kick.y, nextRotation };
      }
    }
    return null;
  }

  checkTSpin(piece: Piece): { isTSpin: boolean, isMini: boolean } {
    if (piece.type !== 'T' || !this.lastMoveWasRotation) {
      return { isTSpin: false, isMini: false };
    }

    const corners = [
      { x: 0, y: 0 }, { x: 2, y: 0 },
      { x: 0, y: 2 }, { x: 2, y: 2 }
    ];

    let occupiedCorners = 0;
    const isOccupied = (ox: number, oy: number) => {
      const gx = piece.pos.x + ox;
      const gy = piece.pos.y + oy;
      return gx < 0 || gx >= GRID_WIDTH || gy >= TOTAL_HEIGHT || (gy >= 0 && this.grid[gy][gx] !== null);
    };

    const states = corners.map(c => isOccupied(c.x, c.y));
    states.forEach(s => { if (s) occupiedCorners++; });

    if (occupiedCorners < 3) return { isTSpin: false, isMini: false };

    // 앞쪽 두 모서리(T가 향한 쪽)가 모두 막혀 있으면 정식 T-스핀, 하나뿐이면 미니.
    // 마지막 킥이 T-스핀 전용 킥이면 미니라도 정식으로 올려 준다.
    const FRONT_CORNERS = [
      [0, 1], // 위를 향함: 왼쪽 위, 오른쪽 위
      [1, 3], // 오른쪽: 오른쪽 위, 오른쪽 아래
      [2, 3], // 아래: 왼쪽 아래, 오른쪽 아래
      [0, 2], // 왼쪽: 왼쪽 위, 왼쪽 아래
    ][piece.rotation % 4];
    const frontFilled = FRONT_CORNERS.every(i => states[i]);
    const isMini = !frontFilled && this.lastKickIndex !== 4;
    return { isTSpin: true, isMini };
  }
}
