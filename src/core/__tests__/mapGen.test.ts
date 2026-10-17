import { describe, expect, it } from 'vitest';
import { GATE_CORRIDOR_CELLS, colsOf, generateMap, mapSizeForAct, roomPlanForAct, rowsOf } from '../dungeon/mapGen';
import type { Marker } from '../../types/dungeon';

const MARKERS: Marker[] = ['MONSTER', 'ELITE', 'SHOP', 'CAMP', 'EVENT'];

/** 지도에 놓인 표식을 종류별로 센다 */
const countMarkers = (act: number) => {
  const { map } = generateMap(act);
  const counts: Record<Marker, number> = { MONSTER: 0, ELITE: 0, SHOP: 0, CAMP: 0, EVENT: 0 };
  for (const row of map) for (const cell of row) if (cell.marker) counts[cell.marker] += 1;
  return counts;
};

describe('generateMap', () => {
  it('막마다 정해진 크기로 만든다', () => {
    for (const act of [1, 2, 3, 4, 5]) {
      const { map } = generateMap(act);
      const size = mapSizeForAct(act);
      expect(rowsOf(map)).toBe(size.rows);
      expect(colsOf(map)).toBe(size.cols);
    }
  });

  it('관문은 이어진 두 행에 놓인다', () => {
    const { gateRows } = generateMap(3);
    expect(gateRows).toHaveLength(GATE_CORRIDOR_CELLS);
    expect(gateRows[1] - gateRows[0]).toBe(1);
  });

  it('관문 앞 통로에는 표식이 없다', () => {
    for (let i = 0; i < 50; i++) {
      const { map, gateRows } = generateMap(4);
      const lastCol = colsOf(map) - 1;
      for (const row of gateRows) expect(map[row][lastCol].marker).toBeNull();
    }
  });

  it('계획한 수를 넘지 않고, 크게 모자라지도 않는다', () => {
    for (const act of [1, 3, 5]) {
      const plan = roomPlanForAct(act);
      const counts = countMarkers(act);
      for (const marker of MARKERS) {
        expect(counts[marker]).toBeLessThanOrEqual(plan[marker]);
        expect(counts[marker]).toBeGreaterThanOrEqual(plan[marker] - 2);
      }
    }
  });

  it('4막부터는 엘리트가 일반 전투보다 많다', () => {
    expect(roomPlanForAct(4).ELITE).toBeGreaterThan(roomPlanForAct(4).MONSTER);
    expect(roomPlanForAct(5).ELITE).toBeGreaterThan(roomPlanForAct(5).MONSTER);
  });

  it('엘리트는 지도 오른쪽 절반에만 나온다', () => {
    for (let i = 0; i < 30; i++) {
      const { map } = generateMap(5);
      const half = Math.floor(colsOf(map) / 2);
      map.forEach(row => row.forEach((cell, c) => {
        if (cell.marker === 'ELITE') expect(c).toBeGreaterThanOrEqual(half);
      }));
    }
  });
});
