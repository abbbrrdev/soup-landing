import { useEffect, useState, type CSSProperties } from 'react';
import styles from './HeroLife.module.css';

/**
 * Animated characters of the hero scene, drawn from sprite sheets in
 * public/bg/sprites/: a tree, grass and falling leaves in one wind blowing
 * right, a boy reading under the tree (a JS script of small actions), and in
 * the sky birds by day / shooting stars by night.
 *
 * Mounted only for the current theme and crop, and only after the page has
 * loaded and gone idle, so none of these sprites touch the first load or LCP.
 * Purely decorative: the whole scene is aria-hidden.
 */

export type Theme = 'day' | 'night';
export type Crop = 'wide' | 'tall';

type Vars = CSSProperties & Record<`--${string}`, string | number>;

interface LifeSpec {
  /** Tree: centre of the trunk base (x, % of width) and its y (% of height), width in %. */
  tree: { cx: number; base: number; w: number };
  boy: { left: number; bottom: number; w: number };
  grass: { side: 'left' | 'right'; offset: number; w: number }[];
  /** Crown area leaves break off from, in % of the frame. */
  crown: { x0: number; x1: number; y0: number; y1: number };
  leaves: number;
  /** Leaf width in % of the frame for a 28px sprite. */
  leafW: number;
  /** Fall distance in cqi (frame width units): down to the ground. */
  fall: { dx0: number; dx1: number; dy: number };
}

const LIFE: Record<Crop, LifeSpec> = {
  wide: {
    tree: { cx: 8.97, base: 92.2, w: 19.5 },
    boy: { left: 9.45, bottom: 7.1, w: 4.07 },
    grass: [
      { side: 'left', offset: 0, w: 11.4 },
      { side: 'right', offset: 1.5, w: 11.4 },
    ],
    crown: { x0: 3, x1: 17, y0: 62, y1: 75 },
    leaves: 5,
    leafW: 1.12,
    fall: { dx0: 12, dx1: 26, dy: 15 },
  },
  tall: {
    tree: { cx: 12.2, base: 89.7, w: 24.2 },
    boy: { left: 12.9, bottom: 9.9, w: 5.1 },
    grass: [{ side: 'left', offset: 0, w: 22 }],
    crown: { x0: 3, x1: 21, y0: 78, y1: 84 },
    leaves: 3,
    leafW: 1.4,
    fall: { dx0: 16, dx1: 30, dy: 26 },
  },
};

/** Frame sizes of the sheets (sheet width / frame count), for the aspect ratio. */
const BOY_RATIO: Record<Theme, string> = { day: '102 / 135', night: '104 / 135' };
const LEAF_RATIO = ['17 / 28', '28 / 28', '28 / 13', '17 / 28', '25 / 28', '28 / 13'];

function sprite(name: string): string {
  return `url(./bg/sprites/${name}.webp)`;
}

/** Deterministic pseudo-random in [0, 1). */
function rand(i: number): number {
  const x = Math.sin(i * 91.345 + 12.17) * 24634.6345;
  return x - Math.floor(x);
}

function between(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

/* ---------- the boy: a small script, not random noise ---------- */

const READ = 0;
const BLINK = 1;
const FLIP_A = 2;
const FLIP_B = 3;
const LOOK_SKY = 4;
const LOOK_HOUSE = 5;

function useBoyFrame(running: boolean): number {
  const [frame, setFrame] = useState(READ);

  useEffect(() => {
    if (!running) {
      setFrame(READ);
      return;
    }
    let timer = 0;
    let elapsed = 0;
    let nextFlip = 10_000;
    let nextLook = between(15_000, 20_000);
    let lookAtSky = Math.random() < 0.5;

    // Play frames one after another, then go back to reading.
    const play = (steps: [number, number][], then: () => void) => {
      const [first, ...rest] = steps;
      if (!first) return then();
      setFrame(first[0]);
      timer = window.setTimeout(() => play(rest, then), first[1]);
    };

    const read = () => {
      setFrame(READ);
      const pause = between(3000, 5000);
      timer = window.setTimeout(() => {
        elapsed += pause;
        if (elapsed >= nextLook) {
          nextLook = elapsed + between(15_000, 20_000);
          lookAtSky = !lookAtSky;
          play([[lookAtSky ? LOOK_SKY : LOOK_HOUSE, 1500]], read);
        } else if (elapsed >= nextFlip) {
          nextFlip = elapsed + 10_000;
          play(
            [
              [FLIP_A, 180],
              [FLIP_B, 180],
            ],
            read,
          );
        } else {
          play([[BLINK, 150]], read);
        }
      }, pause);
    };

    read();
    return () => window.clearTimeout(timer);
  }, [running]);

  return frame;
}

/* ---------- ground: tree, boy, grass, leaves ---------- */

interface GroundProps {
  theme: Theme;
  crop: Crop;
  running: boolean;
}

export function GroundLife({ theme, crop, running }: GroundProps) {
  const spec = LIFE[crop];
  const boyFrame = useBoyFrame(running);

  const tree: Vars = {
    left: `${spec.tree.cx - spec.tree.w / 2}%`,
    bottom: `${100 - spec.tree.base}%`,
    width: `${spec.tree.w}%`,
    backgroundImage: sprite(`tree-${theme}`),
  };
  const boy: Vars = {
    left: `${spec.boy.left}%`,
    bottom: `${spec.boy.bottom}%`,
    width: `${spec.boy.w}%`,
    aspectRatio: BOY_RATIO[theme],
    backgroundImage: sprite(`boy-${theme}`),
    backgroundPositionX: `${boyFrame * 20}%`,
  };

  return (
    <>
      <span className={styles.tree} data-theme-life={theme} style={tree} />
      {Array.from({ length: spec.leaves }, (_, i) => {
        const kind = Math.floor(rand(i) * 6);
        const duration = 6 + rand(i + 10) * 4;
        const leaf: Vars = {
          left: `${spec.crown.x0 + rand(i + 20) * (spec.crown.x1 - spec.crown.x0)}%`,
          top: `${spec.crown.y0 + rand(i + 30) * (spec.crown.y1 - spec.crown.y0)}%`,
          width: `${spec.leafW * (kind === 0 || kind === 3 ? 0.6 : 1)}%`,
          aspectRatio: LEAF_RATIO[kind],
          backgroundImage: sprite(`leaf${kind}`),
          '--dx': `${spec.fall.dx0 + rand(i + 40) * (spec.fall.dx1 - spec.fall.dx0)}cqi`,
          '--dy': `${spec.fall.dy}cqi`,
          animationDuration: `${duration}s`,
          animationDelay: `${-rand(i + 50) * duration + i * 1.7}s`,
        };
        return <span key={i} className={styles.leaf} style={leaf} />;
      })}
      <span className={styles.boy} style={boy}>
        {theme === 'night' ? <span className={styles.bookGlow} /> : null}
      </span>
      {spec.grass.map((g, i) => (
        <span
          key={i}
          className={styles.grass}
          style={{
            [g.side]: `${g.offset}%`,
            width: `${g.w}%`,
            backgroundImage: sprite(`grass-${theme}`),
            animationDelay: `${-i * 1.1}s`,
          }}
        />
      ))}
    </>
  );
}

/* ---------- sky: birds by day, shooting stars by night ---------- */

const BIRDS = [
  { x: 0, y: 6, scale: 1, flap: 0 },
  { x: -34, y: -4, scale: 0.85, flap: -0.08 },
  { x: -60, y: 12, scale: 0.7, flap: -0.17 },
];

interface ShootingStar {
  id: number;
  x: number;
  y: number;
  duration: number;
}

function useShootingStar(running: boolean): ShootingStar | null {
  const [star, setStar] = useState<ShootingStar | null>(null);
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
          setStar({ id: ++id, x: between(55, 88), y: between(5, 30), duration });
          timer = window.setTimeout(
            () => {
              setStar(null);
              schedule();
            },
            duration * 1000 + 100,
          );
        },
        between(8000, 20_000),
      );
    };
    schedule();
    return () => window.clearTimeout(timer);
  }, [running]);
  return star;
}

export function SkyLife({ theme, running }: { theme: Theme; running: boolean }) {
  const star = useShootingStar(running && theme === 'night');

  if (theme === 'day') {
    return (
      <span className={styles.flock}>
        <span className={styles.arc}>
          {BIRDS.map((b, i) => (
            <span
              key={i}
              className={styles.bird}
              style={
                {
                  left: `${b.x}px`,
                  top: `${b.y}px`,
                  '--scale': b.scale,
                  backgroundImage: sprite('bird'),
                  animationDelay: `${b.flap}s`,
                } as Vars
              }
            />
          ))}
        </span>
      </span>
    );
  }

  return star ? (
    <span
      key={star.id}
      className={styles.shootingStar}
      style={{
        left: `${star.x}%`,
        top: `calc(var(--nav-height) + ${star.y}%)`,
        animationDuration: `${star.duration}s`,
      }}
    />
  ) : null;
}
