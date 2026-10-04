import React, { useMemo } from 'react';
import { Castle } from 'pixelarticons/react';
import type { DungeonMap as MapData, TileCard } from '../../types/dungeon';
import { checkPlacement, getPlacementCells, touchesGate } from '../../core/dungeon/rules';
import { MarkerIcon, Pix } from '../common/GameIcons';
import type { PlaceAnim } from '../../store/useRunStore';
import styles from './Dungeon.module.css';

export type MapMode =
  | { kind: 'NONE' }
  | { kind: 'CARD'; card: TileCard; rotation: number };

type Props = {
  map: MapData;
  gateRows: number[];
  purified: boolean[];
  mode: MapMode;
  hover: { r: number; c: number } | null;
  flashCols: number[];
  flashKey: string | null;
  anim: PlaceAnim | null;
  /** 어두운 칸의 표식까지 흐리게 보여준다 (정찰병의 지도) */
  revealed: boolean;
  onHover: (pos: { r: number; c: number } | null) => void;
  onCellClick: (r: number, c: number) => void;
  onRotate: () => void;
};

export const DungeonMap: React.FC<Props> = ({
  map, gateRows, purified, mode, hover, flashCols, flashKey, anim, revealed, onHover, onCellClick, onRotate,
}) => {
  const dropIndex = new Map(anim?.cells.map((p, i) => [`${p.r},${p.c}`, i]) ?? []);
  const triggerAt = new Map(anim?.triggers.map(t => [`${t.r},${t.c}`, t.marker]) ?? []);
  const preview = useMemo(() => {
    if (!hover || mode.kind !== 'CARD') return null;
    const cells = getPlacementCells(mode.card, mode.rotation, hover.r, hover.c);
    const valid = checkPlacement(map, cells, gateRows) === null;
    return { keys: new Set(cells.map(p => `${p.r},${p.c}`)), valid, gate: touchesGate(map, gateRows, cells) };
  }, [hover, mode, map, gateRows]);

  const cols = map[0]?.length ?? 0;
  // 마지막 한 줄은 보스 관문 벽
  const gridStyle = { gridTemplateColumns: `repeat(${cols}, var(--cell)) var(--gate)` };

  return (
    <div className={styles.mapFrame} style={{ '--cols': cols } as React.CSSProperties} onMouseLeave={() => onHover(null)}>
      <div className={styles.colHeaders} style={gridStyle} aria-hidden="true">
        {Array.from({ length: cols }, (_, c) => (
          <div key={c} className={`${styles.colHeader} ${purified[c] ? styles.colPurified : ''}`}>{c + 1}</div>
        ))}
        <div />
      </div>
      <div className={styles.map} style={gridStyle} onContextMenu={(e) => { e.preventDefault(); onRotate(); }}>
        {map.map((row, r) => [
          ...row.map((cell, c) => {
            const key = `${r},${c}`;
            const inPreview = preview?.keys.has(key) ?? false;
            const flashing = flashCols.includes(c);
            const drop = dropIndex.get(key);
            const trigger = triggerAt.get(key);
            const classes = [styles.cell];
            let background: string | undefined;
            let content: React.ReactNode = null;

            if (cell.tile) {
              classes.push(styles.tile);
              background = 'var(--placed)';
            } else if (cell.active) {
              classes.push(styles.floor);
              if (cell.marker) content = <MarkerIcon marker={cell.marker} />;
            } else {
              classes.push(styles.fog);
              // 지도를 얻었으면 어둠 속 표식도 희미하게 비친다
              if (revealed && cell.marker) content = <span className={styles.fogMarker}><MarkerIcon marker={cell.marker} /></span>;
            }

            if (purified[c]) classes.push(styles.purified);
            if (flashing) classes.push(styles.flash);
            if (drop !== undefined) classes.push(styles.drop);

            if (inPreview && preview) {
              classes.push(preview.valid ? styles.previewOk : styles.previewBad);
              if (preview.valid) {
                background = 'var(--placed)';
                classes.push(styles.tile);
                // 덮게 될 표식은 그대로 보여 준다
                content = cell.marker ? <MarkerIcon marker={cell.marker} color="#fff" /> : null;
              }
            }

            return (
              <div
                key={flashing ? `${key}-${flashKey}` : drop !== undefined ? `${key}-${anim?.id}` : key}
                className={classes.join(' ')}
                style={{
                  backgroundColor: background,
                  animationDelay: drop !== undefined ? `${drop * 50}ms` : flashing ? `${r * 40}ms` : undefined,
                }}
                onMouseEnter={() => onHover({ r, c })}
                onClick={() => onCellClick(r, c)}
              >
                {content}
                {trigger && (
                  <span className={styles.trigger} aria-hidden="true">
                    <MarkerIcon marker={trigger} size={36} />
                  </span>
                )}
              </div>
            );
          }),
          gateRows.includes(r) ? (() => {
            // 관문 칸: 블록이 벽을 뚫고 들어갈 수 있다
            const key = `${r},${cols}`;
            // 관문 칸에 걸치거나, 관문 바로 앞 칸에 닿으면 관문이 반응한다
            const inPreview = (preview?.keys.has(key) || (preview?.gate && preview.keys.has(`${r},${cols - 1}`))) ?? false;
            const breaking = anim?.breached && anim.cells.some(p => p.r === r && p.c >= cols - 1);
            const cls = [styles.gate];
            if (inPreview && preview) cls.push(preview.valid ? styles.gateHit : styles.previewBad);
            if (breaking) cls.push(styles.gateBreak);
            return (
              <div
                key={`gate-${r}`}
                className={cls.join(' ')}
                onMouseEnter={() => onHover({ r, c: cols })}
                onClick={() => onCellClick(r, cols)}
              >
                <Pix icon={Castle} />
              </div>
            );
          })() : <div key={`gate-${r}`} className={styles.gateWall} />,
        ])}
      </div>
    </div>
  );
};
