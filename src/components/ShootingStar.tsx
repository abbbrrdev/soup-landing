import { useEffect, useState } from 'react';

import styles from './ShootingStar.module.css';

interface ShootingStarProps {
  /** Only while true (on screen, motion allowed). */
  running: boolean;
  /** Pause between two stars, ms. */
  every?: [number, number];
  /** Where the stars may start, in % of the parent: x range and y range. */
  area?: { x: [number, number]; y: [number, number] };
  /** Added to the top (e.g. the nav height over the hero). */
  topOffset?: string;
}

interface Star {
  id: number;
  x: number;
  y: number;
  duration: number;
}

function between(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

/** A pixel shooting star now and then, somewhere in the given area of its (positioned) parent. */
export function ShootingStar({
  running,
  every = [8000, 20_000],
  area = { x: [55, 88], y: [5, 30] },
  topOffset = '0px',
}: ShootingStarProps) {
  const [star, setStar] = useState<Star | null>(null);
  const [minMs, maxMs] = every;
  const [x0, x1] = area.x;
  const [y0, y1] = area.y;

  useEffect(() => {
    if (!running) {
      setStar(null);
      return;
    }
    let timer = 0;
    let id = 0;
    const schedule = () => {
      timer = window.setTimeout(
        () => {
          const duration = between(0.8, 1.2);
          setStar({ id: ++id, x: between(x0, x1), y: between(y0, y1), duration });
          timer = window.setTimeout(
            () => {
              setStar(null);
              schedule();
            },
            duration * 1000 + 100,
          );
        },
        between(minMs, maxMs),
      );
    };
    schedule();
    return () => window.clearTimeout(timer);
  }, [running, minMs, maxMs, x0, x1, y0, y1]);

  return star ? (
    <span
      key={star.id}
      className={styles.star}
      aria-hidden="true"
      style={{
        left: `${star.x}%`,
        top: `calc(${topOffset} + ${star.y}%)`,
        animationDuration: `${star.duration}s`,
      }}
    />
  ) : null;
}
