import { create } from 'zustand';
import type { RunMode } from './useRunStore';
import { clampAscension } from '../core/battle/ascension';

/** 한 판이 끝날 때 남기는 기록 */
export type RunRecord = {
  /** 끝난 시각 (밀리초) */
  at: number;
  mode: RunMode;
  /** 난이도 모드 단계 (다른 모드는 0, 예전 기록에는 없다) */
  ascension?: number;
  won: boolean;
  act: number;
  turns: number;
  battlesWon: number;
  columnsCleared: number;
  topOuts: number;
  gold: number;
  /** 블록 계열 강화 합계 */
  upgradeLevel: number;
  /** 걸린 시간 (밀리초) */
  durationMs: number;
};

export type StatsTotals = {
  runs: number;
  wins: number;
  turns: number;
  battlesWon: number;
  columnsCleared: number;
  topOuts: number;
  gold: number;
  playMs: number;
  bestAct: number;
  bestUpgradeLevel: number;
};

const EMPTY_TOTALS: StatsTotals = {
  runs: 0, wins: 0, turns: 0, battlesWon: 0, columnsCleared: 0,
  topOuts: 0, gold: 0, playMs: 0, bestAct: 0, bestUpgradeLevel: 0,
};

const STORAGE_KEY = 'overstack.stats.v1';
/** 최근 기록은 이만큼만 남긴다 */
const RECENT_LIMIT = 20;

type Saved = { totals: StatsTotals; recent: RunRecord[] };

const load = (): Saved => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { totals: { ...EMPTY_TOTALS }, recent: [] };
    const parsed = JSON.parse(raw) as Partial<Saved>;
    return {
      totals: { ...EMPTY_TOTALS, ...parsed.totals },
      recent: Array.isArray(parsed.recent) ? parsed.recent : [],
    };
  } catch {
    // 저장소를 못 읽어도 게임은 그대로 진행한다
    return { totals: { ...EMPTY_TOTALS }, recent: [] };
  }
};

const save = (data: Saved) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // 저장 실패는 무시한다
  }
};

/**
 * 난이도 모드에서 이겨 본 가장 높은 단계. 다음 단계는 이 값보다 하나 위까지 열린다.
 * 통계를 지워도 해금은 남도록 따로 적는다.
 */
const ASCENSION_KEY = 'overstack.ascension.v1';

const loadAscensionCleared = (): number => {
  try {
    const n = Number(localStorage.getItem(ASCENSION_KEY));
    return Number.isFinite(n) ? clampAscension(n) : 0;
  } catch {
    return 0;
  }
};

const saveAscensionCleared = (level: number) => {
  try {
    localStorage.setItem(ASCENSION_KEY, String(level));
  } catch {
    // 저장 실패는 무시한다
  }
};

/** 이 단계를 고를 수 있는가. 개발 중에는 전부 열어 둔다. */
export const isAscensionUnlocked = (level: number, cleared: number) =>
  import.meta.env.DEV || level <= cleared + 1;

interface StatsStore extends Saved {
  /** 난이도 모드에서 이겨 본 가장 높은 단계 (0~10) */
  ascensionCleared: number;
  recordRun: (record: RunRecord) => void;
  resetStats: () => void;
}

export const useStatsStore = create<StatsStore>((set, get) => ({
  ...load(),
  ascensionCleared: loadAscensionCleared(),

  recordRun: (record) => {
    if (record.mode === 'HARD' && record.won && (record.ascension ?? 0) > get().ascensionCleared) {
      const cleared = clampAscension(record.ascension ?? 0);
      saveAscensionCleared(cleared);
      set({ ascensionCleared: cleared });
    }
    const { totals, recent } = get();
    const next: Saved = {
      totals: {
        runs: totals.runs + 1,
        wins: totals.wins + (record.won ? 1 : 0),
        turns: totals.turns + record.turns,
        battlesWon: totals.battlesWon + record.battlesWon,
        columnsCleared: totals.columnsCleared + record.columnsCleared,
        topOuts: totals.topOuts + record.topOuts,
        gold: totals.gold + record.gold,
        playMs: totals.playMs + record.durationMs,
        bestAct: Math.max(totals.bestAct, record.act),
        bestUpgradeLevel: Math.max(totals.bestUpgradeLevel, record.upgradeLevel),
      },
      recent: [record, ...recent].slice(0, RECENT_LIMIT),
    };
    save(next);
    set(next);
  },

  resetStats: () => {
    const next: Saved = { totals: { ...EMPTY_TOTALS }, recent: [] };
    save(next);
    set(next);
  },
}));
