import { TRACK_FILES } from './musicPlan';
import type { TrackId } from './musicPlan';

/**
 * 배경음악 재생.
 *
 * 곡마다 <audio> 하나를 반복 재생으로 만들어 두고, 곡이 바뀌면 1.2초에 걸쳐
 * 앞 곡을 줄이며 새 곡을 키운다(크로스페이드). 곡 파일이 없거나 못 읽으면 조용히 넘어간다.
 *
 * 브라우저는 사용자가 한 번 누르기 전에는 소리를 내주지 않는다.
 * 그래서 첫 입력 전에 고른 곡은 기억만 해 두었다가, 첫 입력 때 튼다.
 */

/** 배경음악 크기의 기준. 효과음이 묻히지 않게 낮게 둔다. 설정의 배경음악 크기가 여기에 곱해진다. */
const MUSIC_VOLUME = 0.5;
/** 설정의 배경음악 크기 (0~1) */
let level = 1;
const peak = () => MUSIC_VOLUME * level;
const FADE_MS = 1200;
const BASE = `${import.meta.env.BASE_URL ?? '/'}bgm/`;

const players = new Map<TrackId, HTMLAudioElement>();
let current: TrackId | null = null;
let wanted: TrackId | null = null;
let unlocked = false;
let paused = false;
let fadeTimer: number | null = null;

const playerFor = (id: TrackId): HTMLAudioElement | null => {
  const file = TRACK_FILES[id];
  if (!file) return null;
  let el = players.get(id);
  if (!el) {
    el = new Audio(`${BASE}${file}`);
    el.loop = true;
    el.preload = 'auto';
    el.volume = 0;
    players.set(id, el);
  }
  return el;
};

/** 모든 곡의 크기를 목표값으로 천천히 옮긴다. 다 줄어든 곡은 멈춘다. */
const fadeTo = (target: TrackId | null) => {
  if (fadeTimer !== null) clearInterval(fadeTimer);
  const step = Math.max(0.01, MUSIC_VOLUME / (FADE_MS / 50));
  fadeTimer = window.setInterval(() => {
    let moving = false;
    players.forEach((el, id) => {
      const goal = id === target ? peak() : 0;
      const next = goal > el.volume ? Math.min(goal, el.volume + step) : Math.max(goal, el.volume - step);
      el.volume = next;
      if (next !== goal) moving = true;
      // 다 줄어든 앞 곡은 멈춘다. 지금 곡은 크기가 0이어도(소리를 껐을 때) 멈추지 않아야 다시 켤 때 이어진다.
      if (id !== target && next === 0 && !el.paused) el.pause();
    });
    if (!moving && fadeTimer !== null) {
      clearInterval(fadeTimer);
      fadeTimer = null;
    }
  }, 50);
};

const start = (id: TrackId | null) => {
  current = id;
  if (id) {
    const el = playerFor(id);
    if (el) {
      // 다시 돌아온 곡은 멈췄던 자리에서 잇지 않고 처음부터 튼다
      if (el.paused) el.currentTime = 0;
      el.play().catch(() => { /* 막혀 있으면 다음 입력 때 다시 시도한다 */ });
    }
  }
  fadeTo(id);
};

/** 이 곡을 튼다. 같은 곡이면 아무것도 하지 않는다. null이면 음악을 끈다. */
export const setMusic = (id: TrackId | null) => {
  wanted = id;
  if (!unlocked || paused || id === current) return;
  start(id);
};

/** 설정의 배경음악 크기를 바꾼다 (0~1). 0이면 들리지 않는다. 듣던 곡에는 바로 반영한다. */
export const setMusicVolume = (value: number) => {
  level = Math.max(0, Math.min(1, value));
  const el = current ? players.get(current) : null;
  if (fadeTimer !== null) fadeTo(current);
  else if (el) el.volume = peak();
  // 어떤 이유로 멈춰 있던 지금 곡은 소리를 다시 키울 때 이어서 튼다
  if (el && el.paused && level > 0 && unlocked && !paused) el.play().catch(() => {});
};

/** 첫 입력에서 부른다 */
export const unlockMusic = () => {
  if (unlocked) return;
  unlocked = true;
  if (!paused) start(wanted);
};

/** 탭이 뒤로 가면 멈추고, 돌아오면 듣던 곡을 다시 튼다 */
export const pauseMusic = () => {
  paused = true;
  players.forEach(el => el.pause());
};

export const resumeMusic = () => {
  paused = false;
  if (!unlocked) return;
  const el = current ? playerFor(current) : null;
  if (el && current === wanted) {
    el.play().catch(() => {});
  } else {
    start(wanted);
  }
};
