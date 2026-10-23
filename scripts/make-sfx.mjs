/**
 * 효과음 만들기.
 *
 * 남의 음원을 쓰지 않고 여기서 직접 합성한다. 그래서 출처 표기가 필요 없다.
 * 소리마다 아래 SOUNDS에 수치를 적어 두었다. 바꾸고 싶으면 수치만 고치고 다시 실행한다.
 *
 * 실행: node scripts/make-sfx.mjs  →  public/sfx/<이름>.wav
 *
 * 모든 소리는 같은 재료로 만든다.
 * - 몸통: 높은 데서 낮게 떨어지는 사인파. 무게감을 맡는다.
 * - 바닥 울림(sub): 더 낮고 길게 남는 사인파. 묵직한 여운을 맡는다. 없어도 된다.
 * - 표면: 높은 소리를 깎은 아주 짧은 잡음. 물건이 닿는 질감을 맡는다.
 * - 딸깍(clicks): 정해진 순간에 터지는 아주 짧은 잡음과 짧은 쿵. 타격감과 "철컥"의 마디를 맡는다. 없어도 된다.
 * - 쇳소리(metal): 서로 어울리지 않는 높이의 사인파 몇 개가 짧게 울린다. 쇠가 맞물리는 느낌을 맡는다. 없어도 된다.
 * - 떨림(tremolo): 몸통·바닥 울림·표면의 크기를 주기적으로 흔든다. 빠르면 으르렁거림, 느리면 경보처럼 맥박친다. 없어도 된다.
 * - 조임(drive): 소리를 살짝 눌러 찌그러뜨려 단단하게 만든다. 1이면 그대로다.
 * 마지막에 전체를 한 번 더 깎아 먹먹하게 하고, 끝을 부드럽게 줄인다.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RATE = 44100;

const SOUNDS = {
  /**
   * 버튼 누름 "퉁": 게임 메뉴에서 고르는 짧은 소리.
   * 가리킴 "틱"보다 훨씬 낮고 부드럽게 만든다. 190Hz 근처 몸통에 600Hz 울림을 살짝만 얹고,
   * 앞머리 딸깍은 작고 낮게, 전체를 2500Hz 위에서 깎아 귀에 걸리는 데가 없게 한다.
   */
  click: {
    lengthMs: 110,
    body: { from: 250, to: 185, dropMs: 14, decayMs: 17 },
    surface: { level: 0.2, decayMs: 4, cutoff: 1200 },
    clicks: [{ atMs: 0, level: 0.45, decayMs: 2, low: 800, high: 2200, thump: { freq: 120, level: 0.6, decayMs: 12 } }],
    metal: { atMs: 0, freqs: [600], level: 0.15, decayMs: 10 },
    masterCutoff: 2500,
    peak: 0.8,
  },
  /**
   * 버튼 가리킴 "틱": 메뉴 사이를 옮겨 다닐 때의 가볍고 짧은 소리.
   * 700Hz 근처의 작은 음 하나가 아주 짧게 울린다. 누름보다 작고 높다.
   */
  hover: {
    lengthMs: 60,
    body: { from: 760, to: 620, dropMs: 8, decayMs: 9 },
    surface: { level: 0.1, decayMs: 2, cutoff: 2000 },
    clicks: [{ atMs: 0, level: 0.4, decayMs: 1, low: 1500, high: 5000 }],
    masterCutoff: 8000,
    peak: 0.7,
  },
  /**
   * 슬라이더 톱니 "득": 바를 끌 때 한 칸마다 하나씩 나서, 이어지면 "드르륵"으로 들린다.
   * 아주 짧은 딸깍에 작은 음 하나만 붙인다. 연달아 수십 번 나므로 짧고 가볍게.
   */
  tick: {
    lengthMs: 35,
    body: { from: 950, to: 800, dropMs: 4, decayMs: 3.5 },
    surface: { level: 0.15, decayMs: 1.5, cutoff: 2500 },
    clicks: [{ atMs: 0, level: 0.9, decayMs: 0.8, low: 1500, high: 5000 }],
    masterCutoff: 6000,
    peak: 0.6,
  },
  /**
   * 전투 좌우 이동 "득" (2026-10-23): 블록이 한 칸 옮겨질 때마다 하나씩.
   * 누르고 있으면 "드르륵"으로 이어진다. 슬라이더 소리보다 낮고 거칠게, 돌 알갱이가 긁히는 느낌으로.
   */
  move: {
    lengthMs: 35,
    body: { from: 520, to: 380, dropMs: 5, decayMs: 3 },
    surface: { level: 0.25, decayMs: 2, cutoff: 1800 },
    clicks: [{ atMs: 0, level: 0.85, decayMs: 0.8, low: 900, high: 3500 }],
    masterCutoff: 4000,
    peak: 0.55,
  },
  /**
   * 던전 블록 놓기 "철컥": 무거운 쇠 장치가 걸려 잠기는 소리.
   * "철"은 짧고 높은 딸깍, 55ms 뒤 "컥"은 더 낮고 무거운 딸깍에 쇳소리가 짧게 울린다.
   * 아래에는 묵직한 몸통과 울림을 깔아 가볍게 들리지 않게 한다.
   */
  place: {
    lengthMs: 380,
    body: { from: 120, to: 52, dropMs: 40, decayMs: 55 },
    sub: { freq: 44, level: 0.45, attackMs: 6, decayMs: 110 },
    surface: { level: 0.2, decayMs: 9, cutoff: 900 },
    clicks: [
      { atMs: 0, level: 0.75, decayMs: 2.5, low: 1800, high: 5200 },
      { atMs: 55, level: 1.0, decayMs: 4, low: 800, high: 3600, thump: { freq: 95, level: 0.8, decayMs: 40 } },
    ],
    metal: { atMs: 55, freqs: [870, 1430, 2210], level: 0.22, decayMs: 45 },
    drive: 1.6,
    masterCutoff: 4200,
    peak: 0.85,
  },
  /**
   * 전투 미노 고정: 무거운 돌블록이 판 바닥에 "턱!" 하고 박히는 소리.
   * 앞머리를 단단한 타격(띠 잡음 + 짧은 쿵)으로 세게 치고, 몸통을 아주 빠르게 떨어뜨려 펀치를 만든다.
   * 크게 조여서 소리가 앞으로 튀어나오게 하되, 높은 쪽은 깎아 어두운 결은 지킨다.
   * 한 판에 수백 번 나므로 꼬리는 짧게 끊는다.
   */
  lock: {
    lengthMs: 200,
    body: { from: 240, to: 55, dropMs: 18, decayMs: 45 },
    sub: { freq: 48, level: 0.5, attackMs: 2, decayMs: 55 },
    surface: { level: 0.5, decayMs: 8, cutoff: 2000 },
    clicks: [{ atMs: 0, level: 1.2, decayMs: 3, low: 1200, high: 5000, thump: { freq: 110, level: 0.9, decayMs: 25 } }],
    drive: 2.6,
    masterCutoff: 4000,
    peak: 0.9,
  },

  // ── 전투 줄 제거 (2026-10-22) ──
  // 돌 블록이 부서지는 소리로 통일한다. 줄이 많을수록 더 낮고 무겁고 길게 무너진다.
  // 밝은 효과음 대신 돌 깨지는 딸깍과 둔한 울림만 쓰고, 큰 공격에만 어두운 종소리를 얹는다.

  /** 싱글: 돌 하나에 금이 가는 소리 */
  clear1: {
    lengthMs: 220,
    body: { from: 150, to: 70, dropMs: 25, decayMs: 35 },
    sub: { freq: 55, level: 0.3, attackMs: 3, decayMs: 60 },
    surface: { level: 0.35, decayMs: 12, cutoff: 1500 },
    clicks: [
      { atMs: 0, level: 0.9, decayMs: 1.5, low: 1500, high: 4500 },
      { atMs: 18, level: 0.5, decayMs: 2, low: 1000, high: 3000, thump: { freq: 120, level: 0.4, decayMs: 15 } },
    ],
    drive: 1.6,
    masterCutoff: 3500,
    peak: 0.8,
  },
  /** 더블: 돌 두어 개가 갈라져 떨어지는 소리 */
  clear2: {
    lengthMs: 300,
    body: { from: 140, to: 62, dropMs: 30, decayMs: 45 },
    sub: { freq: 50, level: 0.4, attackMs: 4, decayMs: 80 },
    surface: { level: 0.4, decayMs: 18, cutoff: 1400 },
    clicks: [
      { atMs: 0, level: 1.0, decayMs: 2, low: 1400, high: 4200 },
      { atMs: 22, level: 0.7, decayMs: 2.5, low: 900, high: 3000, thump: { freq: 110, level: 0.5, decayMs: 20 } },
      { atMs: 48, level: 0.5, decayMs: 3, low: 700, high: 2500, thump: { freq: 95, level: 0.4, decayMs: 25 } },
    ],
    drive: 1.8,
    masterCutoff: 3200,
    peak: 0.82,
  },
  /** 트리플: 돌벽 한 켜가 무너지고 낮게 울리는 소리 */
  clear3: {
    lengthMs: 380,
    body: { from: 130, to: 55, dropMs: 35, decayMs: 55 },
    sub: { freq: 46, level: 0.5, attackMs: 5, decayMs: 110 },
    surface: { level: 0.45, decayMs: 25, cutoff: 1300 },
    clicks: [
      { atMs: 0, level: 1.1, decayMs: 2, low: 1300, high: 4000 },
      { atMs: 20, level: 0.8, decayMs: 2.5, low: 900, high: 3000, thump: { freq: 105, level: 0.6, decayMs: 22 } },
      { atMs: 45, level: 0.6, decayMs: 3, low: 700, high: 2500, thump: { freq: 90, level: 0.5, decayMs: 28 } },
      { atMs: 80, level: 0.45, decayMs: 4, low: 600, high: 2000, thump: { freq: 80, level: 0.4, decayMs: 35 } },
    ],
    metal: { atMs: 0, freqs: [310, 470, 690], level: 0.12, decayMs: 120, fade: 0.01 },
    drive: 2,
    masterCutoff: 3200,
    peak: 0.85,
  },
  /** 테트리스: 돌기둥이 통째로 무너지고, 깊은 곳에서 어두운 종이 한 번 울린다 */
  tetris: {
    lengthMs: 900,
    body: { from: 120, to: 45, dropMs: 60, decayMs: 90 },
    sub: { freq: 40, level: 0.7, attackMs: 6, decayMs: 280 },
    surface: { level: 0.5, decayMs: 60, cutoff: 1100 },
    clicks: [
      { atMs: 0, level: 1.2, decayMs: 2.5, low: 1200, high: 4000, thump: { freq: 100, level: 0.8, decayMs: 30 } },
      { atMs: 25, level: 0.9, decayMs: 3, low: 900, high: 3000, thump: { freq: 85, level: 0.6, decayMs: 35 } },
      { atMs: 55, level: 0.7, decayMs: 3.5, low: 700, high: 2500, thump: { freq: 75, level: 0.5, decayMs: 40 } },
      { atMs: 90, level: 0.55, decayMs: 4, low: 600, high: 2000, thump: { freq: 70, level: 0.45, decayMs: 45 } },
      { atMs: 140, level: 0.4, decayMs: 5, low: 500, high: 1800, thump: { freq: 60, level: 0.4, decayMs: 55 } },
    ],
    metal: { atMs: 0, freqs: [98, 147, 211, 283], level: 0.35, decayMs: 450, fade: 0.002 },
    drive: 2.2,
    masterCutoff: 2800,
    peak: 0.9,
  },
  /**
   * 콤보 타격 (2026-10-22): 3콤보부터 줄 제거 소리 위에 한 겹 더 친다.
   * 짧고 단단한 주먹 한 방. 콤보가 오를수록 재생할 때 조금씩 높고 크게 낸다 (core/useTetris.ts의 comboPunch).
   */
  combo: {
    lengthMs: 180,
    body: { from: 260, to: 80, dropMs: 15, decayMs: 30 },
    sub: { freq: 60, level: 0.4, attackMs: 2, decayMs: 50 },
    surface: { level: 0.4, decayMs: 6, cutoff: 2500 },
    clicks: [{ atMs: 0, level: 1.3, decayMs: 2.5, low: 1500, high: 6000, thump: { freq: 150, level: 0.9, decayMs: 22 } }],
    drive: 2.8,
    masterCutoff: 5000,
    peak: 0.9,
  },
  /** 퍼펙트 클리어: 판이 비워지는 순간 깊은 종이 길게 울린다. 가장 기분 좋되 어둡게(단조). */
  perfect: {
    lengthMs: 1600,
    body: { from: 180, to: 90, dropMs: 40, decayMs: 120 },
    sub: { freq: 45, level: 0.5, attackMs: 10, decayMs: 500 },
    surface: { level: 0.2, decayMs: 8, cutoff: 2500 },
    clicks: [{ atMs: 0, level: 0.6, decayMs: 2, low: 1500, high: 5000 }],
    metal: { atMs: 0, freqs: [196, 233, 294, 392], level: 0.45, decayMs: 900, fade: 0.0008 },
    drive: 1.2,
    masterCutoff: 5000,
    peak: 0.85,
  },
  /** 천장 충돌: 천장이 무너져 내리는 소리. 가장 무겁고 길다. */
  topout: {
    lengthMs: 1100,
    body: { from: 90, to: 35, dropMs: 80, decayMs: 150 },
    sub: { freq: 38, level: 0.8, attackMs: 10, decayMs: 400 },
    surface: { level: 0.7, decayMs: 120, cutoff: 900 },
    clicks: [
      { atMs: 0, level: 1.3, decayMs: 3, low: 900, high: 3500, thump: { freq: 80, level: 0.9, decayMs: 50 } },
      { atMs: 30, level: 1.0, decayMs: 4, low: 700, high: 2800, thump: { freq: 70, level: 0.7, decayMs: 60 } },
      { atMs: 70, level: 0.8, decayMs: 5, low: 600, high: 2400, thump: { freq: 62, level: 0.6, decayMs: 70 } },
      { atMs: 120, level: 0.6, decayMs: 6, low: 500, high: 2000, thump: { freq: 55, level: 0.5, decayMs: 80 } },
      { atMs: 200, level: 0.45, decayMs: 8, low: 400, high: 1600, thump: { freq: 50, level: 0.4, decayMs: 90 } },
      { atMs: 300, level: 0.3, decayMs: 10, low: 350, high: 1400 },
    ],
    drive: 2.5,
    masterCutoff: 2000,
    peak: 0.95,
  },
  /** 방해줄: 바닥 아래에서 돌이 갈리며 밀려 올라오다가 "쿵" 하고 멈춘다 */
  garbage: {
    lengthMs: 420,
    body: { from: 55, to: 75, dropMs: 300, decayMs: 200, attackMs: 180 },
    sub: { freq: 45, level: 0.5, attackMs: 60, decayMs: 200 },
    surface: { level: 0.6, attackMs: 120, decayMs: 150, cutoff: 700 },
    clicks: [{ atMs: 260, level: 0.6, decayMs: 3, low: 600, high: 2000, thump: { freq: 80, level: 0.5, decayMs: 30 } }],
    drive: 1.8,
    masterCutoff: 1500,
    peak: 0.75,
  },
  /**
   * 저주 미노 등장: 낮은 웅웅거림이 스멀스멀 차오르고, 서로 부딪히는 음(셋온음과 반음)이 불길하게 맴돈다.
   * 맞는 소리가 아니라 다가오는 소리라서 앞머리 타격 없이 천천히 커진다.
   */
  curse: {
    lengthMs: 900,
    body: { from: 62, to: 52, dropMs: 600, decayMs: 320, attackMs: 220 },
    sub: { freq: 41, level: 0.5, attackMs: 180, decayMs: 380 },
    surface: { level: 0.35, attackMs: 260, decayMs: 260, cutoff: 1100 },
    metal: { atMs: 0, attackMs: 200, freqs: [117, 165, 175, 233], level: 0.5, decayMs: 420, fade: 0.0015 },
    drive: 1.6,
    masterCutoff: 1800,
    peak: 0.8,
  },
  /** 카운트다운 3·2·1: 낮은 북 한 번 "둥". 숫자마다 부를 때 조금씩 높인다. */
  count: {
    lengthMs: 320,
    body: { from: 140, to: 95, dropMs: 30, decayMs: 70 },
    sub: { freq: 52, level: 0.6, attackMs: 4, decayMs: 120 },
    surface: { level: 0.3, decayMs: 5, cutoff: 1800 },
    clicks: [{ atMs: 0, level: 0.7, decayMs: 2, low: 700, high: 2800, thump: { freq: 110, level: 0.6, decayMs: 35 } }],
    drive: 1.8,
    masterCutoff: 2500,
    peak: 0.8,
  },
  /** 시작: 북을 세게 치고 무거운 징이 짧게 울린다 "쾅—" */
  go: {
    lengthMs: 900,
    body: { from: 120, to: 60, dropMs: 50, decayMs: 140 },
    sub: { freq: 44, level: 0.7, attackMs: 6, decayMs: 260 },
    surface: { level: 0.55, decayMs: 25, cutoff: 1600 },
    clicks: [{ atMs: 0, level: 1.2, decayMs: 3, low: 800, high: 3200, thump: { freq: 90, level: 0.9, decayMs: 50 } }],
    metal: { atMs: 0, freqs: [98, 147, 196, 277], level: 0.35, decayMs: 450, fade: 0.002 },
    drive: 2.2,
    masterCutoff: 3000,
    peak: 0.9,
  },
  /** 보호막이 방해줄을 막음: 두꺼운 방패에 부딪혀 튕기는 둔한 "깡". */
  shield: {
    lengthMs: 520,
    body: { from: 180, to: 130, dropMs: 30, decayMs: 50 },
    sub: { freq: 65, level: 0.3, attackMs: 3, decayMs: 80 },
    surface: { level: 0.4, decayMs: 8, cutoff: 3000 },
    clicks: [{ atMs: 0, level: 1.0, decayMs: 2, low: 1500, high: 5500, thump: { freq: 140, level: 0.5, decayMs: 25 } }],
    metal: { atMs: 0, freqs: [330, 497, 741, 1012], level: 0.5, decayMs: 260, fade: 0.004 },
    drive: 1.5,
    masterCutoff: 4500,
    peak: 0.8,
  },
  /** 승리: 깊은 종이 크게 한 번 울리고 길게 남는다. 밝지 않고 장엄하게(빈 5도). */
  win: {
    lengthMs: 2400,
    body: { from: 110, to: 65, dropMs: 60, decayMs: 200 },
    sub: { freq: 41, level: 0.6, attackMs: 10, decayMs: 700 },
    surface: { level: 0.3, decayMs: 15, cutoff: 2000 },
    clicks: [{ atMs: 0, level: 0.9, decayMs: 3, low: 900, high: 3500, thump: { freq: 85, level: 0.8, decayMs: 60 } }],
    metal: { atMs: 0, freqs: [131, 196, 262, 392, 523], level: 0.55, decayMs: 1300, fade: 0.0006 },
    drive: 1.3,
    masterCutoff: 4000,
    peak: 0.9,
  },
  /** 패배: 무거운 것이 무너져 가라앉고, 어긋난 낮은 종이 꺼져 가듯 울린다. */
  lose: {
    lengthMs: 2600,
    body: { from: 75, to: 34, dropMs: 1600, decayMs: 750 },
    sub: { freq: 32, level: 0.7, attackMs: 40, decayMs: 900 },
    surface: { level: 0.5, attackMs: 150, decayMs: 700, cutoff: 500 },
    clicks: [{ atMs: 0, level: 0.8, decayMs: 4, low: 500, high: 2000, thump: { freq: 60, level: 0.8, decayMs: 90 } }],
    metal: { atMs: 0, attackMs: 40, freqs: [92, 98, 139, 185], level: 0.45, decayMs: 1400, fade: 0.0012 },
    drive: 1.6,
    masterCutoff: 1400,
    peak: 0.9,
  },
  /** 광폭화 돌입: 짐승이 목을 긁으며 포효한다. 빠른 떨림이 으르렁거림을, 강한 조임이 거친 목소리를 맡는다. */
  enrage: {
    lengthMs: 1300,
    body: { from: 150, to: 68, dropMs: 1100, decayMs: 500, attackMs: 220 },
    sub: { freq: 46, level: 0.6, attackMs: 200, decayMs: 600 },
    surface: { level: 0.9, attackMs: 180, decayMs: 550, cutoff: 1300 },
    tremolo: { rate: 32, depth: 0.55 },
    drive: 3.6,
    masterCutoff: 2400,
    peak: 0.92,
  },
  /** 상점 구매: 동전 두 닢이 부딪히는 "찌링". 두 번째가 더 높고 길게 남는다. */
  buy: {
    lengthMs: 520,
    body: { from: 900, to: 700, dropMs: 10, decayMs: 6 },
    surface: { level: 0.15, decayMs: 4, cutoff: 8000 },
    clicks: [
      { atMs: 0, level: 0.8, decayMs: 1, low: 4000, high: 12000 },
      { atMs: 75, level: 0.9, decayMs: 1, low: 4500, high: 12000 },
    ],
    metal: [
      { atMs: 0, freqs: [2350, 3140, 3950], level: 0.45, decayMs: 110, fade: 0.006 },
      { atMs: 75, freqs: [2790, 3730, 4700, 5590], level: 0.6, decayMs: 330, fade: 0.003 },
    ],
    drive: 1.1,
    masterCutoff: 11000,
    peak: 0.7,
  },
};

/** 한 극 저역 통과 필터 계수 */
const lowpassCoef = (cutoff) => 1 - Math.exp((-2 * Math.PI * cutoff) / RATE);

const synth = (spec) => {
  // 같은 소리가 나오도록 잡음은 소리마다 같은 씨앗에서 시작한다
  let seed = 1234567;
  const noise = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x80000000 - 1;
  };

  const n = Math.round((RATE * spec.lengthMs) / 1000);
  const out = new Float32Array(n);
  const { body, sub, surface } = spec;

  let phase = 0;
  let subPhase = 0;
  let surfaceLp = 0;
  const surfaceK = lowpassCoef(surface.cutoff);
  for (let i = 0; i < n; i++) {
    const ms = (i / RATE) * 1000;
    // 몸통: 음이 지수적으로 떨어지는 사인파
    const drop = Math.min(1, ms / body.dropMs);
    const freq = body.from * Math.pow(body.to / body.from, drop);
    phase += (2 * Math.PI * freq) / RATE;
    // 몸통은 보통 1.5ms 만에 차오른다. attackMs를 주면 천천히 커진다 (밀려 올라오는 소리)
    const attack = Math.min(1, ms / (body.attackMs ?? 1.5));
    let v = Math.sin(phase) * attack * Math.exp(-ms / body.decayMs);

    // 바닥 울림: 조금 늦게 차오르고 오래 남는다
    if (sub) {
      subPhase += (2 * Math.PI * sub.freq) / RATE;
      v += Math.sin(subPhase) * sub.level * Math.min(1, ms / sub.attackMs) * Math.exp(-ms / sub.decayMs);
    }

    // 표면: 깎은 잡음이 아주 짧게
    surfaceLp += surfaceK * (noise() - surfaceLp);
    // attackMs가 있으면 잡음이 서서히 차오른다 (아래에서 밀려 올라오는 소리)
    const swell = surface.attackMs ? Math.min(1, ms / surface.attackMs) : 1;
    v += surfaceLp * surface.level * swell * Math.exp(-ms / surface.decayMs) * 4;

    // 떨림: 크기를 주기적으로 흔든다 (빠르면 으르렁, 느리면 맥박)
    if (spec.tremolo) v *= 1 - spec.tremolo.depth * (0.5 + 0.5 * Math.sin(2 * Math.PI * spec.tremolo.rate * ms / 1000));
    out[i] = v;
  }

  // 딸깍: 정해진 순간에 터지는 띠 잡음(낮은 쪽과 높은 쪽을 깎은 잡음)과, 함께 울리는 짧은 쿵
  for (const click of spec.clicks ?? []) {
    let clickSeed = 7654321 + Math.round(click.atMs * 1000);
    const clickNoise = () => {
      clickSeed = (clickSeed * 1664525 + 1013904223) >>> 0;
      return clickSeed / 0x80000000 - 1;
    };
    const hiK = lowpassCoef(click.high);
    const loK = lowpassCoef(click.low);
    let hiLp = 0;
    let loLp = 0;
    let thumpPhase = 0;
    const start = Math.round((RATE * click.atMs) / 1000);
    for (let i = start; i < n; i++) {
      const ms = ((i - start) / RATE) * 1000;
      hiLp += hiK * (clickNoise() - hiLp);
      loLp += loK * (hiLp - loLp);
      const band = hiLp - loLp;
      out[i] += band * click.level * 3 * Math.exp(-ms / click.decayMs);
      if (click.thump) {
        thumpPhase += (2 * Math.PI * click.thump.freq) / RATE;
        out[i] += Math.sin(thumpPhase) * click.thump.level * Math.min(1, ms / 1) * Math.exp(-ms / click.thump.decayMs);
      }
    }
  }

  // 쇳소리: 어울리지 않는 높이의 사인파 몇 개가 짧게 울린다
  // 여러 번 울릴 때는 배열로 준다 (동전이 두 번 부딪히는 소리처럼)
  for (const metal of [spec.metal ?? []].flat()) {
    // fade: 높은 음이 먼저 사라지는 빠르기. 작을수록 종처럼 길게 함께 울린다.
    // attackMs를 주면 맞는 소리 대신 서서히 스며드는 울림이 된다
    const { atMs, freqs, level, decayMs, fade = 0.03, attackMs = 0.5 } = metal;
    const start = Math.round((RATE * atMs) / 1000);
    for (let i = start; i < n; i++) {
      const t = (i - start) / RATE;
      const env = Math.min(1, t * 1000 / attackMs) * Math.exp(-(t * 1000) / decayMs);
      let ring = 0;
      // 높은 음일수록 빨리 사라지게 해서 날카롭지 않게 한다
      freqs.forEach((f, k) => { ring += Math.sin(2 * Math.PI * f * t) * Math.exp(-(t * 1000) * k * fade); });
      out[i] += (ring / freqs.length) * level * env;
    }
  }

  // 조임: 크기를 1로 맞춘 뒤 살짝 눌러 단단하게 만든다
  if (spec.drive && spec.drive !== 1) {
    const peak = out.reduce((m, v) => Math.max(m, Math.abs(v)), 0) || 1;
    const norm = Math.tanh(spec.drive);
    for (let i = 0; i < n; i++) out[i] = Math.tanh((out[i] / peak) * spec.drive) / norm;
  }

  // 전체를 한 번 더 깎아 먹먹하게 한다
  const masterK = lowpassCoef(spec.masterCutoff);
  let lp = 0;
  for (let i = 0; i < n; i++) {
    lp += masterK * (out[i] - lp);
    out[i] = lp;
  }

  // 끝이 뚝 끊기지 않게 마지막 10ms를 줄인다
  const fade = Math.round(RATE * 0.01);
  for (let i = 0; i < fade; i++) out[n - 1 - i] *= i / fade;

  // 크기를 맞춘다
  const max = out.reduce((m, v) => Math.max(m, Math.abs(v)), 0) || 1;
  for (let i = 0; i < n; i++) out[i] = (out[i] / max) * spec.peak;
  return out;
};

/** 16비트 모노 WAV */
const toWav = (samples) => {
  const data = Buffer.alloc(samples.length * 2);
  for (let i = 0; i < samples.length; i++) {
    data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767), i * 2);
  }
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(RATE, 24);
  header.writeUInt32LE(RATE * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
};

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'sfx');
mkdirSync(dir, { recursive: true });
// 이름을 주면 그 소리만 다시 만든다: node scripts/make-sfx.mjs place
const only = process.argv.slice(2);
for (const [name, spec] of Object.entries(SOUNDS)) {
  if (only.length && !only.includes(name)) continue;
  const wav = toWav(synth(spec));
  writeFileSync(join(dir, `${name}.wav`), wav);
  console.log(`${name}.wav ${(wav.length / 1024).toFixed(1)}KB, ${spec.lengthMs}ms`);
}

/**
 * 소리마다 내용의 지문을 적어 둔다. 재생할 때 주소 뒤에 붙여서,
 * 같은 이름의 파일을 새로 만들었는데 브라우저가 옛 파일을 그대로 쓰는 일을 막는다.
 */
const versions = Object.fromEntries(Object.keys(SOUNDS).flatMap(name => {
  const file = join(dir, `${name}.wav`);
  if (!existsSync(file)) return [];
  return [[name, createHash('sha1').update(readFileSync(file)).digest('hex').slice(0, 8)]];
}));
const versionFile = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'core', 'sfxVersion.ts');
writeFileSync(versionFile, [
  '// scripts/make-sfx.mjs가 소리를 만들 때 함께 적는다. 직접 고치지 않는다.',
  '// 소리 파일 내용이 바뀌면 값도 바뀌어서, 브라우저가 옛 소리를 쓰지 않게 된다.',
  `export const SFX_VERSION: Record<string, string> = ${JSON.stringify(versions, null, 2).replace(/"(\w+)":/g, '$1:').replace(/"/g, "'")};`,
  '',
].join('\n'));
