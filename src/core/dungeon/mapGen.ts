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
 * 막마다 놓는 방의 수 (2026-09-27 개편).
 *
 * 예전에는 특수 표식만 정해 두고 남는 자리를 전부 몬스터로 채웠다.
 * 그래서 앞 막이 일반 전투로만 채워지고, 뒤 막의 구성도 맵 크기에 휘둘렸다.
 * 이제 다섯 종류를 모두 여기에 적어 두고 그 수만큼만 놓는다.
 *
 * 흐름은 이렇다. 1·2막은 이벤트로 이야기를 풀고, 3막부터 상점과 캠프가 늘어난다.
 * 4막부터는 일반 전투보다 엘리트가 많아져서, 남은 길이 곧 위험한 길이 된다.
 */
export const ROOM_PLAN: Record<Marker, number>[] = [
  { MONSTER: 9, ELITE: 1, EVENT: 5, SHOP: 1, CAMP: 1 },
  { MONSTER: 10, ELITE: 2, EVENT: 5, SHOP: 1, CAMP: 1 },
  { MONSTER: 13, ELITE: 5, EVENT: 5, SHOP: 3, CAMP: 3 },
  { MONSTER: 9, ELITE: 10, EVENT: 5, SHOP: 3, CAMP: 3 },
  { MONSTER: 8, ELITE: 13, EVENT: 5, SHOP: 3, CAMP: 3 },
];

export const roomPlanForAct = (act: number) =>
  ROOM_PLAN[Math.max(1, Math.min(act, ROOM_PLAN.length)) - 1];

/**
 * 표식마다 놓을 수 있는 열 범위.
 * 엘리트는 맵 오른쪽 절반에만 나오고, 상점과 캠프는 양 끝을 피한다.
 */
const colRange = (marker: Marker, cols: number): [number, number] => {
  if (marker === 'SHOP') return [3, cols - 3];
  if (marker === 'CAMP') return [4, cols - 2];
  if (marker === 'ELITE') return [Math.floor(cols / 2), cols - 1];
  return [START_ACTIVE_COLS, cols - 1];
};

/** 자리를 좁게 요구하는 것부터 놓아야 원하는 수를 채운다. 엘리트는 오른쪽 절반뿐이라 가장 먼저다. */
const PLACE_ORDER: Marker[] = ['ELITE', 'SHOP', 'CAMP', 'EVENT', 'MONSTER'];

/**
 * 행마다 2~5개의 표식 자리를 고른다. 막이 올라갈수록 한 행에 더 많이 놓인다.
 * 완전 무작위로 고르면 표식이 한쪽에 몰리고 다른 쪽은 텅 비기 쉬워서, 블록을 놓아도
 * 아무것도 덮지 못하는 경우가 잦았다. 그 대신 사용 가능한 열을 표식 수만큼 구간으로
 * 나누고 각 구간 중앙 근처에 하나씩 놓아, 블록 하나를 놓을 때마다 표식 하나는
 * 가급적 덮이게 한다 (2026-09-17).
 */
const pickSlots = (total: number, rows: number, cols: number, blocked: Set<string>) => {
  const usableStart = START_ACTIVE_COLS;
  const usableCols = cols - usableStart;
  // 한 행에 몰리지 않게 목표 수를 행마다 고르게 나눈다
  const perRow = Array.from({ length: rows }, () => Math.floor(total / rows));
  for (const r of shuffle(Array.from({ length: rows }, (_, i) => i)).slice(0, total % rows)) {
    perRow[r] += 1;
  }
  const slots: { r: number; c: number }[] = [];
  // 관문 통로처럼 표식을 놓을 수 없는 칸은 처음부터 자리로 치지 않는다
  const taken = new Set(blocked);
  const put = (r: number, c: number) => {
    const key = `${r},${c}`;
    if (taken.has(key)) return false;
    taken.add(key);
    slots.push({ r, c });
    return true;
  };
  for (let r = 0; r < rows; r++) {
    const count = perRow[r];
    if (count <= 0) continue;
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
      if (put(r, c)) prev = c;
    }
  }
  // 구간이 좁아 자리가 겹치면 목표 수에 모자란다. 남은 칸에서 간격을 지키며 채운다.
  if (slots.length < total) {
    const spare = shuffle(
      Array.from({ length: rows }, (_, r) => Array.from({ length: usableCols }, (_, i) => ({ r, c: usableStart + i })))
        .flat()
        .filter(p => !taken.has(`${p.r},${p.c}`)),
    );
    for (const p of spare) {
      if (slots.length >= total) break;
      if (slots.some(q => q.r === p.r && Math.abs(q.c - p.c) < MARKER_GAP)) continue;
      put(p.r, p.c);
    }
  }
  return slots;
};

/** 처음부터 밝혀진 1~2열에 놓는 표식 후보. 둘 중 하나만 놓아 첫 블록부터 상호작용이 생기게 한다. */
const START_MARKERS: Marker[] = ['MONSTER', 'EVENT'];

const placeStartMarkers = (map: DungeonMap): Marker => {
  const r = randInt(0, rowsOf(map) - 1);
  // 같은 행 표식과 MARKER_GAP 이상 떨어뜨린다 (1열은 항상 3열과 2칸 간격)
  const cols = shuffle(Array.from({ length: START_ACTIVE_COLS }, (_, c) => c))
    .filter(c => !map[r].some((cell, cc) => cell.marker && Math.abs(cc - c) < MARKER_GAP));
  const marker = pick(START_MARKERS);
  map[r][cols[0] ?? 0].marker = marker;
  return marker;
};

export type GeneratedMap = { map: DungeonMap; gateRows: number[] };

export const generateMap = (act: number): GeneratedMap => {
  const { rows, cols } = mapSizeForAct(act);
  const map: DungeonMap = Array.from({ length: rows }, () => Array.from({ length: cols }, emptyCell));
  const gateRow = randInt(1, rows - 3);
  const gateRows = Array.from({ length: GATE_CORRIDOR_CELLS }, (_, i) => gateRow + i);

  // 시작 열에 놓는 표식 하나는 계획에서 미리 빼 둔다. 그래야 총 수가 계획과 맞는다.
  const plan = { ...roomPlanForAct(act) };
  const startMarker = placeStartMarkers(map);
  if (plan[startMarker] > 0) plan[startMarker] -= 1;

  const total = PLACE_ORDER.reduce((sum, m) => sum + plan[m], 0);
  // 관문 바로 앞 두 칸은 통로다. 애초에 표식 자리로 고르지 않는다.
  const corridor = new Set(gateRows.map(r => `${r},${cols - 1}`));
  const free = shuffle(pickSlots(total, rows, cols, corridor));

  for (const marker of PLACE_ORDER) {
    const [minCol, maxCol] = colRange(marker, cols);
    for (let n = 0; n < plan[marker]; n++) {
      const i = free.findIndex(p => p.c >= minCol && p.c <= maxCol);
      if (i < 0) break;
      const [slot] = free.splice(i, 1);
      map[slot.r][slot.c].marker = marker;
    }
  }
  // 자리 범위 때문에 남은 칸이 있으면 일반 전투로 메운다
  free.forEach(p => { map[p.r][p.c].marker = 'MONSTER'; });

  return { map: activate(map), gateRows };
};

/** 시작 열과, 블록이 놓인 칸 주변 ACTIVATE_RADIUS 칸을 밝힌다. 나침반을 지니면 범위가 넓어진다. */
export const activate = (map: DungeonMap, extraRadius = 0): DungeonMap => {
  const radius = ACTIVATE_RADIUS + extraRadius;
  const next = map.map(row => row.map(c => ({ ...c })));
  const rows = rowsOf(next);
  const cols = colsOf(next);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < START_ACTIVE_COLS; c++) next[r][c].active = true;
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!next[r][c].tile) continue;
      for (let dr = -radius; dr <= radius; dr++) {
        for (let dc = -radius; dc <= radius; dc++) {
          if (inMap(next, r + dr, c + dc)) next[r + dr][c + dc].active = true;
        }
      }
    }
  }
  return next;
};
