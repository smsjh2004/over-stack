import { describe, expect, it } from 'vitest';
import { KEEP, pickTrack } from '../musicPlan';
import { createEncounter } from '../battle/encounters';
import type { DungeonModal } from '../../types/dungeon';
import type { TileCard } from '../../types/dungeon';

const run = (over: Partial<Parameters<typeof pickTrack>[1]> = {}) => ({ act: 1, currentEncounter: null, modals: [], ...over });
const card: TileCard = { id: 'c', shape: 'T', rarity: 'COMMON' };

describe('배경음악 배치', () => {
  it('메뉴 쪽 화면은 메뉴 곡이다', () => {
    for (const s of ['MENU', 'MODE', 'BOON', 'STATS', 'CODEX'] as const) expect(pickTrack(s, run())).toBe('menu');
  });

  it('설정을 열면 듣던 곡을 그대로 둔다', () => {
    expect(pickTrack('SETTINGS', run())).toBe(KEEP);
  });

  it('던전은 1~2막과 3막 이후의 곡이 다르다', () => {
    expect(pickTrack('DUNGEON', run({ act: 1 }))).toBe('dungeonEarly');
    expect(pickTrack('DUNGEON', run({ act: 2 }))).toBe('dungeonEarly');
    expect(pickTrack('DUNGEON', run({ act: 3 }))).toBe('dungeonLate');
    expect(pickTrack('DUNGEON', run({ act: 7 }))).toBe('dungeonLate');
  });

  it('상점·캠프는 쉼터 곡, 이벤트 방은 기묘한 곡이다', () => {
    const shop: DungeonModal = { type: 'SHOP', id: 's', discount: false, bought: [], minoCard: card, card, bigCard: card, trinketIds: [], endsTurn: false };
    const camp: DungeonModal = { type: 'CAMP', id: 'c', bonus: false, endsTurn: false };
    const event: DungeonModal = { type: 'EVENT', id: 'e', eventId: 'x' };
    expect(pickTrack('DUNGEON', run({ modals: [shop] }))).toBe('haven');
    expect(pickTrack('DUNGEON', run({ modals: [camp] }))).toBe('haven');
    expect(pickTrack('DUNGEON', run({ modals: [event] }))).toBe('strange');
  });

  it('전투는 적 종류마다 곡이 다르다', () => {
    expect(pickTrack('BATTLE', run({ currentEncounter: createEncounter('NORMAL', 1) }))).toBe('battle');
    expect(pickTrack('BATTLE', run({ currentEncounter: createEncounter('ELITE', 2) }))).toBe('elite');
    expect(pickTrack('BATTLE', run({ currentEncounter: createEncounter('BOSS', 4) }))).toBe('boss');
    expect(pickTrack('BATTLE', run({ currentEncounter: createEncounter('BOSS', 5) }))).toBe('bossFinal');
    expect(pickTrack('BATTLE', run({ currentEncounter: createEncounter('BOSS', 8) }))).toBe('bossFinal');
  });

  it('시련은 기묘한 곡이다', () => {
    const enc = createEncounter('NORMAL', 2, { trial: 'SPRINT' as never, trialPenalty: null });
    expect(pickTrack('BATTLE', run({ currentEncounter: enc }))).toBe('strange');
  });

  it('승패 화면에서는 음악을 끈다', () => {
    expect(pickTrack('GAMEOVER', run())).toBeNull();
    expect(pickTrack('VICTORY', run())).toBeNull();
  });
});
