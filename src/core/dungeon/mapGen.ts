import type { DungeonMap, MapCell, Marker } from '../../types/dungeon';
import { pick, randInt, shuffle } from '../random';

/** 막마다 맵이 커진다. */
export const ACT_MAP_SIZES = [
  { cols: 12, rows: 6 },
  { cols: 14, rows: 6 },
  { cols: 16, rows: 7 },
  { cols: 18, rows: 7 },
  { cols: 20, rows: 8 },
];

/** 처음부터 밝혀져 있는 왼쪽 열 수 */
export const START_ACTIVE_COLS = 2;
/** 보스 관문 바로 앞 두 칸은 통로로 비워 둔다. 표식을 놓지 않는다. */
export const GATE_CORRIDOR_CELLS = 2;
/** 블록을 놓으면 주변 몇 칸(체비셰프 거리)까지 밝혀지는지 */
export const ACTIVATE_RADIUS = 2;

export const rowsOf = (map: DungeonMap) => map.length;
export const colsOf = (map: DungeonMap) => map[0]?.length ?? 0;
export const inMap = (map: DungeonMap, r: number, c: number) => r >= 0 && r < rowsOf(map) && c >= 0 && c < colsOf(map);

export const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

export const mapSizeForAct = (act: number) => ACT_MAP_SIZES[Math.max(1, Math.min(act, ACT_MAP_SIZES.length)) - 1];

const emptyCell = (): MapCell => ({
  active: false,
  marker: null,
  tile: null,
});

/** 같은 행의 표식끼리 최소 열 간격 */
const MARKER_GAP = 2;
/** 구간 중앙에서 좌우로 흔들리는 폭. 너무 크면 구간 사이에 빈틈이 생긴다. */
const MARKER_JITTER = 1;

/**
 * 특수 표식 수. 막이 올라갈수록 엘리트·상점·캠프·이벤트가 늘어난다.
 * 나머지 자리는 몬스터가 채운다.
 */
const specialPlan = (act: number, cols: number): { marker: Marker; count: number; minCol: number; maxCol: number }[] => [
  { marker: 'SHOP', count: 1 + Math.floor((act - 1) / 2), minCol: 3, maxCol: cols - 3 },
  { marker: 'CAMP', count: 1 + Math.floor((act - 1) / 2), minCol: 4, maxCol: cols - 2 },
  { marker: 'EVENT', count: act, minCol: START_ACTIVE_COLS, maxCol: cols - 1 },
  { marker: 'ELITE', count: act, minCol: Math.floor(cols / 2), maxCol: cols - 1 },
];

/**
 * 행마다 2~5개의 표식 자리를 고른다. 막이 올라갈수록 한 행에 더 많이 놓인다.
 * 완전 무작위로 고르면 표식이 한쪽에 몰리고 다른 쪽은 텅 비기 쉬워서, 블록을 놓아도
 * 아무것도 덮지 못하는 경우가 잦았다. 그 대신 사용 가능한 열을 표식 수만큼 구간으로
 * 나누고 각 구간 중앙 근처에 하나씩 놓아, 블록 하나를 놓을 때마다 표식 하나는
 * 가급적 덮이게 한다 (2026-09-17).
 */
const pickSlots = (act: number, rows: number, cols: number) => {
  const minPerRow = act >= 4 ? 3 : 2;
  const maxPerRow = Math.min(5, 2 + act);
  const usableStart = START_ACTIVE_COLS;
  const usableCols = cols - usableStart;
  const slots: { r: number; c: number }[] = [];
  for (let r = 0; r < rows; r++) {
    // 표식 수는 범위의 위쪽 절반에서 골라, 큰 빈 구간이 남을 여지를 줄인다.
    const count = randInt(Math.ceil((minPerRow + maxPerRow) / 2), maxPerRow);
    const segment = usableCols / count;
    let prev = -Infinity;
    for (let i = 0; i < count; i++) {
      // 각 표식은 자기 구간 안에서만 흔들려서, 옆 구간과 겹쳐 빈틈이 커지지 않게 한다.
      const segStart = usableStart + Math.floor(i * segment);
      const segEnd = i === count - 1 ? cols - 1 : usableStart + Math.floor((i + 1) * segment) - 1;
      const center = (segStart + segEnd) / 2;
      let c = Math.round(center) + randInt(-MARKER_JITTER, MARKER_JITTER);
      c = Math.max(segStart, Math.min(segEnd, c));
      if (c - prev < MARKER_GAP) c = Math.min(segEnd, prev + MARKER_GAP);
      slots.push({ r, c });
      prev = c;
    }
  }
  return slots;
};

/** 처음부터 밝혀진 1~2열에 놓는 표식 후보. 둘 중 하나만 놓아 첫 블록부터 상호작용이 생기게 한다. */
const START_MARKERS: Marker[] = ['MONSTER', 'EVENT'];

const placeStartMarkers = (map: DungeonMap) => {
  const r = randInt(0, rowsOf(map) - 1);
  // 같은 행 표식과 MARKER_GAP 이상 떨어뜨린다 (1열은 항상 3열과 2칸 간격)
  const cols = shuffle(Array.from({ length: START_ACTIVE_COLS }, (_, c) => c))
    .filter(c => !map[r].some((cell, cc) => cell.marker && Math.abs(cc - c) < MARKER_GAP));
  map[r][cols[0] ?? 0].marker = pick(START_MARKERS);
};

export type GeneratedMap = { map: DungeonMap; gateRows: number[] };

export const generateMap = (act: number): GeneratedMap => {
  const { rows, cols } = mapSizeForAct(act);
  const map: DungeonMap = Array.from({ length: rows }, () => Array.from({ length: cols }, emptyCell));
  const gateRow = randInt(1, rows - 3);
  const free = shuffle(pickSlots(act, rows, cols));

  for (const plan of specialPlan(act, cols)) {
    for (let n = 0; n < plan.count; n++) {
      const i = free.findIndex(p => p.c >= plan.minCol && p.c <= plan.maxCol);
      if (i < 0) break;
      const [slot] = free.splice(i, 1);
      map[slot.r][slot.c].marker = plan.marker;
    }
  }
  free.forEach(p => { map[p.r][p.c].marker = 'MONSTER'; });
  placeStartMarkers(map);

  const gateRows = Array.from({ length: GATE_CORRIDOR_CELLS }, (_, i) => gateRow + i);
  // 관문 바로 앞 두 칸은 통로로 비워 둔다
  for (const r of gateRows) map[r][cols - 1].marker = null;
  return { map: activate(map), gateRows };
};

/** 시작 열과, 블록이 놓인 칸 주변 ACTIVATE_RADIUS 칸을 밝힌다. */
export const activate = (map: DungeonMap): DungeonMap => {
  const next = map.map(row => row.map(c => ({ ...c })));
  const rows = rowsOf(next);
  const cols = colsOf(next);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < START_ACTIVE_COLS; c++) next[r][c].active = true;
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!next[r][c].tile) continue;
      for (let dr = -ACTIVATE_RADIUS; dr <= ACTIVATE_RADIUS; dr++) {
        for (let dc = -ACTIVATE_RADIUS; dc <= ACTIVATE_RADIUS; dc++) {
          if (inMap(next, r + dr, c + dc)) next[r + dr][c + dc].active = true;
        }
      }
    }
  }
  return next;
};
