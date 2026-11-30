import { useInView } from '../lib/useInView';
import styles from './PixelDivider.module.css';

/** Cell size in px (viewBox units map 1:1 to CSS px at widths up to WIDTH). */
const CELL = 10;
const COLUMNS = 240;
const WIDTH = COLUMNS * CELL;
const ROWS = 6;

/** Small deterministic hash so the pattern is the same on every load (no Math.random). */
function hash(n: number): number {
  let x = (n + 1) * 2654435761;
  x ^= x >>> 15;
  x = Math.imul(x, 2246822519);
  x ^= x >>> 13;
  return (x >>> 0) / 4294967295;
}

interface Column {
  x: number;
  height: number;
  /** A detached pixel floating above the column, in cells from the bottom, or 0. */
  floater: number;
  delay: number;
}

const PATTERN: Column[] = Array.from({ length: COLUMNS }, (_, i) => {
  // Two overlapping waves keep the edge irregular but not noisy.
  const wave = Math.sin(i / 7) + Math.sin(i / 2.3) * 0.5;
  const height = Math.max(1, Math.min(ROWS - 2, Math.round(2 + wave + hash(i) * 1.5)));
  const floater = hash(i + 999) > 0.8 ? height + 1 + Math.round(hash(i + 7) * 1) : 0;
  return { x: i * CELL, height, floater, delay: Math.round(hash(i + 31) * 8) * 60 };
});

interface PixelDividerProps {
  /** Colour of the section below the edge, as a CSS value (usually a token). */
  fill: string;
  className?: string | undefined;
  /**
   * Show the edge on first paint instead of when it scrolls into view. For the
   * edge under a hero/header: a tall header pushes it below the fold, and the
   * header must never look cut off with a flat line.
   */
  immediate?: boolean | undefined;
}

/**
 * Pixel edge between two sections: blocks in the colour of the next section
 * rise from the bottom once the edge scrolls into view. Static under
 * prefers-reduced-motion (handled in CSS).
 */
export function PixelDivider({ fill, className, immediate }: PixelDividerProps) {
  const [ref, inView] = useInView<HTMLDivElement>({ rootMargin: '0px 0px -10% 0px' });
  const height = ROWS * CELL;
  const visible = immediate || inView;

  return (
    <div
      ref={ref}
      className={[styles.divider, visible ? styles.visible : '', className]
        .filter(Boolean)
        .join(' ')}
      style={{ color: fill, blockSize: height }}
      aria-hidden="true"
    >
      <svg
        className={styles.svg}
        viewBox={`0 0 ${WIDTH} ${height}`}
        preserveAspectRatio="xMidYMax slice"
        shapeRendering="crispEdges"
        focusable="false"
      >
        {PATTERN.map(({ x, height: h, floater, delay }) => (
          <g key={x} className={styles.column} style={{ animationDelay: `${delay}ms` }}>
            <rect x={x} y={height - h * CELL} width={CELL} height={h * CELL} />
            {floater > 0 ? (
              <rect x={x} y={height - (floater + 1) * CELL} width={CELL} height={CELL} />
            ) : null}
          </g>
        ))}
      </svg>
    </div>
  );
}
