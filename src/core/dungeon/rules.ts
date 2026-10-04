import type { DungeonMap, MapCell, Marker, TileCard } from '../../types/dungeon';
import { DIRS, activate, colsOf, inMap, rowsOf } from './mapGen';
import { SHAPES, rotateCells } from './shapes';

export type PlacementCell = { r: number; c: number; index: number };

export type PlacementError = 'OUT_OF_BOUNDS' | 'INACTIVE' | 'OCCUPIED';

const cloneMap = (map: DungeonMap): DungeonMap => map.map(row => row.map(c => ({ ...c })));

/** 열 클리어 판정용: 블록이 있으면 채워진 칸 */
export const isFilled = (cell: MapCell) => cell.tile !== null;

export const isColumnFilled = (map: DungeonMap, col: number) => map.every(row => isFilled(row[col]));

/** 활성화된 빈칸이면 어디든 놓을 수 있다. */
export const isPlaceableCell = (cell: MapCell) => cell.active && !cell.tile;

/** 맵 오른쪽 바깥의 관문 칸인가 (열 번호 = 맵 너비) */
export const isGateCell = (map: DungeonMap, gateRows: number[], r: number, c: number) =>
  c === colsOf(map) && gateRows.includes(r);

/** 카드를 회전한 뒤, 모양의 바운딩 박스 중앙이 (row, col)에 오도록 배치한 셀 목록. */
export const getPlacementCells = (card: TileCard, rotation: number, row: number, col: number): PlacementCell[] => {
  const cells = rotateCells(SHAPES[card.shape].cells, rotation);
  const w = Math.max(...cells.map(c => c.x)) + 1;
  const h = Math.max(...cells.map(c => c.y)) + 1;
  const ox = col - Math.floor((w - 1) / 2);
  const oy = row - Math.floor((h - 1) / 2);
  return cells.map((c, index) => ({ r: oy + c.y, c: ox + c.x, index }));
};

/**
 * 맵 안의 칸은 활성화된 빈칸이어야 한다.
 * 관문 행에서는 블록이 맵 오른쪽 끝을 넘어 관문을 뚫고 들어갈 수 있다(바로 앞 칸이 밝혀져 있을 때).
 */
export const checkPlacement = (map: DungeonMap, cells: PlacementCell[], gateRows: number[]): PlacementError | null => {
  const last = colsOf(map) - 1;
  for (const p of cells) {
    if (isGateCell(map, gateRows, p.r, p.c)) {
      if (!map[p.r][last].active) return 'INACTIVE';
      continue;
    }
    if (!inMap(map, p.r, p.c)) return 'OUT_OF_BOUNDS';
  }
  const inside = cells.filter(p => inMap(map, p.r, p.c));
  if (inside.some(p => !map[p.r][p.c].active)) return 'INACTIVE';
  if (inside.some(p => !isPlaceableCell(map[p.r][p.c]))) return 'OCCUPIED';
  return null;
};

/**
 * 보스 관문에 닿는 배치인가.
 * 관문 행의 마지막 열에 블록이 놓이면(관문과 맞닿으면) 관문을 뚫고 들어간 것과 같다.
 */
export const touchesGate = (map: DungeonMap, gateRows: number[], cells: { r: number; c: number }[]) => {
  const last = colsOf(map) - 1;
  return cells.some(p => gateRows.includes(p.r) && p.c >= last);
};

/** 이 카드를 맵 어딘가에 놓을 수 있는가 */
export const canPlaceAnywhere = (map: DungeonMap, gateRows: number[], card: TileCard): boolean => {
  for (let rot = 0; rot < 4; rot++) {
    for (let r = 0; r < rowsOf(map); r++) {
      for (let c = 0; c <= colsOf(map); c++) {
        if (checkPlacement(map, getPlacementCells(card, rot, r, c), gateRows) === null) return true;
      }
    }
  }
  return false;
};

export type PlacementResult = {
  map: DungeonMap;
  /** 이번 배치로 덮어서 발동한 표식 */
  markers: { marker: Marker; r: number; c: number }[];
  /** 관문에 닿았는가 (맞닿거나 뚫고 들어감) */
  breached: boolean;
};

export const applyPlacement = (map: DungeonMap, card: TileCard, cells: PlacementCell[], gateRows: number[], extraRadius = 0): PlacementResult => {
  const next = cloneMap(map);
  const markers: PlacementResult['markers'] = [];
  const breached = touchesGate(map, gateRows, cells);
  for (const p of cells) {
    if (isGateCell(map, gateRows, p.r, p.c)) continue;
    const target = next[p.r][p.c];
    target.tile = { cardId: card.id, shape: card.shape };
    if (target.marker) {
      markers.push({ marker: target.marker, r: p.r, c: p.c });
      target.marker = null;
    }
  }
  return { map: activate(next, extraRadius), markers, breached };
};

export const findNewFullColumns = (map: DungeonMap, purified: boolean[]): number[] => {
  const cols: number[] = [];
  for (let c = 0; c < colsOf(map); c++) {
    if (!purified[c] && isColumnFilled(map, c)) cols.push(c);
  }
  return cols;
};

/** 퍼펙트 핏: 배치한 블록 바깥으로 맞닿은 칸이 모두 채워져 있다(맵 밖 포함). */
export const isPerfectFit = (map: DungeonMap, cells: PlacementCell[]): boolean => {
  const own = new Set(cells.map(p => `${p.r},${p.c}`));
  return cells.every(p =>
    DIRS.every(([dr, dc]) => {
      const r = p.r + dr;
      const c = p.c + dc;
      if (!inMap(map, r, c) || own.has(`${r},${c}`)) return true;
      return isFilled(map[r][c]);
    }),
  );
};

export const isPerfectClear = (map: DungeonMap): boolean => map.every(row => row.every(isFilled));

