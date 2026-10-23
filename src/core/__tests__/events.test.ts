import { describe, expect, it } from 'vitest';
import { DUNGEON_EVENTS, eventScale, outcomesOf, scaleEffect, scaledCost } from '../dungeon/events';
import type { EventChoice, EventEffect } from '../dungeon/events';
import { actionFor } from '../dungeon/eventActions';

/** "지나간다"를 뺀 진짜 선택지들 */
const realChoices = () => DUNGEON_EVENTS.flatMap(e => e.choices.slice(0, -1).map(c => ({ id: e.id, c })));

/** 이 효과에 잃는 것이 하나라도 있는가 (적이 튀어나오는 것도 위험이다) */
const hasCost = (e: EventEffect) =>
  (e.gold ?? 0) < 0 || (e.hp ?? 0) < 0 || (e.maxHp ?? 0) < 0 || (e.blocks ?? 0) < 0
  || (e.curse ?? 0) > 0 || !!e.fight;

const choiceHasCost = (c: EventChoice) =>
  (c.cost ?? 0) > 0
  || (c.effect ? hasCost(c.effect) : false)
  || (c.gamble ? hasCost(c.gamble.lose) || hasCost(c.gamble.win) : false);

describe('이벤트 수치는 막에 맞춰 커진다', () => {
  it('1막에서는 적힌 값 그대로다', () => {
    expect(scaleEffect({ gold: 40, hp: -15, maxHp: 5 }, 1)).toMatchObject({ gold: 40, hp: -15, maxHp: 5 });
  });

  it('5막에서는 골드가 전투 골드처럼, 체력은 두 배로 커진다', () => {
    const s = eventScale(5);
    expect(s.gold).toBeCloseTo(3.2);
    expect(s.hp).toBeCloseTo(2);
    const e = scaleEffect({ gold: 40, hp: -15 }, 5);
    expect(e.gold).toBe(130);
    expect(e.hp).toBe(-30);
  });

  it('무한 막에서도 계속 커진다', () => {
    expect(eventScale(8).gold).toBeGreaterThan(eventScale(5).gold);
    expect(eventScale(8).hp).toBeGreaterThan(eventScale(5).hp);
  });

  it('비용과 실제로 빠지는 골드가 어느 막에서든 같다', () => {
    for (let act = 1; act <= 7; act++) {
      for (const { c } of realChoices()) {
        if (!c.cost) continue;
        // 도박은 진 쪽에서 건 돈을 잃는다
        const paid = c.effect?.gold ?? c.gamble?.lose.gold ?? 0;
        expect(scaledCost(c, act)).toBe(-scaleEffect({ gold: paid }, act).gold!);
      }
    }
  });

  it('바뀌지 않는 것(블록, 강화권, 장신구, 저주)은 그대로다', () => {
    expect(scaleEffect({ blocks: 2, tickets: 1, trinkets: 1, curse: 1 }, 5)).toMatchObject({ blocks: 2, tickets: 1, trinkets: 1, curse: 1 });
  });
});

describe('이벤트는 공짜가 아니다', () => {
  it('모든 선택지에 대가나 위험이 있다', () => {
    for (const { id, c } of realChoices()) {
      expect(choiceHasCost(c), `${id}: ${c.label.KR}`).toBe(true);
    }
  });

  it('도박은 이길 확률이 절반을 넘지 않는다', () => {
    for (const { id, c } of realChoices()) {
      if (c.gamble) expect(c.gamble.chance, `${id}: ${c.label.KR}`).toBeLessThanOrEqual(0.5);
    }
  });

  it('강화권은 한 번에 2장까지만 준다', () => {
    for (const { c } of realChoices()) {
      for (const e of [c.effect, c.gamble?.win, c.gamble?.lose]) expect(e?.tickets ?? 0).toBeLessThanOrEqual(2);
    }
  });
});

describe('숨긴 결과와 튀어나오는 적', () => {
  it('결과를 숨긴 선택지가 여럿 있다', () => {
    expect(realChoices().filter(({ c }) => c.veiled).length).toBeGreaterThanOrEqual(5);
  });

  it('적이 튀어나오는 선택지가 있고, 엘리트도 있다', () => {
    const fights = realChoices().flatMap(({ c }) => [c.effect?.fight, c.gamble?.lose.fight, c.gamble?.win.fight]).filter(Boolean);
    expect(fights.length).toBeGreaterThanOrEqual(5);
    expect(fights).toContain('ELITE');
  });

  it('전투가 결과 설명에 적힌다', () => {
    const chest = DUNGEON_EVENTS.find(e => e.id === 'chest')!.choices[0];
    const lose = outcomesOf(chest, 1)[1];
    expect(lose.parts.some(p => p.text.KR.includes('전투') && !p.good)).toBe(true);
  });

  it('선택지마다 몸짓 그림이 있다', () => {
    for (const e of DUNGEON_EVENTS) {
      e.choices.slice(0, -1).forEach((_, i) => {
        expect(actionFor(e.id, i), `${e.id} ${i}`).toBeTruthy();
      });
    }
  });
});
