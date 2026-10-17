import { describe, expect, it } from 'vitest';
import { HAND_SOFT_CAP, trinketEffects } from '../items/effects';
import { TRINKETS, TRINKET_BY_ID, TRINKET_ICON } from '../items/trinkets';

describe('장신구 목록', () => {
  it('id가 겹치지 않는다', () => {
    const ids = TRINKETS.map(t => t.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('모든 장신구에 그림이 정해져 있다', () => {
    for (const trinket of TRINKETS) expect(TRINKET_ICON[trinket.id]).toBeTruthy();
  });

  it('값과 이름이 비어 있지 않다', () => {
    for (const trinket of TRINKETS) {
      expect(trinket.cost).toBeGreaterThan(0);
      expect(trinket.name.KR.length).toBeGreaterThan(0);
      expect(trinket.name.EN.length).toBeGreaterThan(0);
    }
  });

  it('id로 바로 찾을 수 있다', () => {
    for (const trinket of TRINKETS) expect(TRINKET_BY_ID[trinket.id]).toBe(trinket);
  });
});

describe('trinketEffects', () => {
  it('아무것도 없으면 기본값이다', () => {
    const fx = trinketEffects([]);
    expect(fx.handCap).toBe(HAND_SOFT_CAP);
    expect(fx.gainBlocks).toBe(0);
    expect(fx.allDamageMult).toBe(1);
  });

  it('모르는 id는 무시한다', () => {
    expect(trinketEffects(['없는물건'])).toEqual(trinketEffects([]));
  });

  it('숫돌은 싱글 데미지를 더한다', () => {
    expect(trinketEffects(['chipped_whetstone']).flatDamage.SINGLE).toBeGreaterThan(0);
  });

  it('같은 갈래 장신구를 모으면 효과가 쌓인다', () => {
    const one = trinketEffects(['chipped_whetstone']).flatDamage.SINGLE;
    const two = trinketEffects(['chipped_whetstone', 'honed_whetstone']).flatDamage.SINGLE;
    expect(two).toBeGreaterThan(one);
  });

  it('빈 배낭은 손 상한을 늘린다', () => {
    expect(trinketEffects(['empty_pack']).handCap).toBeGreaterThan(HAND_SOFT_CAP);
  });

  it('순서가 달라도 결과는 같다', () => {
    const a = trinketEffects(['chipped_whetstone', 'empty_pack', 'compass']);
    const b = trinketEffects(['compass', 'chipped_whetstone', 'empty_pack']);
    expect(a).toEqual(b);
  });

  it('모든 장신구를 한꺼번에 걸어도 깨지지 않는다', () => {
    const fx = trinketEffects(TRINKETS.map(t => t.id));
    expect(Number.isFinite(fx.allDamageMult)).toBe(true);
    expect(fx.maxHp).toBeTypeOf('number');
  });
});
