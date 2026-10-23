import { describe, expect, it } from 'vitest';
import { TRINKET_SETS, setNote, setOfTrinket } from '../items/sets';
import { flatWithLevels, trinketEffects } from '../items/effects';
import { TRINKET_BY_ID } from '../items/trinkets';
import { emptyLevels } from '../battle/upgrades';

describe('장신구 세트', () => {
  it('세트 구성원은 모두 실제 장신구이고, 한 장신구는 한 세트에만 든다', () => {
    const seen = new Set<string>();
    for (const set of TRINKET_SETS) {
      for (const id of set.members) {
        expect(TRINKET_BY_ID[id], id).toBeTruthy();
        expect(seen.has(id), id).toBe(false);
        seen.add(id);
      }
    }
  });

  it('하나만 있으면 세트 보너스가 없고, 둘이면 작은 보너스가 붙는다', () => {
    expect(trinketEffects(['chipped_whetstone']).flatDamage.SINGLE).toBe(3);
    expect(trinketEffects(['chipped_whetstone', 'honed_whetstone']).flatDamage.SINGLE).toBe(3 + 6 + 4);
  });

  it('셋이면 그 공격을 맡은 계열 강화 레벨만큼 더한다', () => {
    const fx = trinketEffects(['triangle_rune', 'trine_rune', 'trinity_rune']);
    expect(fx.familyFlat.TRIPLE).toBe(2);
    const levels = { ...emptyLevels(), ALCHEMY: 8 };
    expect(flatWithLevels(fx, levels).TRIPLE).toBe(13 + 26 + 40 + 10 + 2 * 8);
    expect(flatWithLevels(fx, emptyLevels()).TRIPLE).toBe(13 + 26 + 40 + 10);
  });

  it('방파제 셋은 보호막과 첫 공격 무효를 더한다', () => {
    const fx = trinketEffects(['breakwater', 'double_breakwater', 'great_breakwater']);
    expect(fx.startShields).toBe(10 + 15 + 20 + 5 + 10);
    expect(fx.negateGarbageHits).toBe(1);
  });

  it('무결 세트는 낮은 판 기준을 6줄로 넓히고, 셋이면 퍼펙트 충전을 켠다', () => {
    expect(trinketEffects(['clean_hands', 'spotless_oath']).lowStackRows).toBe(6);
    expect(trinketEffects(['clean_hands', 'spotless_oath']).perfectCharge).toBe(false);
    expect(trinketEffects(['clean_hands', 'spotless_oath', 'flawless_sigil']).perfectCharge).toBe(true);
  });

  it('안내 문구는 고르기 전에도 얻었을 때의 개수로 센다', () => {
    expect(setOfTrinket('cursed_skull')).toBeUndefined();
    expect(setNote('cursed_skull', [], 'KR')).toBeNull();
    expect(setNote('honed_whetstone', ['chipped_whetstone'], 'KR')).toContain('숫돌 세트 2/3');
    expect(setNote('honed_whetstone', ['chipped_whetstone'], 'KR')).toContain('(켜짐)');
  });
});
