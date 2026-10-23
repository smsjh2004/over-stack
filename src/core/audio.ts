/**
 * 효과음.
 *
 * 음원은 `public/sfx/`에 있고 전부 `scripts/make-sfx.mjs`가 만든다.
 * - click: 버튼을 누를 때. 가리킴보다 훨씬 낮고 부드러운 "퉁".
 * - hover: 버튼에 마우스를 올릴 때. 가볍고 짧은 "틱".
 * - tick: 슬라이더를 끌 때 한 칸마다 "득". 이어지면 "드르륵". 값이 클수록 조금 높게.
 * - move: 전투에서 블록이 좌우로 한 칸 옮겨질 때마다 낮고 거친 "득". 누르고 있으면 "드르륵".
 * - place: 던전에 블록을 놓을 때. 무거운 쇠 장치가 걸려 잠기는 "철컥".
 * - lock: 전투에서 미노가 줄을 못 지우고 바닥에 고정될 때. 짧고 단단하게 박히는 "쿵".
 * - clear1·clear2·clear3·tetris: 줄을 지울 때. 돌이 부서지는 소리이고, 줄이 많을수록 낮고 무겁고 길다.
 * - T-스핀은 테트리스와 같은 소리를 낸다. perfect: 판이 비워질 때 깊은 종(단조)이 길게 울린다.
 * - topout: 천장 충돌. 천장이 무너지는 가장 무거운 소리.
 * - garbage: 방해줄이 아래에서 갈리며 올라오다가 "쿵" 멈추는 소리.
 * - combo: 3콤보부터 줄 제거 소리 위에 겹치는 주먹. 콤보가 오를수록 높고 크게, 6콤보부터 두 번, 9콤보부터 세 번 연달아 친다.
 * - curse: 저주 미노가 나올 때. 낮은 웅웅거림과 서로 부딪히는 음이 스멀스멀 차오른다.
 * - count·go: 전투 시작 카운트다운. 3·2·1은 낮은 북 "둥"(숫자가 줄수록 조금 높게), 시작은 북과 징 "쾅".
 * - shield: 보호막이 방해줄을 막을 때 두꺼운 방패에 튕기는 "깡".
 * - win: 승리. 깊은 종이 장엄하게 길게 울린다. lose: 패배. 무너져 가라앉으며 어긋난 종이 꺼져 간다.
 * - enrage: 광폭화 돌입. 짐승이 목을 긁으며 포효한다.
 * - buy: 상점에서 샀을 때 동전 두 닢이 부딪히는 "찌링".
 * 소리가 더 들어갈 자리는 `sound.md`에 있다.
 *
 * 브라우저는 사용자가 한 번 누르거나 키를 치기 전에는 소리를 내주지 않는다.
 * 그래서 첫 입력 때 오디오를 깨우고, 그전의 소리는 조용히 버린다.
 * 소리를 못 내는 환경에서도 게임은 그대로 돌아간다.
 */

import { SFX_VERSION } from './sfxVersion';

type SoundFile =
  | 'click' | 'hover' | 'tick' | 'place' | 'lock' | 'move'
  | 'clear1' | 'clear2' | 'clear3' | 'tetris' | 'perfect' | 'topout' | 'garbage' | 'combo' | 'curse'
  | 'count' | 'go' | 'shield' | 'win' | 'lose' | 'enrage' | 'buy';

export type Cue =
  | 'press' | 'hover' | 'tick' | 'place' | 'lock' | 'move'
  | 'clear1' | 'clear2' | 'clear3' | 'tetris' | 'perfect' | 'topout' | 'garbage' | 'combo' | 'curse'
  | 'count' | 'go' | 'shield' | 'win' | 'lose' | 'enrage' | 'buy';
/** 예전 이름. 버튼 소리 두 가지 */
export type TapKind = Extract<Cue, 'press' | 'hover'>;

type CueSpec = {
  file: SoundFile;
  gain: number;
  /** 재생 빠르기. 1보다 크면 높고 짧아진다. */
  rate: number;
  /** 이 간격 안에는 다시 울리지 않는다 */
  gapMs: number;
  /** 재생 빠르기를 이만큼 흔들어, 자주 나는 소리가 기계처럼 똑같이 들리지 않게 한다 */
  jitter?: number;
  /** 오디오가 아직 깨어나지 않았을 때 기다렸다가 낸다 (맨 처음 누른 버튼처럼) */
  waitOnWake?: boolean;
};

const CUES: Record<Cue, CueSpec> = {
  press: { file: 'click', gain: 0.8, rate: 1, gapMs: 40, waitOnWake: true },
  hover: { file: 'hover', gain: 0.45, rate: 1, gapMs: 60, jitter: 0.02 },
  // 슬라이더를 끌 때 한 칸마다. 간격을 짧게 두어 빠르게 끌면 "드르륵"으로 이어진다.
  tick: { file: 'tick', gain: 0.35, rate: 1, gapMs: 22, jitter: 0.03 },
  place: { file: 'place', gain: 0.85, rate: 1, gapMs: 80, jitter: 0.03, waitOnWake: true },
  lock: { file: 'lock', gain: 0.8, rate: 1, gapMs: 30, jitter: 0.04 },
  // 좌우 이동: 한 칸마다 작게. 누르고 있으면 "드르륵"으로 이어진다.
  move: { file: 'move', gain: 0.3, rate: 1, gapMs: 10, jitter: 0.05 },
  // 줄 제거: 고정 소리 대신 낸다. 큰 공격일수록 크게.
  clear1: { file: 'clear1', gain: 0.75, rate: 1, gapMs: 30, jitter: 0.04 },
  clear2: { file: 'clear2', gain: 0.8, rate: 1, gapMs: 30, jitter: 0.03 },
  clear3: { file: 'clear3', gain: 0.85, rate: 1, gapMs: 30, jitter: 0.03 },
  tetris: { file: 'tetris', gain: 0.95, rate: 1, gapMs: 30 },
  perfect: { file: 'perfect', gain: 0.95, rate: 1, gapMs: 30 },
  // 천장 충돌과 방해줄
  topout: { file: 'topout', gain: 1, rate: 1, gapMs: 200 },
  garbage: { file: 'garbage', gain: 0.7, rate: 1, gapMs: 60, jitter: 0.03 },
  // 3콤보부터 줄 제거 소리 위에 한 겹 더 친다. 높이와 크기는 부를 때 콤보에 맞춰 준다.
  combo: { file: 'combo', gain: 0.6, rate: 1, gapMs: 30 },
  // 저주 미노가 나올 때. 길게 깔리는 소리라 겹치지 않게 간격을 넉넉히 둔다.
  curse: { file: 'curse', gain: 0.75, rate: 1, gapMs: 300, jitter: 0.02 },
  // 전투 시작 카운트다운. 숫자마다 부를 때 높이를 준다.
  count: { file: 'count', gain: 0.75, rate: 1, gapMs: 200 },
  go: { file: 'go', gain: 0.85, rate: 1, gapMs: 300 },
  // 보호막이 방해줄을 막았을 때
  shield: { file: 'shield', gain: 0.7, rate: 1, gapMs: 150, jitter: 0.02 },
  // 전투 끝. 음악이 꺼진 자리에서 울린다.
  win: { file: 'win', gain: 0.9, rate: 1, gapMs: 1000 },
  lose: { file: 'lose', gain: 0.95, rate: 1, gapMs: 1000 },
  // 광폭화에 들어설 때 한 번
  enrage: { file: 'enrage', gain: 0.9, rate: 1, gapMs: 1000 },
  // 상점에서 실제로 샀을 때. 버튼 누름 소리 위에 겹친다.
  buy: { file: 'buy', gain: 0.7, rate: 1, gapMs: 80, jitter: 0.02 },
};

const FILES: SoundFile[] = [
  'click', 'hover', 'tick', 'place', 'lock', 'move',
  'clear1', 'clear2', 'clear3', 'tetris', 'perfect', 'topout', 'garbage', 'combo', 'curse',
  'count', 'go', 'shield', 'win', 'lose', 'enrage', 'buy',
];
const BASE = `${import.meta.env.BASE_URL ?? '/'}sfx/`;

let ctx: AudioContext | null = null;
const buffers = new Map<SoundFile, AudioBuffer>();
let loading: Promise<void> | null = null;
const lastAt = new Map<Cue, number>();

const ensureContext = (): AudioContext | null => {
  if (ctx) return ctx;
  try {
    ctx = new AudioContext();
    return ctx;
  } catch {
    return null;
  }
};

/** 소리 파일을 전부 받아 둔다. 작아서 한 번에 받는다. */
const load = () => {
  if (loading) return loading;
  loading = (async () => {
    const audio = ensureContext();
    if (!audio) return;
    await Promise.all(FILES.map(async file => {
      try {
        // 지문을 붙여, 소리를 새로 만들면 브라우저가 옛 파일 대신 새 파일을 받게 한다
        const res = await fetch(`${BASE}${file}.wav?v=${SFX_VERSION[file] ?? ''}`);
        if (!res.ok) return;
        buffers.set(file, await audio.decodeAudioData(await res.arrayBuffer()));
      } catch {
        // 파일이 없거나 못 읽으면 그 소리만 나지 않는다
      }
    }));
  })();
  return loading;
};

/** 첫 입력에서 부른다. 오디오를 깨우고 소리를 받아 둔다. */
export const unlockAudio = () => {
  const audio = ensureContext();
  if (!audio) return;
  if (audio.state === 'suspended') void audio.resume();
  void load();
};

/** 설정의 효과음 크기 (0~1). 0이면 아무 소리도 내지 않는다. */
let sfxLevel = 1;

export const setSfxVolume = (level: number) => {
  sfxLevel = Math.max(0, Math.min(1, level));
};

const emit = (audio: AudioContext, spec: CueSpec, pitch = 1, loud = 1) => {
  const buffer = buffers.get(spec.file);
  if (!buffer || sfxLevel <= 0) return;
  const source = audio.createBufferSource();
  source.buffer = buffer;
  const wobble = spec.jitter ? (Math.random() * 2 - 1) * spec.jitter : 0;
  source.playbackRate.value = spec.rate * pitch * (1 + wobble);
  const gain = audio.createGain();
  // 한 소리가 너무 커져 찢어지지 않게 막는다 (콤보처럼 점점 커지는 소리의 끝)
  gain.gain.value = Math.min(1.3, spec.gain * loud) * sfxLevel;
  source.connect(gain).connect(audio.destination);
  source.start();
};

/** pitch는 재생 빠르기에 곱하는 값이다(1보다 크면 높게). loud는 크기에 곱하는 값이다. */
export const playSound = (cue: Cue, pitch = 1, loud = 1) => {
  const audio = ctx;
  if (!audio) return;
  const spec = CUES[cue];
  const now = performance.now();
  if (now - (lastAt.get(cue) ?? -Infinity) < spec.gapMs) return;
  lastAt.set(cue, now);

  if (audio.state !== 'running' || !buffers.has(spec.file)) {
    if (!spec.waitOnWake) return;
    void load()
      .then(() => audio.resume())
      .then(() => { if (performance.now() - now < 300) emit(audio, spec, pitch, loud); });
    return;
  }
  emit(audio, spec, pitch, loud);
};

/** 버튼 소리 */
export const playTap = (kind: TapKind) => playSound(kind);

/** 탭이 뒤로 가면 멈추고, 돌아오면 다시 깨운다 */
export const suspendAudio = () => {
  if (ctx && ctx.state === 'running') void ctx.suspend();
};

export const resumeAudio = () => {
  if (ctx && ctx.state === 'suspended' && buffers.size > 0) void ctx.resume();
};
