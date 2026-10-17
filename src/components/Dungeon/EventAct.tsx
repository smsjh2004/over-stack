import React from 'react';
import type { EventActionId } from '../../core/dungeon/eventActions';
import styles from './EventAct.module.css';

/**
 * 이벤트 몸짓 그림 (2026-10-12).
 *
 * 선택지를 누르면 무엇을 했는지 짧게 보여준다. 우물이면 사다리가 내려가고,
 * 제단이면 피가 떨어지고, 상자면 뚜껑이 열린다.
 *
 * 그림은 전부 여기 있는 SVG 한 장이다. 받아 둘 그림 파일이 없어 용량이 늘지 않고,
 * 색은 화면 테마를 그대로 따라간다.
 */

/** 그림 한 장이 도는 시간. 이 시간이 지나면 결과를 보여준다. */
export const ACT_MS = 1100;

const INK = '#20121a';
const STONE = '#6b5560';
const STONE_DARK = '#4a3a44';
const SKIN = '#e0a878';

/** 바닥선. 모든 장면이 같은 높이에 선다. */
const Ground: React.FC = () => (
  <>
    <rect x="0" y="76" width="120" height="14" fill={STONE_DARK} />
    <rect x="0" y="76" width="120" height="2" fill={STONE} />
  </>
);

/** 사람 하나. 형체만 있고 얼굴은 없다. */
const Figure: React.FC<{ x: number; className?: string }> = ({ x, className }) => (
  <g className={className}>
    <rect x={x} y="40" width="12" height="10" fill={STONE} />
    <rect x={x - 2} y="50" width="16" height="18" fill="var(--rose)" />
    <rect x={x - 1} y="68" width="6" height="8" fill={STONE_DARK} />
    <rect x={x + 8} y="68" width="6" height="8" fill={STONE_DARK} />
  </g>
);

/** 손 하나 (손목 포함) */
const Hand: React.FC<{ x: number; y: number; className?: string }> = ({ x, y, className }) => (
  <g className={className}>
    <rect x={x} y={y} width="18" height="6" fill="var(--rose)" />
    <rect x={x + 16} y={y - 3} width="10" height="12" fill={SKIN} />
  </g>
);

const Coin: React.FC<{ x: number; y: number; className?: string }> = ({ x, y, className }) => (
  <g className={className}>
    <rect x={x} y={y} width="10" height="10" fill="var(--gold)" />
    <rect x={x + 3} y={y + 2} width="4" height="6" fill="#8a6a1c" />
  </g>
);

/** 테트로미노 한 조각 (2x2) */
const Block: React.FC<{ x: number; y: number; color?: string; className?: string }> = ({ x, y, color = 'var(--accent)', className }) => (
  <g className={className}>
    <rect x={x} y={y} width="18" height="18" fill={color} />
    <rect x={x} y={y} width="18" height="2" fill="rgba(255,255,255,0.3)" />
    <rect x={x + 8} y={y} width="2" height="18" fill="rgba(0,0,0,0.25)" />
    <rect x={x} y={y + 8} width="18" height="2" fill="rgba(0,0,0,0.25)" />
  </g>
);

/** 몸짓 하나를 그리는 함수들. 모두 120x90 안에 들어간다. */
const SCENES: Record<EventActionId, React.FC> = {
  LEAVE: () => (
    <>
      <Ground />
      <rect x="14" y="70" width="6" height="3" fill={STONE} />
      <rect x="26" y="72" width="6" height="3" fill={STONE} />
      <rect x="38" y="70" width="6" height="3" fill={STONE} />
      <Figure x={54} className={styles.walk} />
    </>
  ),

  TASTE: () => (
    <>
      <Ground />
      <Figure x={24} />
      <g className={styles.tilt}>
        <rect x="50" y="30" width="14" height="18" fill={STONE} />
        <rect x="52" y="32" width="10" height="8" fill="var(--accent)" />
        <rect x="48" y="28" width="18" height="3" fill={STONE_DARK} />
      </g>
      <g className={styles.drip}>
        <rect x="56" y="50" width="4" height="6" fill="var(--accent)" />
      </g>
    </>
  ),

  COIN: () => (
    <>
      <Ground />
      <Hand x={14} y={46} />
      <Coin x={40} y={42} className={styles.toss} />
      <rect x="86" y="50" width="22" height="14" fill={STONE} />
      <rect x="88" y="48" width="18" height="3" fill={STONE_DARK} />
    </>
  ),

  BLOCK: () => (
    <>
      <Ground />
      <Hand x={6} y={52} />
      <Block x={40} y={42} className={styles.toss} />
      <rect x="82" y="58" width="28" height="18" fill={STONE} />
      <rect x="82" y="56" width="28" height="3" fill={STONE_DARK} />
    </>
  ),

  BLOOD: () => (
    <>
      <Ground />
      <rect x="40" y="58" width="42" height="18" fill={STONE} />
      <rect x="40" y="56" width="42" height="3" fill={STONE_DARK} />
      <Hand x={30} y={34} />
      <g className={styles.drip}>
        <rect x="58" y="44" width="4" height="7" fill="var(--danger)" />
        <rect x="68" y="40" width="4" height="7" fill="var(--danger)" />
      </g>
      <rect x="52" y="54" width="20" height="3" fill="var(--danger)" opacity="0.7" />
    </>
  ),

  PUZZLE: () => (
    <>
      <Ground />
      <rect x="30" y="30" width="60" height="46" fill={STONE_DARK} />
      <rect x="30" y="30" width="60" height="3" fill={STONE} />
      <rect x="42" y="52" width="36" height="18" fill={INK} />
      <g className={styles.fall}>
        <Block x={42} y={52} />
        <Block x={60} y={52} color="var(--gold)" />
      </g>
      <rect x="30" y="30" width="60" height="46" fill="var(--gold)" opacity="0.18" className={styles.glow} />
    </>
  ),

  TRAIN: () => (
    <>
      <Ground />
      <rect x="74" y="34" width="12" height="42" fill={STONE} />
      <rect x="64" y="40" width="32" height="10" fill={STONE_DARK} />
      <g className={styles.strike}>
        <Hand x={22} y={44} />
      </g>
      <g className={styles.spark}>
        <rect x="66" y="40" width="5" height="5" fill="var(--gold)" />
        <rect x="60" y="48" width="4" height="4" fill="var(--gold)" />
      </g>
    </>
  ),

  DICE: () => (
    <>
      <Ground />
      <Hand x={6} y={40} />
      <g className={styles.tumble}>
        <rect x="52" y="54" width="22" height="22" fill="#e9dcc6" />
        <rect x="52" y="54" width="22" height="2" fill="#fff" />
        <rect x="57" y="59" width="4" height="4" fill={INK} />
        <rect x="65" y="67" width="4" height="4" fill={INK} />
        <rect x="61" y="63" width="4" height="4" fill={INK} />
      </g>
    </>
  ),

  HAMMER: () => (
    <>
      <Ground />
      <rect x="64" y="56" width="40" height="20" fill={STONE} />
      <rect x="72" y="50" width="22" height="7" fill="var(--danger)" />
      <g className={styles.strike}>
        <rect x="36" y="26" width="7" height="30" fill="#8a6a44" />
        <rect x="26" y="18" width="28" height="12" fill={STONE_DARK} />
      </g>
      <g className={styles.spark}>
        <rect x="70" y="44" width="5" height="5" fill="var(--gold)" />
        <rect x="88" y="46" width="4" height="4" fill="var(--gold)" />
      </g>
    </>
  ),

  FIRE: () => (
    <>
      <Ground />
      <rect x="40" y="66" width="44" height="10" fill={STONE_DARK} />
      <g className={styles.flicker}>
        <rect x="50" y="44" width="24" height="24" fill="var(--danger)" />
        <rect x="56" y="34" width="12" height="16" fill="#f5a742" />
        <rect x="58" y="28" width="7" height="10" fill="var(--gold)" />
      </g>
      <Hand x={4} y={52} className={styles.reach} />
    </>
  ),

  BOOK: () => (
    <>
      <Ground />
      <rect x="24" y="44" width="72" height="30" fill="#c9b79a" />
      <rect x="24" y="44" width="72" height="3" fill="#e4d6bd" />
      <rect x="58" y="44" width="4" height="30" fill={STONE_DARK} />
      <g className={styles.flip}>
        <rect x="62" y="46" width="32" height="26" fill="#e4d6bd" />
        <rect x="66" y="52" width="24" height="2" fill={STONE} />
        <rect x="66" y="58" width="18" height="2" fill={STONE} />
      </g>
      <g className={styles.glow}>
        <rect x="36" y="30" width="5" height="5" fill="var(--gold)" />
        <rect x="52" y="24" width="4" height="4" fill="var(--gold)" />
        <rect x="74" y="30" width="4" height="4" fill="var(--gold)" />
      </g>
    </>
  ),

  DIG: () => (
    <>
      <Ground />
      <rect x="62" y="62" width="46" height="14" fill="#6a4a34" />
      <rect x="70" y="56" width="30" height="8" fill="#7d5a3e" />
      <g className={styles.digSwing}>
        <rect x="42" y="22" width="6" height="34" fill="#8a6a44" />
        <rect x="36" y="54" width="18" height="12" fill={STONE} />
      </g>
      <g className={styles.spark}>
        <rect x="64" y="48" width="4" height="4" fill="#7d5a3e" />
        <rect x="84" y="44" width="5" height="5" fill="#7d5a3e" />
      </g>
    </>
  ),

  HAND: () => (
    <>
      <Ground />
      <rect x="86" y="40" width="22" height="22" fill={STONE_DARK} />
      <rect x="92" y="46" width="10" height="10" fill="var(--gold)" className={styles.glow} />
      <Hand x={20} y={48} className={styles.reach} />
    </>
  ),

  BREAK: () => (
    <>
      <Ground />
      <rect x="36" y="20" width="48" height="56" fill="#2b3a52" />
      <rect x="36" y="20" width="48" height="3" fill="#5f7ba6" />
      <g className={styles.crack} stroke="#d7e4ff" strokeWidth="2" fill="none">
        <path d="M60 24 L54 42 L66 54 L58 72" />
        <path d="M54 42 L40 38" />
        <path d="M66 54 L80 48" />
      </g>
      <rect x="52" y="36" width="6" height="6" fill="#d7e4ff" className={styles.shard} style={{ '--sx': '-18px', '--sy': '-14px' } as React.CSSProperties} />
      <rect x="68" y="50" width="5" height="5" fill="#d7e4ff" className={styles.shard} style={{ '--sx': '20px', '--sy': '-10px' } as React.CSSProperties} />
    </>
  ),

  CAGE: () => (
    <>
      <Ground />
      <rect x="30" y="26" width="60" height="50" fill={INK} />
      <rect x="44" y="48" width="8" height="6" fill="var(--danger)" />
      <rect x="66" y="48" width="8" height="6" fill="var(--danger)" />
      <g className={styles.barsUp}>
        <rect x="30" y="26" width="60" height="5" fill={STONE} />
        <rect x="34" y="26" width="5" height="50" fill={STONE} />
        <rect x="48" y="26" width="5" height="50" fill={STONE} />
        <rect x="62" y="26" width="5" height="50" fill={STONE} />
        <rect x="76" y="26" width="5" height="50" fill={STONE} />
      </g>
    </>
  ),

  LOCK: () => (
    <>
      <Ground />
      <rect x="30" y="26" width="60" height="50" fill={INK} />
      <rect x="46" y="48" width="8" height="6" fill="var(--danger)" />
      <rect x="66" y="48" width="8" height="6" fill="var(--danger)" />
      <g className={styles.barsIn} style={{ transformOrigin: '60px 50px' }}>
        <rect x="32" y="26" width="5" height="50" fill={STONE} />
        <rect x="46" y="26" width="5" height="50" fill={STONE} />
        <rect x="60" y="26" width="5" height="50" fill={STONE} />
        <rect x="74" y="26" width="5" height="50" fill={STONE} />
        <rect x="86" y="26" width="5" height="50" fill={STONE} />
      </g>
      <g className={styles.spark}>
        <rect x="54" y="34" width="14" height="12" fill="var(--gold)" />
        <rect x="58" y="28" width="6" height="8" fill="var(--gold)" />
      </g>
    </>
  ),

  LADDER: () => (
    <>
      <Ground />
      {/* 우물: 돌로 쌓은 입구와 그 아래 보이지 않는 바닥 */}
      <rect x="24" y="56" width="72" height="34" fill="#53414c" />
      <rect x="34" y="60" width="52" height="30" fill={INK} />
      {/* 사다리가 그 어둠 속으로 내려간다 */}
      <g className={styles.lower}>
        <rect x="48" y="8" width="5" height="72" fill="#a98354" />
        <rect x="68" y="8" width="5" height="72" fill="#a98354" />
        <rect x="48" y="18" width="25" height="4" fill="#c79a63" />
        <rect x="48" y="32" width="25" height="4" fill="#c79a63" />
        <rect x="48" y="46" width="25" height="4" fill="#c79a63" />
        <rect x="48" y="60" width="25" height="4" fill="#c79a63" />
        <rect x="48" y="74" width="25" height="4" fill="#c79a63" />
      </g>
      {/* 입구 테두리는 사다리보다 앞에 둬서 사다리가 안으로 들어가 보이게 한다 */}
      <rect x="24" y="54" width="72" height="6" fill={STONE} />
      <rect x="24" y="54" width="72" height="2" fill="#8a7280" />
      <rect x="24" y="72" width="72" height="18" fill="#53414c" />
      <rect x="24" y="72" width="72" height="2" fill={STONE} />
    </>
  ),

  SEARCH: () => (
    <>
      <Ground />
      <rect x="54" y="58" width="52" height="18" fill="#cfc4ad" />
      <rect x="62" y="50" width="34" height="10" fill="#e0d6c0" />
      <rect x="70" y="44" width="16" height="8" fill="#cfc4ad" />
      <Hand x={16} y={46} className={styles.rummage} />
      <g className={styles.spark}>
        <rect x="76" y="34" width="5" height="5" fill="var(--gold)" />
        <rect x="92" y="40" width="4" height="4" fill="var(--gold)" />
      </g>
    </>
  ),

  CHEST: () => (
    <>
      <Ground />
      <rect x="32" y="48" width="56" height="28" fill="#8a6a44" />
      <rect x="32" y="58" width="56" height="4" fill={STONE_DARK} />
      <rect x="54" y="58" width="12" height="12" fill="var(--gold)" />
      <g className={styles.lid}>
        <rect x="32" y="36" width="56" height="12" fill="#a98354" />
        <rect x="32" y="36" width="56" height="3" fill="#c79a63" />
      </g>
      <rect x="40" y="40" width="40" height="18" fill="var(--gold)" opacity="0.5" className={styles.glow} />
    </>
  ),

  GEAR: () => (
    <>
      <Ground />
      <rect x="28" y="22" width="64" height="54" fill={STONE_DARK} />
      <g className={styles.spin}>
        <rect x="48" y="32" width="24" height="24" fill={STONE} />
        <rect x="56" y="24" width="8" height="8" fill={STONE} />
        <rect x="56" y="56" width="8" height="8" fill={STONE} />
        <rect x="40" y="40" width="8" height="8" fill={STONE} />
        <rect x="72" y="40" width="8" height="8" fill={STONE} />
        <rect x="56" y="40" width="8" height="8" fill="var(--gold)" />
      </g>
      <rect x="28" y="22" width="64" height="3" fill={STONE} />
    </>
  ),

  WATER: () => (
    <>
      <Ground />
      <rect x="62" y="70" width="26" height="6" fill="#6a4a34" />
      <g className={styles.grow}>
        <rect x="72" y="52" width="5" height="20" fill="#5cc46d" />
        <rect x="62" y="52" width="12" height="5" fill="#5cc46d" />
        <rect x="76" y="58" width="12" height="5" fill="#5cc46d" />
      </g>
      <g className={styles.pour}>
        <rect x="28" y="28" width="26" height="16" fill={STONE} />
        <rect x="52" y="32" width="14" height="5" fill={STONE_DARK} />
      </g>
      <g className={styles.drip}>
        <rect x="64" y="44" width="4" height="7" fill="var(--accent)" />
      </g>
    </>
  ),

  EYE: () => (
    <>
      <Ground />
      <rect x="0" y="0" width="120" height="76" fill={STONE_DARK} />
      <rect x="36" y="32" width="48" height="24" fill={INK} />
      <g className={styles.blink}>
        <rect x="42" y="38" width="36" height="12" fill="#e4d6bd" />
        <rect x="54" y="38" width="12" height="12" fill="var(--accent)" className={styles.look} />
      </g>
      <rect x="0" y="0" width="120" height="76" fill="var(--gold)" opacity="0.12" className={styles.glow} />
    </>
  ),

  VOICE: () => (
    <>
      <Ground />
      <Figure x={28} />
      <g fill="none" stroke="var(--accent)" strokeWidth="3">
        <circle cx="44" cy="46" r="16" className={styles.wave} />
        <circle cx="44" cy="46" r="26" className={styles.wave} style={{ animationDelay: '0.25s' }} />
        <circle cx="44" cy="46" r="36" className={styles.wave} style={{ animationDelay: '0.5s' }} />
      </g>
    </>
  ),
};

/**
 * 몸짓 하나를 그린다.
 * `playKey`가 바뀌면 처음부터 다시 돈다 (도감에서 다시 보기).
 */
export const EventAct: React.FC<{ action: EventActionId; playKey?: number | string; size?: number }> = ({ action, playKey = 0, size }) => {
  const Scene = SCENES[action];
  return (
    <svg
      key={`${action}-${playKey}`}
      className={`${styles.stage} ${styles.flash}`}
      viewBox="0 0 120 90"
      width={size}
      height={size ? Math.round((size * 90) / 120) : undefined}
      role="img"
      aria-label={action}
    >
      <Scene />
    </svg>
  );
};
