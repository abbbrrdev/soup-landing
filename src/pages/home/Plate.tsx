import type { Status } from '../../data/types';
import { glyphCells } from '../../lib/explorer';
import { isKnownStatus } from '../../lib/status';

import styles from './Plate.module.css';

/** Top face: a 2:1 rhombus 200 wide; the slab under it is THICK deep. */
const THICK = 16;
/** Maps a 100×100 square onto the top face: (u, v) → (100 + u − v, (u + v) / 2). */
const ISO = 'matrix(1 0.5 -1 0.5 100 0)';
const GLYPH_SIZE = 7;
const CELL = 7.4;
const GLYPH_OFFSET = (100 - GLYPH_SIZE * CELL) / 2;

interface PlateProps {
  /** Which of GLYPHS (lib/explorer) is drawn on top. */
  glyph: number;
  status: Status;
  /** Solid and lifted (the picked project); otherwise a dashed outline. */
  solid: boolean;
  className?: string | undefined;
}

/**
 * One isometric plate in the pixel style: a slab in the colour of the
 * project's status with a neutral pixel glyph (picked by the project id, see assignGlyphs) on
 * top. Pure decoration — the name and status are always next to it as text.
 */
export function Plate({ glyph, status, solid, className }: PlateProps) {
  const cells = glyphCells(glyph);
  const tone = isKnownStatus(status) ? status : 'other';
  return (
    <svg
      className={className ? `${styles.plate} ${className}` : styles.plate}
      viewBox={`-2 -2 204 ${100 + THICK + 4}`}
      data-status={tone}
      data-solid={solid || undefined}
      aria-hidden="true"
      focusable="false"
    >
      <polygon className={styles.left} points={`0,50 100,100 100,${100 + THICK} 0,${50 + THICK}`} />
      <polygon
        className={styles.right}
        points={`100,100 200,50 200,${50 + THICK} 100,${100 + THICK}`}
      />
      <polygon className={styles.top} points="100,0 200,50 100,100 0,50" />
      <g transform={ISO}>
        <path
          className={styles.grid}
          d="M33.3 0V100M66.7 0V100M0 33.3H100M0 66.7H100"
          vectorEffect="non-scaling-stroke"
        />
        <g className={styles.glyph}>
          {cells.map(([x, y]) => (
            <rect
              key={`${x}-${y}`}
              x={GLYPH_OFFSET + x * CELL}
              y={GLYPH_OFFSET + y * CELL}
              width={CELL + 0.15}
              height={CELL + 0.15}
            />
          ))}
        </g>
      </g>
    </svg>
  );
}
