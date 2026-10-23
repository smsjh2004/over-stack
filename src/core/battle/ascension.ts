/**
 * 난이도 모드 (2026-10-19).
 *
 * 1단계부터 10단계까지 있고, 단계가 오를수록 적이 세지고 내가 입는 피해가 커진다.
 * 앞 단계의 규칙은 뒤 단계에도 그대로 남는다. 5단계부터는 엘리트가, 6단계부터는 보스가
 * 변형 규칙(저주)을 더 받는다. 수치는 한곳에 모아 두었으니 밸런스는 여기서 고친다.
 */
export const MAX_ASCENSION = 10;

type L = { KR: string; EN: string };

export type AscensionRules = {
  level: number;
  /** 적 체력에 곱하는 값 (일반·엘리트·보스 모두) */
  hpMul: number;
  /** 적 공격 간격에 곱하는 값. 1보다 작으면 더 자주 공격한다. */
  intervalMul: number;
  /** 적이 한 번에 보내는 방해줄 */
  extraLines: number;
  /** 천장 충돌 피해에 곱하는 값 */
  topOutMul: number;
  /** 엘리트가 더 받는 변형 규칙 수 */
  eliteMods: number;
  /** 엘리트가 저주 미노(주술사)까지 쓰는가 */
  eliteHex: boolean;
  /** 보스가 더 받는 변형 규칙 수 */
  bossMods: number;
};

export const HP_STEP = 0.12;
export const INTERVAL_STEP = 0.03;
export const INTERVAL_MIN = 0.7;
/** 이 단계마다 방해줄이 한 줄 늘어난다 */
export const LINES_EVERY = 3;
export const TOP_OUT_STEP = 0.05;
/** 엘리트가 변형 규칙을 더 받기 시작하는 단계 */
export const ELITE_MODS_FROM = 5;
/** 엘리트가 규칙을 하나 더 받고 저주 미노까지 쓰는 단계 */
export const ELITE_HEX_FROM = 8;
export const BOSS_MODS_FROM = 6;
export const BOSS_MODS_DOUBLE_FROM = 10;

export const clampAscension = (level: number) =>
  Math.max(0, Math.min(MAX_ASCENSION, Math.floor(Number.isFinite(level) ? level : 0)));

/** 단계 0은 난이도 모드가 아니라는 뜻이다. 모든 값이 기본이다. */
export const ascensionRules = (rawLevel: number): AscensionRules => {
  const level = clampAscension(rawLevel);
  return {
    level,
    hpMul: 1 + HP_STEP * level,
    intervalMul: Math.max(INTERVAL_MIN, 1 - INTERVAL_STEP * level),
    extraLines: Math.floor(level / LINES_EVERY),
    topOutMul: 1 + TOP_OUT_STEP * level,
    eliteMods: level >= ELITE_HEX_FROM ? 2 : level >= ELITE_MODS_FROM ? 1 : 0,
    eliteHex: level >= ELITE_HEX_FROM,
    bossMods: level >= BOSS_MODS_DOUBLE_FROM ? 2 : level >= BOSS_MODS_FROM ? 1 : 0,
  };
};

const pct = (n: number) => Math.round(n * 100);

/** 이 단계의 규칙을 줄마다 풀어 쓴다. 앞 단계 규칙도 합쳐 보여준다. */
export const describeAscension = (level: number): { text: L; harsh: boolean }[] => {
  const r = ascensionRules(level);
  const out: { text: L; harsh: boolean }[] = [];
  out.push({
    text: { KR: `적 체력 +${pct(r.hpMul - 1)}%`, EN: `Foes +${pct(r.hpMul - 1)}% HP` },
    harsh: false,
  });
  out.push({
    text: { KR: `적 공격 간격 -${pct(1 - r.intervalMul)}%`, EN: `Foe attack interval -${pct(1 - r.intervalMul)}%` },
    harsh: false,
  });
  if (r.extraLines > 0) {
    out.push({
      text: { KR: `적 공격 방해줄 +${r.extraLines}줄`, EN: `Foe attacks +${r.extraLines} garbage line(s)` },
      harsh: false,
    });
  }
  out.push({
    text: { KR: `천장 충돌 피해 +${pct(r.topOutMul - 1)}%`, EN: `Top-out damage +${pct(r.topOutMul - 1)}%` },
    harsh: false,
  });
  if (r.eliteMods > 0) {
    out.push({
      text: { KR: `엘리트 변형 규칙(저주) +${r.eliteMods}`, EN: `Elites carry +${r.eliteMods} extra curse rule(s)` },
      harsh: true,
    });
  }
  if (r.eliteHex) {
    out.push({
      text: { KR: '엘리트가 저주 미노까지 던진다', EN: 'Elites also throw cursed pieces' },
      harsh: true,
    });
  }
  if (r.bossMods > 0) {
    out.push({
      text: { KR: `보스 변형 규칙 +${r.bossMods}`, EN: `Bosses carry +${r.bossMods} extra rule(s)` },
      harsh: true,
    });
  }
  return out;
};
