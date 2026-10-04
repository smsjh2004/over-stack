import React, { useEffect, useRef } from 'react';
import { BUFFER_HEIGHT, CURSE_COLOR, GRID_WIDTH, TETROMINOS, TOTAL_HEIGHT } from '../../core/constants';
import type { Piece } from '../../core/constants';
import type { Cell } from '../../core/TetrisEngine';
import type { PieceKind } from '../../types/tetromino';
import { useGameStore } from '../../store/useGameStore';
import styles from './Battle.module.css';

/**
 * 보드를 캔버스 한 장에 그린다.
 *
 * 예전에는 칸마다 div를 두어 220개를 React가 매번 훑었다. 블록이 한 칸 움직일 때마다
 * 브라우저가 그 많은 요소의 스타일을 다시 계산하고 다시 칠했다. 연출이 겹치면 이 비용이
 * 그대로 프레임을 잡아먹었다. 캔버스는 요소가 하나뿐이라 그런 비용이 없다.
 *
 * 그림은 예전 CSS와 똑같이 맞췄다. 블록 모서리의 밝은 면과 어두운 면, 격자선 세 종류,
 * 방해줄의 체크 무늬, 고스트의 테두리, 여유 줄의 어두운 막까지 그대로다.
 */

/** 블록 모서리 밝은 면과 어두운 면 (index.css의 --block-bevel과 같은 값) */
const BEVEL_LIGHT = 'rgba(255, 255, 255, 0.22)';
const BEVEL_DARK = 'rgba(0, 0, 0, 0.3)';
/** 보이는 줄 위의 여유 줄을 덮는 막 */
const BUFFER_VEIL = 'rgba(0, 0, 0, 0.35)';
/** 방해줄 체크 무늬 */
const GARBAGE_TINT = 'rgba(255, 255, 255, 0.08)';
const GARBAGE_TILE = 6;
/** 격자 점무늬(STANDARD)의 점 색 */
const DOT_COLOR = 'rgba(255, 255, 255, 0.12)';
/** 폭탄 숫자에 쓰는 글꼴과 보물 색 (특수 전투 규칙) */
const BOMB_FONT = 'Galmuri11, monospace';
const TREASURE_COLOR = '#f0cf4a';

type Props = {
  grid: Cell[][];
  activePiece: Piece | null;
  ghostPiece: Piece | null;
  now: number;
  shake: boolean;
  /** 조작 중인 블록이 스킬 블록이면 하얗게 번쩍인다 */
  glowActive?: boolean;
};

type DisplayCell = { color: string; ghost?: boolean; garbage?: boolean; glow?: boolean; bomb?: number; treasure?: boolean };

/** 화면에 그릴 칸 배열을 만든다 */
const buildDisplay = (
  grid: Cell[][],
  activePiece: Piece | null,
  ghostPiece: Piece | null,
  glowActive: boolean,
): DisplayCell[][] => {
  const display: DisplayCell[][] = grid.map(row =>
    row.map(cell => {
      if (!cell) return { color: '' };
      return { color: cell.color, garbage: cell.kind === 'GARBAGE' || cell.kind === 'CURSE', bomb: cell.bomb, treasure: cell.treasure };
    }),
  );
  const paint = (piece: Piece | null, ghost: boolean) => {
    piece?.shape.forEach((row, y) => row.forEach((v, x) => {
      const gy = piece.pos.y + y;
      const gx = piece.pos.x + x;
      if (v && gy >= 0 && gy < TOTAL_HEIGHT && gx >= 0 && gx < GRID_WIDTH) {
        display[gy][gx] = { color: piece.color, ghost, glow: glowActive };
      }
    }));
  };
  paint(ghostPiece, true);
  paint(activePiece, false);
  return display;
};

/** 스킬 블록이 번쩍이는 세기 (0~1 사이를 오간다) */
const glowPhase = (t: number) => (Math.floor(t / 250) % 2 === 0 ? 0 : 1);

export const BoardCanvas: React.FC<Props> = React.memo(({ grid, activePiece, ghostPiece, now, shake, glowActive }) => {
  const { gridStyle, gridThickness, gridColor } = useGameStore(s => s.settings);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const drawRef = useRef<(t: number) => void>(() => {});
  const syncGlowRef = useRef<() => void>(() => {});

  // 그리는 데 필요한 값은 ref에 담아 둔다. 애니메이션 루프가 항상 최신 값을 쓰게 한다.
  const stateRef = useRef({ grid, activePiece, ghostPiece, now, glowActive, gridStyle, gridThickness, gridColor });
  useEffect(() => {
    stateRef.current = { grid, activePiece, ghostPiece, now, glowActive, gridStyle, gridThickness, gridColor };
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    /** 방해줄 체크 무늬는 한 번만 만들어 두고 재사용한다 */
    const tile = document.createElement('canvas');
    tile.width = GARBAGE_TILE;
    tile.height = GARBAGE_TILE;
    const tctx = tile.getContext('2d');
    if (tctx) {
      tctx.fillStyle = GARBAGE_TINT;
      tctx.fillRect(0, 0, GARBAGE_TILE / 2, GARBAGE_TILE / 2);
      tctx.fillRect(GARBAGE_TILE / 2, GARBAGE_TILE / 2, GARBAGE_TILE / 2, GARBAGE_TILE / 2);
    }
    const garbagePattern = tctx ? ctx.createPattern(tile, 'repeat') : null;

    let cell = 0;
    let dpr = 1;

    /**
     * 칸 크기가 바뀌면 캔버스 크기를 다시 잡는다.
     * --cell은 clamp() 식이라 계산된 값을 읽을 수 없다. 대신 판의 실제 너비를 칸 수로 나눈다.
     */
    const resize = () => {
      const next = wrap.clientWidth / GRID_WIDTH || 24;
      const nextDpr = window.devicePixelRatio || 1;
      if (next === cell && nextDpr === dpr) return false;
      cell = next;
      dpr = nextDpr;
      canvas.style.width = `${cell * GRID_WIDTH}px`;
      canvas.style.height = `${cell * TOTAL_HEIGHT}px`;
      canvas.width = Math.round(cell * GRID_WIDTH * dpr);
      canvas.height = Math.round(cell * TOTAL_HEIGHT * dpr);
      return true;
    };

    const draw = (t: number) => {
      resize();
      const s = stateRef.current;
      const display = buildDisplay(s.grid, s.activePiece, s.ghostPiece, !!s.glowActive);
      const line = s.gridStyle === 'NONE' || s.gridStyle === 'STANDARD' ? 0 : s.gridThickness;
      const phase = glowPhase(t);
      // 중간에 다른 도형이 beginPath를 부르므로 격자선은 따로 모은다
      const gridPath = new Path2D();

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cell * GRID_WIDTH, cell * TOTAL_HEIGHT);

      for (let y = 0; y < TOTAL_HEIGHT; y++) {
        for (let x = 0; x < GRID_WIDTH; x++) {
          const c = display[y]?.[x];
          const px = x * cell;
          const py = y * cell;
          const buffer = y < BUFFER_HEIGHT;
          const filled = !!c && !!c.color && !c.ghost;

          // 여유 줄은 어둡게 덮고 격자선을 그리지 않는다
          if (buffer) {
            ctx.fillStyle = BUFFER_VEIL;
            ctx.fillRect(px, py, cell, cell);
          } else if (s.gridStyle === 'STANDARD') {
            // 점 격자: 칸 가운데에 작은 점
            ctx.fillStyle = DOT_COLOR;
            ctx.beginPath();
            ctx.arc(px + cell / 2, py + cell / 2, 1.2, 0, Math.PI * 2);
            ctx.fill();
          }

          if (filled) {
            const glow = c.glow && phase === 1;
            ctx.fillStyle = c.color;
            ctx.fillRect(px, py, cell, cell);
            if (glow) {
              ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
              ctx.fillRect(px, py, cell, cell);
            }
            if (c.garbage && garbagePattern) {
              ctx.save();
              ctx.translate(px, py);
              ctx.fillStyle = garbagePattern;
              ctx.fillRect(0, 0, cell, cell);
              ctx.restore();
            }
            // 폭탄은 남은 숫자를, 보물은 가운데 마름모를 그린다
            if (c.bomb !== undefined) {
              ctx.fillStyle = '#ffd7cf';
              ctx.font = `${Math.round(cell * 0.62)}px ${BOMB_FONT}`;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(String(c.bomb), px + cell / 2, py + cell / 2 + 1);
            } else if (c.treasure) {
              ctx.fillStyle = TREASURE_COLOR;
              ctx.beginPath();
              ctx.moveTo(px + cell / 2, py + cell * 0.22);
              ctx.lineTo(px + cell * 0.78, py + cell / 2);
              ctx.lineTo(px + cell / 2, py + cell * 0.78);
              ctx.lineTo(px + cell * 0.22, py + cell / 2);
              ctx.closePath();
              ctx.fill();
            }
            // 모서리 입체감: 왼쪽 위는 밝게, 오른쪽 아래는 어둡게
            const b = 3;
            ctx.fillStyle = BEVEL_LIGHT;
            ctx.fillRect(px, py, cell, b);
            ctx.fillRect(px, py, b, cell);
            ctx.fillStyle = BEVEL_DARK;
            ctx.fillRect(px, py + cell - b, cell, b);
            ctx.fillRect(px + cell - b, py, b, cell);
          } else if (c && c.ghost && c.color) {
            // 고스트: 속을 비우고 테두리만 옅게
            ctx.globalAlpha = c.glow && phase === 1 ? 0.75 : 0.5;
            ctx.strokeStyle = c.color;
            ctx.lineWidth = 3;
            ctx.strokeRect(px + 1.5, py + 1.5, cell - 3, cell - 3);
            ctx.globalAlpha = 1;
          }

          // 격자선. 세로 격자는 좌우만 긋는다. 선은 한 경로에 모아 두고 마지막에 한 번만 긋는다.
          if (!buffer && line > 0) {
            const h = line / 2;
            gridPath.moveTo(px + h, py);
            gridPath.lineTo(px + h, py + cell);
            gridPath.moveTo(px + cell - h, py);
            gridPath.lineTo(px + cell - h, py + cell);
            if (s.gridStyle !== 'VERTICAL') {
              gridPath.moveTo(px, py + h);
              gridPath.lineTo(px + cell, py + h);
              gridPath.moveTo(px, py + cell - h);
              gridPath.lineTo(px + cell, py + cell - h);
            }
          }
        }
      }
      if (line > 0) {
        ctx.strokeStyle = s.gridColor;
        ctx.lineWidth = line;
        ctx.stroke(gridPath);
      }
    };

    drawRef.current = draw;
    draw(performance.now());

    /*
     * 스킬 블록의 번쩍임은 250밀리초마다 한 번만 바뀐다.
     * 그러니 매 프레임 판을 다시 그릴 이유가 없다. 번쩍임이 실제로 바뀌는 순간에만 그린다.
     * 번쩍이는 블록이 없으면 타이머 자체를 세우지 않는다.
     */
    let glowTimer = 0;
    let lastPhase = -1;
    const tickGlow = () => {
      const t = performance.now();
      const phase = glowPhase(t);
      if (phase !== lastPhase) {
        lastPhase = phase;
        draw(t);
      }
      glowTimer = window.setTimeout(tickGlow, 60);
    };
    const syncGlow = () => {
      if (stateRef.current.glowActive && !glowTimer) tickGlow();
      if (!stateRef.current.glowActive && glowTimer) {
        clearTimeout(glowTimer);
        glowTimer = 0;
        lastPhase = -1;
      }
    };
    syncGlowRef.current = syncGlow;
    syncGlow();

    // 창 크기나 칸 크기가 바뀌면 다시 그린다
    const onResize = () => draw(performance.now());
    window.addEventListener('resize', onResize);
    const observer = new ResizeObserver(onResize);
    observer.observe(wrap);
    return () => {
      if (glowTimer) clearTimeout(glowTimer);
      observer.disconnect();
      window.removeEventListener('resize', onResize);
    };
  }, []);

  // 판이 바뀔 때마다 한 번 다시 그린다
  useEffect(() => {
    drawRef.current(performance.now());
    syncGlowRef.current();
  }, [grid, activePiece, ghostPiece, now, glowActive, gridStyle, gridThickness, gridColor]);

  return (
    <div ref={wrapRef} className={`${styles.board} ${shake ? styles.shake : ''}`}>
      <canvas ref={canvasRef} className={styles.boardCanvas} />
    </div>
  );
});

export const PiecePreview: React.FC<{ type: PieceKind | null; dim?: boolean; glow?: boolean }> = React.memo(({ type, dim, glow }) => {
  // 저주 미노는 모양이 소환될 때 정해진다. 무엇이 올지 모른다는 뜻으로 물음표를 보여준다.
  if (type === 'CURSE') {
    return (
      <div
        className={`${styles.preview} ${styles.previewCurse} ${glow ? styles.previewGlow : ''}`}
        style={{ opacity: dim ? 0.3 : 1 }}
      >
        <span className={styles.previewMark} style={{ color: CURSE_COLOR }}>?</span>
      </div>
    );
  }
  // 빈 줄과 빈 칸을 걷어내, 블록이 실제로 차지하는 크기만 남긴다
  const shape = type ? TETROMINOS[type].shape : [];
  const rows = shape.filter(row => row.some(v => v));
  const first = shape[0] ? shape[0].length : 0;
  let left = first;
  let right = -1;
  rows.forEach(row => row.forEach((v, x) => {
    if (!v) return;
    left = Math.min(left, x);
    right = Math.max(right, x);
  }));
  const display = rows.map(row => row.slice(left, right + 1));
  const color = !type ? 'transparent' : TETROMINOS[type].color;
  return (
    <div className={`${styles.preview} ${glow ? styles.previewGlow : ''}`} style={{ opacity: dim ? 0.3 : 1 }}>
      <div
        className={styles.previewGrid}
        style={{ '--pcols': display[0]?.length ?? 0, '--prows': display.length } as React.CSSProperties}
      >
        {display.flatMap((row, y) => row.map((v, x) => (
          <div key={`${y}-${x}`} className={v ? styles.previewOn : undefined} style={v ? { backgroundColor: color } : undefined} />
        )))}
      </div>
    </div>
  );
});
