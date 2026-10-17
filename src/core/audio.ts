/**
 * 소리.
 *
 * 음원은 `public/sfx/*.wav`에 있고, 전부 `scripts/make-sfx.mjs`가 만든 것이다.
 * 남의 음원을 쓰지 않으므로 저작권 표기가 필요 없다. 더 좋은 소리를 구하면 같은 이름의
 * 파일로 바꿔 끼우기만 하면 된다. 어떤 자리에 무슨 소리가 들어가는지는 `sound.md`에 적어 두었다.
 *
 * 브라우저는 사용자가 한 번 누르기 전에는 소리를 내주지 않는다. 그래서 오디오 장치는
 * 처음 누를 때 깨우고, 그전에 난 소리는 조용히 버린다. 소리를 못 내는 환경에서도 게임은 그대로 돌아간다.
 */

export type SoundId =
  | 'move' | 'rotate' | 'hold' | 'harddrop' | 'lock'
  | 'clear1' | 'clear2' | 'clear3' | 'tetris' | 'tspin' | 'perfect'
  | 'hit' | 'hitbig' | 'garbage' | 'shield' | 'shieldbreak'
  | 'skillready' | 'cast' | 'topout' | 'win' | 'lose'
  | 'click' | 'deny' | 'place' | 'reveal' | 'columnclear'
  | 'boxopen' | 'coin' | 'ticket' | 'trinket' | 'upgrade' | 'promote'
  | 'rest' | 'good' | 'bad' | 'act' | 'stranded';

/** 소리마다 이만큼 안에는 다시 울리지 않는다. 연타할 때 겹쳐 터지는 것을 막는다. */
const RETRIGGER_MS: Partial<Record<SoundId, number>> = {
  move: 25, rotate: 25, lock: 30, click: 40, place: 40,
};
const DEFAULT_RETRIGGER_MS = 50;

/** 한 번에 울릴 수 있는 소리 수. 넘치면 가장 오래된 것부터 끊는다. */
const MAX_VOICES = 12;

const BASE = `${import.meta.env.BASE_URL ?? '/'}sfx/`;

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let volume = 0.7;
let unlocked = false;

const buffers = new Map<SoundId, AudioBuffer>();
const loading = new Map<SoundId, Promise<AudioBuffer | null>>();
const lastAt = new Map<SoundId, number>();
const voices: AudioBufferSourceNode[] = [];

const ensureContext = (): AudioContext | null => {
  if (ctx) return ctx;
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

/** 음원 하나를 받아서 해독해 둔다. 같은 소리를 두 번 받지 않는다. */
const load = (id: SoundId): Promise<AudioBuffer | null> => {
  const cached = loading.get(id);
  if (cached) return cached;
  const task = (async () => {
    const audio = ensureContext();
    if (!audio) return null;
    try {
      const res = await fetch(`${BASE}${id}.wav`);
      if (!res.ok) return null;
      const bytes = await res.arrayBuffer();
      const buffer = await audio.decodeAudioData(bytes);
      buffers.set(id, buffer);
      return buffer;
    } catch {
      // 파일이 없거나 못 읽으면 그 소리만 나지 않는다
      return null;
    }
  })();
  loading.set(id, task);
  return task;
};

/** 0~1 사이의 크기. 0이면 아무 소리도 내지 않는다. */
export const setVolume = (value: number) => {
  volume = Math.max(0, Math.min(1, value));
  if (master && ctx) master.gain.setTargetAtTime(volume, ctx.currentTime, 0.01);
};

export const getVolume = () => volume;

/**
 * 첫 입력에서 오디오를 깨운다.
 * 브라우저가 막아 둔 상태에서는 여기까지 와야 소리가 난다.
 */
export const unlockAudio = () => {
  const audio = ensureContext();
  if (!audio) return;
  if (audio.state === 'suspended') void audio.resume();
  unlocked = true;
};

/** 미리 받아 두면 첫 소리가 끊기지 않는다 */
export const preloadSounds = (ids: SoundId[]) => {
  for (const id of ids) void load(id);
};

export const playSound = (id: SoundId) => {
  if (volume <= 0) return;
  const now = performance.now();
  const gap = RETRIGGER_MS[id] ?? DEFAULT_RETRIGGER_MS;
  if (now - (lastAt.get(id) ?? -Infinity) < gap) return;
  lastAt.set(id, now);

  const audio = ensureContext();
  if (!audio || !master) return;
  if (audio.state === 'suspended') {
    // 아직 깨어나지 않았으면 이번 소리는 버린다. 첫 입력 때 깨운다.
    if (!unlocked) return;
    void audio.resume();
  }

  const buffer = buffers.get(id);
  if (!buffer) {
    // 아직 못 받았으면 받아 두기만 한다. 다음부터 들린다.
    void load(id);
    return;
  }

  const source = audio.createBufferSource();
  source.buffer = buffer;
  source.connect(master);
  source.start();
  voices.push(source);
  source.onended = () => {
    const at = voices.indexOf(source);
    if (at >= 0) voices.splice(at, 1);
  };
  while (voices.length > MAX_VOICES) {
    const oldest = voices.shift();
    try {
      oldest?.stop();
    } catch {
      // 이미 끝난 소리면 아무 일도 없다
    }
  }
};

/** 탭이 뒤로 가면 소리를 멈춘다 */
export const suspendAudio = () => {
  if (ctx && ctx.state === 'running') void ctx.suspend();
};

export const resumeAudio = () => {
  if (ctx && ctx.state === 'suspended' && unlocked) void ctx.resume();
};
