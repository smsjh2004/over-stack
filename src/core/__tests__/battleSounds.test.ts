import { describe, expect, it } from 'vitest';
import { clearSoundOf, comboPunch } from '../useTetris';

const info = (over: Partial<Parameters<typeof clearSoundOf>[0]>) => ({
  lines: 0, isTSpin: false, isTSpinMini: false, isPerfectClear: false, ...over,
});

describe('전투 줄 제거 소리', () => {
  it('줄을 못 지우면 고정 소리다', () => {
    expect(clearSoundOf(info({}))).toBe('lock');
    // 줄 없는 T-스핀도 고정 소리
    expect(clearSoundOf(info({ isTSpin: true }))).toBe('lock');
  });

  it('지운 줄 수만큼 무거워진다', () => {
    expect(clearSoundOf(info({ lines: 1 }))).toBe('clear1');
    expect(clearSoundOf(info({ lines: 2 }))).toBe('clear2');
    expect(clearSoundOf(info({ lines: 3 }))).toBe('clear3');
    expect(clearSoundOf(info({ lines: 4 }))).toBe('tetris');
  });

  it('T-스핀은 테트리스와 같은 소리, 미니는 줄 수대로', () => {
    expect(clearSoundOf(info({ lines: 2, isTSpin: true }))).toBe('tetris');
    expect(clearSoundOf(info({ lines: 1, isTSpin: true, isTSpinMini: true }))).toBe('clear1');
  });

  it('퍼펙트 클리어가 가장 앞선다', () => {
    expect(clearSoundOf(info({ lines: 4, isPerfectClear: true }))).toBe('perfect');
    expect(clearSoundOf(info({ lines: 2, isTSpin: true, isPerfectClear: true }))).toBe('perfect');
  });
});

describe('콤보 타격음', () => {
  it('3콤보 전에는 나지 않는다', () => {
    expect(comboPunch(0)).toBeNull();
    expect(comboPunch(2)).toBeNull();
  });

  it('3콤보부터 나고, 콤보가 오를수록 높고 커진다', () => {
    const a = comboPunch(3)!;
    const b = comboPunch(6)!;
    expect(a).toEqual({ pitch: 1, loud: 1.2, hits: 1 });
    expect(b.pitch).toBeGreaterThan(a.pitch);
    expect(b.loud).toBeGreaterThan(a.loud);
  });

  it('너무 높아지지 않게 12콤보쯤에서 멈춘다', () => {
    expect(comboPunch(30)).toEqual(comboPunch(12));
    expect(comboPunch(12)!.pitch).toBeLessThan(1.8);
  });
});

describe('콤보가 이어질수록 연달아 친다', () => {
  it('3~5콤보는 한 번, 6~8콤보는 두 번, 9콤보부터는 세 번', () => {
    expect(comboPunch(3)!.hits).toBe(1);
    expect(comboPunch(5)!.hits).toBe(1);
    expect(comboPunch(6)!.hits).toBe(2);
    expect(comboPunch(8)!.hits).toBe(2);
    expect(comboPunch(9)!.hits).toBe(3);
    expect(comboPunch(20)!.hits).toBe(3);
  });

  it('예전보다 가파르게 커진다 (6콤보에서 크기 1.5배 이상)', () => {
    expect(comboPunch(6)!.loud).toBeGreaterThanOrEqual(1.5);
    expect(comboPunch(12)!.loud).toBeGreaterThan(2);
  });
});
