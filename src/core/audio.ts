/**
 * 효과음.
 *
 * 음원 파일을 쓰지 않고 그 자리에서 소리를 만든다. 받아 둘 파일이 없으니 용량이 늘지 않고,
 * 8비트 게임기 같은 소리가 픽셀 그림과도 맞는다. 소리마다 파형, 음높이, 길이만 다르다.
 *
 * 브라우저는 사용자가 한 번 누르기 전에는 소리를 내주지 않는다. 그래서 오디오 장치는
 * 처음 소리를 낼 때 만들고, 멈춰 있으면 깨운다. 소리를 못 내는 환경에서도 게임은 그대로 돌아간다.
 */

export type SoundId =
  | 'move' | 'rotate' | 'hold' | 'drop' | 'lock'
  | 'clear' | 'clearBig' | 'tspin' | 'perfect'
  | 'hit' | 'garbage' | 'shield' | 'skill'
  | 'topOut' | 'win' | 'lose'
  | 'ui' | 'place' | 'coin' | 'reward';

type Wave = OscillatorType;

/** 소리 하나의 설계: 파형, 시작·끝 음높이(Hz), 길이(초), 크기 */
type Voice = { wave: Wave; from: number; to?: number; ms: number; gain: number; delay?: number };

/** 잡음 한 번 (타격음, 고정음처럼 음높이가 없는 소리) */
type Noise = { ms: number; gain: number; hp?: number; delay?: number };

type Spec = { voices?: Voice[]; noises?: Noise[] };

const SPECS: Record<SoundId, Spec> = {
  // 조작: 짧고 작게. 계속 들리는 소리라 거슬리면 안 된다.
  move: { voices: [{ wave: 'square', from: 220, ms: 30, gain: 0.1 }] },
  rotate: { voices: [{ wave: 'square', from: 330, to: 440, ms: 45, gain: 0.11 }] },
  hold: { voices: [{ wave: 'triangle', from: 520, to: 300, ms: 90, gain: 0.14 }] },
  drop: { voices: [{ wave: 'square', from: 300, to: 90, ms: 70, gain: 0.16 }], noises: [{ ms: 60, gain: 0.12 }] },
  lock: { noises: [{ ms: 50, gain: 0.1, hp: 900 }] },

  // 줄 제거: 많이 지울수록 높고 길게 올라간다
  clear: { voices: [{ wave: 'square', from: 520, to: 780, ms: 140, gain: 0.16 }] },
  clearBig: {
    voices: [
      { wave: 'square', from: 520, to: 880, ms: 160, gain: 0.16 },
      { wave: 'square', from: 780, to: 1170, ms: 200, gain: 0.13, delay: 90 },
    ],
  },
  tspin: {
    voices: [
      { wave: 'sawtooth', from: 660, to: 990, ms: 150, gain: 0.14 },
      { wave: 'square', from: 990, to: 1320, ms: 180, gain: 0.1, delay: 80 },
    ],
  },
  perfect: {
    voices: [
      { wave: 'square', from: 660, ms: 110, gain: 0.15 },
      { wave: 'square', from: 880, ms: 110, gain: 0.15, delay: 100 },
      { wave: 'square', from: 1320, to: 1600, ms: 260, gain: 0.15, delay: 200 },
    ],
  },

  // 전투
  hit: { voices: [{ wave: 'square', from: 180, to: 70, ms: 90, gain: 0.18 }], noises: [{ ms: 70, gain: 0.14 }] },
  garbage: { voices: [{ wave: 'sawtooth', from: 120, to: 60, ms: 180, gain: 0.16 }] },
  shield: { voices: [{ wave: 'triangle', from: 440, to: 660, ms: 130, gain: 0.14 }] },
  skill: {
    voices: [
      { wave: 'sawtooth', from: 160, to: 640, ms: 260, gain: 0.16 },
      { wave: 'square', from: 640, to: 320, ms: 220, gain: 0.12, delay: 220 },
    ],
  },
  topOut: { voices: [{ wave: 'sawtooth', from: 300, to: 60, ms: 420, gain: 0.2 }] },
  win: {
    voices: [
      { wave: 'square', from: 523, ms: 120, gain: 0.16 },
      { wave: 'square', from: 659, ms: 120, gain: 0.16, delay: 110 },
      { wave: 'square', from: 784, ms: 120, gain: 0.16, delay: 220 },
      { wave: 'square', from: 1046, ms: 300, gain: 0.16, delay: 330 },
    ],
  },
  lose: {
    voices: [
      { wave: 'triangle', from: 392, ms: 180, gain: 0.16 },
      { wave: 'triangle', from: 311, ms: 180, gain: 0.16, delay: 170 },
      { wave: 'triangle', from: 233, ms: 420, gain: 0.16, delay: 340 },
    ],
  },

  // 화면 조작과 던전
  ui: { voices: [{ wave: 'square', from: 440, ms: 28, gain: 0.08 }] },
  place: { voices: [{ wave: 'square', from: 260, to: 390, ms: 90, gain: 0.13 }], noises: [{ ms: 60, gain: 0.08 }] },
  coin: {
    voices: [
      { wave: 'square', from: 880, ms: 60, gain: 0.13 },
      { wave: 'square', from: 1320, ms: 120, gain: 0.13, delay: 55 },
    ],
  },
  reward: {
    voices: [
      { wave: 'square', from: 660, ms: 90, gain: 0.14 },
      { wave: 'square', from: 990, ms: 160, gain: 0.14, delay: 80 },
    ],
  },
};

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let volume = 0.7;
let noiseBuffer: AudioBuffer | null = null;

/** 같은 소리가 한꺼번에 겹쳐 터지지 않게, 소리마다 마지막으로 낸 시각을 기억한다 */
const lastAt = new Map<SoundId, number>();
const MIN_GAP_MS = 25;

const ensureContext = (): AudioContext | null => {
  if (ctx) {
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  }
  try {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = volume;
    master.connect(ctx.destination);
    return ctx;
  } catch {
    // 오디오를 못 쓰는 환경이면 조용히 넘어간다
    return null;
  }
};

/** 잡음용 버퍼는 한 번만 만들어 두고 다시 쓴다 */
const getNoise = (audio: AudioContext): AudioBuffer => {
  if (noiseBuffer) return noiseBuffer;
  const length = Math.floor(audio.sampleRate * 0.4);
  const buffer = audio.createBuffer(1, length, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  noiseBuffer = buffer;
  return buffer;
};

/** 0~1 사이의 소리 크기. 0이면 아무 소리도 내지 않는다. */
export const setVolume = (value: number) => {
  volume = Math.max(0, Math.min(1, value));
  if (master && ctx) master.gain.setTargetAtTime(volume, ctx.currentTime, 0.01);
};

export const playSound = (id: SoundId) => {
  if (volume <= 0) return;
  const now = performance.now();
  const last = lastAt.get(id) ?? -Infinity;
  if (now - last < MIN_GAP_MS) return;
  lastAt.set(id, now);

  const audio = ensureContext();
  if (!audio || !master) return;
  const spec = SPECS[id];

  for (const voice of spec.voices ?? []) {
    const start = audio.currentTime + (voice.delay ?? 0) / 1000;
    const end = start + voice.ms / 1000;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = voice.wave;
    osc.frequency.setValueAtTime(voice.from, start);
    if (voice.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, voice.to), end);
    // 뚝 끊기면 딱 소리가 나므로 끝을 부드럽게 줄인다
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(voice.gain, start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    osc.connect(gain).connect(master);
    osc.start(start);
    osc.stop(end + 0.02);
  }

  for (const noise of spec.noises ?? []) {
    const start = audio.currentTime + (noise.delay ?? 0) / 1000;
    const end = start + noise.ms / 1000;
    const source = audio.createBufferSource();
    source.buffer = getNoise(audio);
    const gain = audio.createGain();
    gain.gain.setValueAtTime(noise.gain, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    let node: AudioNode = source;
    if (noise.hp) {
      const filter = audio.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = noise.hp;
      source.connect(filter);
      node = filter;
    }
    node.connect(gain).connect(master);
    source.start(start);
    source.stop(end + 0.02);
  }
};
