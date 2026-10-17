/**
 * 효과음 만들기.
 *
 * 이 저장소에 들어가는 소리는 전부 여기에서 만든다. 남의 음원을 가져오지 않으므로
 * 저작권 문제가 없고, 라이선스 표기도 필요 없다. 결과는 public/sfx/*.wav 다.
 *
 * 실행: node scripts/make-sfx.mjs
 *
 * 소리는 8비트 게임기 흉내다. 사각파·톱니파·삼각파와 잡음을 겹치고, 음높이를 미끄러뜨리고,
 * 포락선으로 깎는다. 22.05kHz 모노 16비트로 적어서 파일이 작다.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RATE = 22050;
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'sfx');

// ── 소리를 만드는 조각들 ──

/** 길이(초)만큼의 빈 버퍼 */
const buffer = (seconds) => new Float32Array(Math.ceil(seconds * RATE));

const lerp = (a, b, t) => a + (b - a) * t;

/**
 * 음높이가 from에서 to로 미끄러지는 파형을 더한다.
 * decay: 'exp' 빠르게 꺼짐, 'linear' 고르게 꺼짐, 'flat' 끝까지 유지
 */
const tone = (buf, {
  wave = 'square', from, to = from, start = 0, length, gain = 0.3,
  attack = 0.004, decay = 'exp', curve = 1,
}) => {
  const first = Math.floor(start * RATE);
  const count = Math.floor(length * RATE);
  let phase = 0;
  for (let i = 0; i < count; i++) {
    const at = first + i;
    if (at >= buf.length) break;
    const t = i / count;
    const freq = lerp(from, to, Math.pow(t, curve));
    phase += freq / RATE;
    const p = phase % 1;
    let value;
    if (wave === 'square') value = p < 0.5 ? 1 : -1;
    else if (wave === 'pulse') value = p < 0.25 ? 1 : -1;
    else if (wave === 'saw') value = 2 * p - 1;
    else if (wave === 'tri') value = 4 * Math.abs(p - 0.5) - 1;
    else value = Math.sin(2 * Math.PI * p);
    const rise = Math.min(1, i / Math.max(1, attack * RATE));
    const fall = decay === 'flat' ? 1 : decay === 'linear' ? 1 - t : Math.pow(1 - t, 2.2);
    buf[at] += value * gain * rise * fall;
  }
};

/** 잡음을 더한다. hp는 높은 쪽만, lp는 낮은 쪽만 남긴다. */
const noise = (buf, { start = 0, length, gain = 0.3, hp = 0, lp = 0, decay = 'exp' }) => {
  const first = Math.floor(start * RATE);
  const count = Math.floor(length * RATE);
  let lastIn = 0;
  let lastOut = 0;
  let lowpass = 0;
  for (let i = 0; i < count; i++) {
    const at = first + i;
    if (at >= buf.length) break;
    const t = i / count;
    let value = Math.random() * 2 - 1;
    if (hp > 0) {
      const a = 1 / (1 + (2 * Math.PI * hp) / RATE);
      lastOut = a * (lastOut + value - lastIn);
      lastIn = value;
      value = lastOut;
    }
    if (lp > 0) {
      const a = (2 * Math.PI * lp) / RATE / (1 + (2 * Math.PI * lp) / RATE);
      lowpass += a * (value - lowpass);
      value = lowpass;
    }
    const fall = decay === 'linear' ? 1 - t : Math.pow(1 - t, 2.2);
    buf[at] += value * gain * fall;
  }
};

/** 음을 계단처럼 끊어 8비트 느낌을 더한다 */
const crush = (buf, steps = 24) => {
  for (let i = 0; i < buf.length; i++) buf[i] = Math.round(buf[i] * steps) / steps;
};

/** 음 이름을 주파수로 (A4 = 440Hz) */
const note = (semitonesFromA4) => 440 * Math.pow(2, semitonesFromA4 / 12);

/** 짧은 아르페지오를 올려 친다 */
const arp = (buf, { steps, step = 0.07, length = 0.09, wave = 'square', gain = 0.3 }) => {
  steps.forEach((freq, i) => {
    tone(buf, { wave, from: freq, length, start: i * step, gain });
  });
};

/** 16비트 WAV로 적는다 */
const writeWav = (name, buf) => {
  const samples = buf.length;
  const data = Buffer.alloc(44 + samples * 2);
  data.write('RIFF', 0);
  data.writeUInt32LE(36 + samples * 2, 4);
  data.write('WAVE', 8);
  data.write('fmt ', 12);
  data.writeUInt32LE(16, 16);
  data.writeUInt16LE(1, 20);
  data.writeUInt16LE(1, 22);
  data.writeUInt32LE(RATE, 24);
  data.writeUInt32LE(RATE * 2, 28);
  data.writeUInt16LE(2, 32);
  data.writeUInt16LE(16, 34);
  data.write('data', 36);
  data.writeUInt32LE(samples * 2, 40);
  // 가장 큰 값을 기준으로 맞춰 깨지지 않게 한다
  let peak = 0;
  for (const v of buf) peak = Math.max(peak, Math.abs(v));
  const scale = peak > 0 ? Math.min(1.6, 0.92 / peak) : 1;
  for (let i = 0; i < samples; i++) {
    const v = Math.max(-1, Math.min(1, buf[i] * scale));
    data.writeInt16LE(Math.round(v * 32767), 44 + i * 2);
  }
  writeFileSync(join(OUT, `${name}.wav`), data);
  return data.length;
};

// ── 소리 목록 ──

const SOUNDS = {
  /** 좌우 이동: 아주 짧은 딸깍 */
  move: () => {
    const b = buffer(0.05);
    tone(b, { wave: 'square', from: 420, to: 380, length: 0.03, gain: 0.22 });
    noise(b, { length: 0.012, gain: 0.08, hp: 2200 });
    return b;
  },

  /** 회전: 이동보다 높고 살짝 올라간다 */
  rotate: () => {
    const b = buffer(0.08);
    tone(b, { wave: 'square', from: 520, to: 700, length: 0.05, gain: 0.22 });
    tone(b, { wave: 'pulse', from: 1040, to: 1400, length: 0.04, gain: 0.08 });
    return b;
  },

  /** 홀드: 넣었다 빼듯 내려갔다 올라온다 */
  hold: () => {
    const b = buffer(0.17);
    tone(b, { wave: 'tri', from: 620, to: 320, length: 0.08, gain: 0.3 });
    tone(b, { wave: 'tri', from: 380, to: 560, start: 0.07, length: 0.08, gain: 0.24 });
    return b;
  },

  /** 하드 드롭: 쿵 */
  harddrop: () => {
    const b = buffer(0.2);
    tone(b, { wave: 'square', from: 420, to: 70, length: 0.09, gain: 0.34, curve: 0.6 });
    noise(b, { length: 0.09, gain: 0.22, lp: 1800 });
    tone(b, { wave: 'sine', from: 90, to: 50, start: 0.05, length: 0.11, gain: 0.3 });
    return b;
  },

  /** 고정: 짧고 건조하게 */
  lock: () => {
    const b = buffer(0.09);
    noise(b, { length: 0.05, gain: 0.26, hp: 900, lp: 5000 });
    tone(b, { wave: 'square', from: 180, to: 120, length: 0.04, gain: 0.16 });
    return b;
  },

  /** 싱글 */
  clear1: () => {
    const b = buffer(0.22);
    arp(b, { steps: [note(4), note(9)], step: 0.055, length: 0.1, gain: 0.26 });
    noise(b, { length: 0.06, gain: 0.1, hp: 3000 });
    return b;
  },

  /** 더블 */
  clear2: () => {
    const b = buffer(0.28);
    arp(b, { steps: [note(4), note(9), note(12)], step: 0.055, length: 0.11, gain: 0.26 });
    return b;
  },

  /** 트리플 */
  clear3: () => {
    const b = buffer(0.34);
    arp(b, { steps: [note(4), note(9), note(12), note(16)], step: 0.055, length: 0.12, gain: 0.26 });
    return b;
  },

  /** 테트리스: 네 줄. 확실히 다른 한 방 */
  tetris: () => {
    const b = buffer(0.55);
    arp(b, { steps: [note(0), note(7), note(12), note(16), note(19)], step: 0.06, length: 0.16, gain: 0.26 });
    tone(b, { wave: 'saw', from: note(-12), to: note(0), length: 0.4, gain: 0.14 });
    noise(b, { length: 0.2, gain: 0.08, hp: 4000 });
    return b;
  },

  /** T-스핀: 금속성 */
  tspin: () => {
    const b = buffer(0.42);
    tone(b, { wave: 'saw', from: note(3), to: note(15), length: 0.16, gain: 0.22 });
    tone(b, { wave: 'pulse', from: note(15), to: note(22), start: 0.12, length: 0.2, gain: 0.18 });
    noise(b, { start: 0.1, length: 0.18, gain: 0.07, hp: 5000 });
    return b;
  },

  /** 퍼펙트 클리어: 이 게임에서 가장 기분 좋은 소리 */
  perfect: () => {
    const b = buffer(0.95);
    arp(b, { steps: [note(0), note(4), note(7), note(12), note(16), note(19), note(24)], step: 0.075, length: 0.2, gain: 0.22 });
    tone(b, { wave: 'tri', from: note(24), to: note(24), start: 0.52, length: 0.4, gain: 0.26, decay: 'linear' });
    noise(b, { start: 0.5, length: 0.35, gain: 0.07, hp: 6000 });
    return b;
  },

  /** 적 피격 (약) */
  hit: () => {
    const b = buffer(0.16);
    tone(b, { wave: 'square', from: 260, to: 90, length: 0.09, gain: 0.3, curve: 0.5 });
    noise(b, { length: 0.07, gain: 0.2, lp: 3000 });
    return b;
  },

  /** 적 피격 (강) */
  hitbig: () => {
    const b = buffer(0.32);
    tone(b, { wave: 'saw', from: 320, to: 60, length: 0.18, gain: 0.34, curve: 0.5 });
    noise(b, { length: 0.16, gain: 0.26, lp: 2200 });
    tone(b, { wave: 'sine', from: 70, to: 40, start: 0.08, length: 0.2, gain: 0.3 });
    return b;
  },

  /** 방해줄이 올라옴 */
  garbage: () => {
    const b = buffer(0.3);
    tone(b, { wave: 'saw', from: 150, to: 70, length: 0.22, gain: 0.26, decay: 'linear' });
    noise(b, { length: 0.22, gain: 0.14, lp: 1200, decay: 'linear' });
    return b;
  },

  /** 보호막이 막음 */
  shield: () => {
    const b = buffer(0.22);
    tone(b, { wave: 'tri', from: 520, to: 780, length: 0.12, gain: 0.26 });
    noise(b, { length: 0.08, gain: 0.14, hp: 4000 });
    return b;
  },

  /** 보호막이 전부 깨짐 */
  shieldbreak: () => {
    const b = buffer(0.36);
    noise(b, { length: 0.3, gain: 0.3, hp: 2500 });
    tone(b, { wave: 'saw', from: 900, to: 180, length: 0.2, gain: 0.2 });
    return b;
  },

  /** 스킬 게이지가 다 참 */
  skillready: () => {
    const b = buffer(0.3);
    arp(b, { steps: [note(12), note(19)], step: 0.08, length: 0.14, wave: 'tri', gain: 0.24 });
    return b;
  },

  /** 스킬 시전 */
  cast: () => {
    const b = buffer(0.8);
    tone(b, { wave: 'saw', from: note(-12), to: note(12), length: 0.42, gain: 0.26, decay: 'linear' });
    noise(b, { length: 0.42, gain: 0.12, hp: 1200, decay: 'linear' });
    tone(b, { wave: 'square', from: note(19), to: note(7), start: 0.4, length: 0.34, gain: 0.24 });
    return b;
  },

  /** 천장 충돌 */
  topout: () => {
    const b = buffer(0.7);
    tone(b, { wave: 'saw', from: 420, to: 50, length: 0.5, gain: 0.34, curve: 0.7, decay: 'linear' });
    noise(b, { length: 0.5, gain: 0.2, lp: 1500, decay: 'linear' });
    return b;
  },

  /** 전투 승리 */
  win: () => {
    const b = buffer(1.1);
    arp(b, { steps: [note(0), note(4), note(7), note(12)], step: 0.12, length: 0.18, gain: 0.26 });
    tone(b, { wave: 'square', from: note(12), length: 0.5, start: 0.48, gain: 0.26, decay: 'linear' });
    tone(b, { wave: 'tri', from: note(16), length: 0.5, start: 0.48, gain: 0.18, decay: 'linear' });
    return b;
  },

  /** 전투 패배 */
  lose: () => {
    const b = buffer(1.1);
    arp(b, { steps: [note(-1), note(-5), note(-8)], step: 0.18, length: 0.24, wave: 'tri', gain: 0.28 });
    tone(b, { wave: 'saw', from: note(-13), length: 0.5, start: 0.52, gain: 0.22, decay: 'linear' });
    return b;
  },

  /** 버튼 누름 */
  click: () => {
    const b = buffer(0.05);
    tone(b, { wave: 'square', from: 760, to: 900, length: 0.025, gain: 0.18 });
    noise(b, { length: 0.012, gain: 0.07, hp: 4000 });
    return b;
  },

  /** 못 누르는 것을 눌렀을 때 */
  deny: () => {
    const b = buffer(0.17);
    tone(b, { wave: 'square', from: 200, to: 150, length: 0.06, gain: 0.24 });
    tone(b, { wave: 'square', from: 150, to: 110, start: 0.07, length: 0.07, gain: 0.24 });
    return b;
  },

  /** 던전에 블록을 놓음 */
  place: () => {
    const b = buffer(0.18);
    tone(b, { wave: 'square', from: 300, to: 440, length: 0.07, gain: 0.24 });
    noise(b, { length: 0.08, gain: 0.14, lp: 3500 });
    return b;
  },

  /** 새 칸이 밝혀짐 */
  reveal: () => {
    const b = buffer(0.24);
    tone(b, { wave: 'tri', from: note(12), to: note(19), length: 0.16, gain: 0.16 });
    noise(b, { length: 0.1, gain: 0.05, hp: 5000 });
    return b;
  },

  /** 열이 가득 차서 지워짐 */
  columnclear: () => {
    const b = buffer(0.6);
    arp(b, { steps: [note(0), note(7), note(12), note(19)], step: 0.07, length: 0.18, wave: 'tri', gain: 0.24 });
    noise(b, { length: 0.3, gain: 0.08, hp: 3000, decay: 'linear' });
    return b;
  },

  /** 보상 상자를 염 */
  boxopen: () => {
    const b = buffer(0.35);
    noise(b, { length: 0.12, gain: 0.18, hp: 1500 });
    tone(b, { wave: 'tri', from: note(7), to: note(14), start: 0.08, length: 0.22, gain: 0.24 });
    return b;
  },

  /** 골드를 받음 */
  coin: () => {
    const b = buffer(0.26);
    tone(b, { wave: 'square', from: note(19), length: 0.06, gain: 0.22 });
    tone(b, { wave: 'square', from: note(26), start: 0.05, length: 0.16, gain: 0.22 });
    return b;
  },

  /** 강화권을 받음 */
  ticket: () => {
    const b = buffer(0.28);
    noise(b, { length: 0.14, gain: 0.12, hp: 2500, decay: 'linear' });
    tone(b, { wave: 'tri', from: note(14), to: note(21), length: 0.18, gain: 0.2 });
    return b;
  },

  /** 장신구를 얻음 (등급이 높을수록 길고 화려하게) */
  trinket: () => {
    const b = buffer(0.75);
    arp(b, { steps: [note(0), note(7), note(12), note(16)], step: 0.09, length: 0.22, wave: 'tri', gain: 0.22 });
    tone(b, { wave: 'square', from: note(19), start: 0.36, length: 0.34, gain: 0.18, decay: 'linear' });
    noise(b, { start: 0.3, length: 0.3, gain: 0.05, hp: 6000 });
    return b;
  },

  /** 강화를 삼 */
  upgrade: () => {
    const b = buffer(0.4);
    noise(b, { length: 0.1, gain: 0.22, hp: 1500 });
    tone(b, { wave: 'saw', from: note(-5), to: note(7), length: 0.22, gain: 0.24 });
    tone(b, { wave: 'square', from: note(12), start: 0.2, length: 0.18, gain: 0.18 });
    return b;
  },

  /** 전직 달성 */
  promote: () => {
    const b = buffer(1.0);
    arp(b, { steps: [note(0), note(5), note(9), note(12), note(17)], step: 0.1, length: 0.24, gain: 0.24 });
    tone(b, { wave: 'tri', from: note(21), start: 0.5, length: 0.45, gain: 0.22, decay: 'linear' });
    return b;
  },

  /** 캠프파이어에서 쉼 */
  rest: () => {
    const b = buffer(0.8);
    tone(b, { wave: 'sine', from: note(-5), to: note(4), length: 0.5, gain: 0.2, decay: 'linear' });
    tone(b, { wave: 'tri', from: note(7), start: 0.35, length: 0.4, gain: 0.16, decay: 'linear' });
    noise(b, { length: 0.6, gain: 0.04, lp: 900, decay: 'linear' });
    return b;
  },

  /** 이벤트 결과: 좋음 */
  good: () => {
    const b = buffer(0.4);
    arp(b, { steps: [note(7), note(14)], step: 0.1, length: 0.2, wave: 'tri', gain: 0.24 });
    return b;
  },

  /** 이벤트 결과: 나쁨 */
  bad: () => {
    const b = buffer(0.45);
    arp(b, { steps: [note(-2), note(-7)], step: 0.12, length: 0.22, wave: 'saw', gain: 0.24 });
    return b;
  },

  /** 막이 바뀜 */
  act: () => {
    const b = buffer(1.2);
    tone(b, { wave: 'saw', from: note(-24), to: note(-12), length: 0.6, gain: 0.2, decay: 'linear' });
    arp(b, { steps: [note(0), note(7), note(12)], step: 0.14, length: 0.4, wave: 'square', gain: 0.2 });
    noise(b, { length: 0.5, gain: 0.06, lp: 1200, decay: 'linear' });
    return b;
  },

  /** 고립되어 런이 끝남 */
  stranded: () => {
    const b = buffer(1.4);
    tone(b, { wave: 'tri', from: note(-5), to: note(-17), length: 0.9, gain: 0.26, decay: 'linear' });
    noise(b, { start: 0.6, length: 0.7, gain: 0.05, lp: 700, decay: 'linear' });
    return b;
  },
};

mkdirSync(OUT, { recursive: true });

let total = 0;
const made = [];
for (const [name, build] of Object.entries(SOUNDS)) {
  const buf = build();
  crush(buf);
  const size = writeWav(name, buf);
  total += size;
  made.push(`${name}.wav ${(size / 1024).toFixed(1)}KB`);
}

console.log(made.join('\n'));
console.log(`\n${made.length}개, 합계 ${(total / 1024).toFixed(1)}KB`);
