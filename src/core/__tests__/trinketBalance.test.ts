import { describe, expect, it } from 'vitest';
import { LOW_STACK_ROWS, trinketEffects } from '../items/effects';
import { TRINKETS, TRINKET_ICON } from '../items/trinkets';

describe('퍼펙트 클리어 계열은 낮은 판에서도 힘을 낸다', () => {
  it('네 장신구 모두 낮은 판 보너스를 주고, 등급이 높을수록 크다', () => {
    const mult = (id: string) => trinketEffects([id]).lowStackMult;
    for (const id of ['clean_hands', 'flawless_sigil', 'spotless_oath', 'flawless_constellation']) {
      expect(trinketEffects([id]).lowStackRows).toBe(LOW_STACK_ROWS);
      expect(mult(id)).toBeGreaterThan(1);
    }
    expect(mult('clean_hands')).toBeLessThan(mult('spotless_oath'));
    expect(mult('spotless_oath')).toBeLessThan(mult('flawless_constellation'));
  });

  it('여럿을 지니면 곱해지고, 없으면 보너스가 없다', () => {
    expect(trinketEffects([]).lowStackRows).toBe(0);
    expect(trinketEffects([]).lowStackMult).toBe(1);
    const both = trinketEffects(['clean_hands', 'spotless_oath']).lowStackMult;
    expect(both).toBeCloseTo(1.12 * 1.18, 5);
  });
});

describe('룬은 트리플 비중이 작은 만큼 수치가 크다', () => {
  it('일반 < 희귀 < 에픽 순으로 오른다', () => {
    const triple = (id: string) => trinketEffects([id]).flatDamage.TRIPLE;
    expect(triple('triangle_rune')).toBe(13);
    expect(triple('trine_rune')).toBe(26);
    expect(triple('trinity_rune')).toBe(40);
  });
});

describe('장신구 목록 점검 (2026-10-23 추가분 포함)', () => {
  it('모든 장신구가 무언가를 바꾸고, 그림이 정해져 있다', () => {
    const empty = JSON.stringify(trinketEffects([]));
    for (const t of TRINKETS) {
      expect(JSON.stringify(trinketEffects([t.id])), t.id).not.toBe(empty);
      expect(TRINKET_ICON[t.id], t.id).toBeTruthy();
    }
  });

  it('갈래가 공격에만 쏠리지 않고, 저주 장신구가 여럿 있다', () => {
    const count = (g: string) => TRINKETS.filter(t => t.group === g).length;
    expect(count('DEFENSE')).toBeGreaterThanOrEqual(12);
    expect(count('SKILL')).toBeGreaterThanOrEqual(10);
    expect(count('FORTUNE')).toBeGreaterThanOrEqual(10);
    expect(TRINKETS.filter(t => t.cursed).length).toBeGreaterThanOrEqual(6);
  });

  it('천장 충돌 피해는 겹쳐 깎아도 5% 아래로 내려가지 않고, 저주는 늘린다', () => {
    expect(trinketEffects(['ashen_charm']).topOutRatio).toBeCloseTo(0.15, 5);
    expect(trinketEffects(['ashen_charm', 'last_stand']).topOutRatio).toBeCloseTo(0.05, 5);
    expect(trinketEffects(['glass_blade']).topOutRatio).toBeCloseTo(0.4, 5);
  });

  it('흉갑 조각과 망루는 막는 횟수가 더해진다', () => {
    expect(trinketEffects(['cuirass_plate']).negateGarbageHits).toBe(1);
    expect(trinketEffects(['cuirass_plate', 'watchtower']).negateGarbageHits).toBe(3);
  });

  it('게이지가 남을 확률은 60%를 넘지 않는다', () => {
    expect(trinketEffects(['echo_bell', 'overflow_cup']).keepChargeChance).toBeCloseTo(0.35, 5);
  });

  it('전투 골드 배수는 곱해진다', () => {
    expect(trinketEffects(['lucky_coin', 'blood_pact']).goldMult).toBeCloseTo(1.15 * 1.6, 5);
  });
});
