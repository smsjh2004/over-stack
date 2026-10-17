import { describe, expect, it } from 'vitest';
import { DUNGEON_EVENTS, outcomesOf } from '../dungeon/events';
import { FIXED_BOONS, RISK_BOONS, rollBoons } from '../dungeon/boons';
import { createEncounter, endlessTier } from '../battle/encounters';
import { TIPS } from '../tips';

describe('이벤트', () => {
  it('id가 겹치지 않는다', () => {
    const ids = DUNGEON_EVENTS.map(e => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('모든 이벤트에 고를 거리가 둘 이상 있다', () => {
    for (const event of DUNGEON_EVENTS) expect(event.choices.length).toBeGreaterThanOrEqual(2);
  });

  it('한국어와 영어 글이 모두 있다', () => {
    for (const event of DUNGEON_EVENTS) {
      expect(event.title.KR && event.title.EN).toBeTruthy();
      expect(event.body.KR && event.body.EN).toBeTruthy();
      for (const choice of event.choices) expect(choice.label.KR && choice.label.EN).toBeTruthy();
    }
  });

  it('도박 선택지의 확률 합은 1이다', () => {
    for (const event of DUNGEON_EVENTS) {
      for (const choice of event.choices) {
        if (!choice.gamble) continue;
        const branches = outcomesOf(choice);
        expect(branches).toHaveLength(2);
        const sum = branches.reduce((a, b) => a + (b.chance ?? 0), 0);
        expect(sum).toBeCloseTo(1, 5);
      }
    }
  });

  it('값이 바뀌는 선택지는 무엇이 바뀌는지 적어 둔다', () => {
    for (const event of DUNGEON_EVENTS) {
      for (const choice of event.choices) {
        if (!choice.effect && !choice.gamble) continue;
        for (const branch of outcomesOf(choice)) {
          expect(branch.parts.length).toBeGreaterThan(0);
        }
      }
    }
  });
});

describe('시작 특전', () => {
  it('네 개를 고르게 주고, 그중 둘은 늘 같다', () => {
    for (let i = 0; i < 50; i++) {
      const boons = rollBoons();
      expect(boons).toHaveLength(FIXED_BOONS.length + 2);
      expect(boons.slice(0, FIXED_BOONS.length)).toEqual(FIXED_BOONS);
      expect(new Set(boons.map(b => b.name.KR)).size).toBe(boons.length);
    }
  });

  it('대가가 따르는 특전은 모두 설명이 있다', () => {
    for (const boon of RISK_BOONS) {
      expect(boon.desc.KR.length).toBeGreaterThan(0);
      expect(boon.desc.EN.length).toBeGreaterThan(0);
    }
  });
});

/** 일반 적은 유형마다 체력 배수가 달라서 여러 번 만들어 평균을 본다 */
const meanHp = (act: number, weakened = false) => {
  let sum = 0;
  for (let i = 0; i < 300; i++) sum += createEncounter('NORMAL', act, { weakened }).maxHp;
  return sum / 300;
};

describe('적 만들기', () => {
  it('막이 오를수록 체력이 는다', () => {
    const hp = [1, 2, 3, 4, 5].map(act => meanHp(act));
    for (let i = 1; i < hp.length; i++) expect(hp[i]).toBeGreaterThan(hp[i - 1]);
  });

  it('엘리트는 변형 규칙을 꼭 하나만 가진다', () => {
    for (let act = 1; act <= 5; act++) {
      for (let i = 0; i < 30; i++) {
        expect(createEncounter('ELITE', act).modifiers).toHaveLength(1);
      }
    }
  });

  it('기습당한 적은 체력이 깎인 채로 나온다', () => {
    // 일반 적은 유형마다 체력 배수가 달라서 평균으로 본다
    expect(meanHp(2, true)).toBeLessThan(meanHp(2, false));
  });

  it('무한 막은 5막을 넘어선 수만큼 단계가 오른다', () => {
    expect(endlessTier(5)).toBe(0);
    expect(endlessTier(8)).toBe(3);
  });

  it('무한 막에서는 적이 계속 세진다', () => {
    expect(meanHp(9)).toBeGreaterThan(meanHp(5));
  });

  it('무한 막 보스는 변형 규칙을 더 받는다', () => {
    const boss5 = createEncounter('BOSS', 5).modifiers.length;
    const boss8 = createEncounter('BOSS', 8).modifiers.length;
    expect(boss8).toBeGreaterThan(boss5);
  });
});

describe('팁', () => {
  it('모든 팁에 두 언어가 있다', () => {
    for (const tip of TIPS) {
      expect(tip.KR.length).toBeGreaterThan(0);
      expect(tip.EN.length).toBeGreaterThan(0);
    }
  });
});
