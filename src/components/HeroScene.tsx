import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { useIsDark } from '../lib/useTheme';
import { useAfterIdle } from '../lib/useAfterIdle';
import { useMediaQuery } from '../lib/useMediaQuery';
import { useReducedMotion } from '../lib/useReducedMotion';
import { themeViewTransitionRunning } from '../lib/fx/themeTransition';
import { GroundLife, SkyLife } from './HeroLife';
import styles from './HeroScene.module.css';

/**
 * Hero background: a generated pixel landscape (day / night, landscape and
 * portrait crops) with CSS-only life on top — drifting cloud sprites, chimney
 * smoke and, at night, stars, a glowing window, server LEDs and fireflies.
 * The tree, the boy, grass, leaves, birds and shooting stars are in HeroLife.
 *
 * All overlay positions are percentages of the picture, measured on the source
 * art, so they stay glued to it at any width. Purely decorative: aria-hidden.
 */

type Theme = 'day' | 'night';
type Crop = 'wide' | 'tall';

interface Cloud {
  file: string;
  /** left / top / width in % of the picture */
  x: number;
  y: number;
  w: number;
}

interface Point {
  x: number;
  y: number;
}

interface Box extends Point {
  w: number;
  h: number;
}

interface FrameSpec {
  width: number;
  height: number;
  clouds: Cloud[];
  chimney: Point;
  window?: Box;
  lamp?: Point;
  leds?: Point[];
}

const FRAMES: Record<Theme, Record<Crop, FrameSpec>> = {
  day: {
    wide: {
      width: 1672,
      height: 941,
      clouds: [
        { file: 'day-16x9-cloud0', x: 83.7, y: 32.6, w: 13.9 },
        { file: 'day-16x9-cloud1', x: 65.6, y: 28.6, w: 27.3 },
        { file: 'day-16x9-cloud2', x: 1.4, y: 32.8, w: 15.7 },
      ],
      chimney: { x: 91.8, y: 53.5 },
    },
    tall: {
      width: 941,
      height: 1672,
      clouds: [
        { file: 'day-9x16-cloud0', x: 70.8, y: 12.1, w: 24.8 },
        { file: 'day-9x16-cloud1', x: 4.3, y: 34.6, w: 26.1 },
        { file: 'day-9x16-cloud2', x: 52, y: 53.5, w: 43.5 },
      ],
      chimney: { x: 89.0, y: 72.8 },
    },
  },
  night: {
    wide: {
      width: 1672,
      height: 941,
      clouds: [
        { file: 'night-16x9-cloud1', x: 84.6, y: 33.2, w: 12.7 },
        { file: 'night-16x9-cloud2', x: 66.1, y: 29.8, w: 23.4 },
        { file: 'night-16x9-cloud3', x: 1.7, y: 34.6, w: 14.2 },
      ],
      chimney: { x: 91.8, y: 53.5 },
      window: { x: 76.9, y: 64.3, w: 11.3, h: 10 },
      leds: [
        { x: 85.2, y: 69.2 },
        { x: 86.9, y: 71.0 },
        { x: 85.6, y: 72.8 },
      ],
    },
    tall: {
      width: 941,
      height: 1672,
      clouds: [
        { file: 'night-9x16-cloud0', x: 69.8, y: 7.4, w: 7.8 },
        { file: 'night-9x16-cloud1', x: 7.5, y: 23.2, w: 11.2 },
      ],
      chimney: { x: 88.8, y: 72.7 },
      window: { x: 67.9, y: 77.8, w: 16, h: 5.2 },
      lamp: { x: 87.4, y: 79.4 },
      leds: [
        { x: 79.2, y: 80.5 },
        { x: 80.9, y: 81.4 },
        { x: 79.6, y: 82.2 },
      ],
    },
  },
};

/** Deterministic pseudo-random in [0, 1) so the sky is the same on every load. */
function rand(i: number): number {
  const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

const STARS = Array.from({ length: 10 }, (_, i) => ({
  x: 4 + rand(i) * 92,
  y: 4 + rand(i + 50) * 40,
  delay: -rand(i + 100) * 4,
  big: rand(i + 150) > 0.6,
}));

const FIREFLIES = Array.from({ length: 7 }, (_, i) => ({
  x: 5 + rand(i + 200) * 85,
  y: 86 + rand(i + 250) * 10,
  delay: -rand(i + 300) * 9,
  duration: 7 + rand(i + 350) * 5,
}));

const SMOKE_PUFFS = 5;
const SMOKE_SECONDS = 3.5;
const CROSSFADE_MS = 400;

type Vars = CSSProperties & Record<`--${string}`, string | number>;

function src(file: string, ext: 'avif' | 'webp'): string {
  return `./bg/${file}.${ext}`;
}

/** 1×1 transparent GIF: what a crop's <img> resolves to when its media query does not match. */
const EMPTY = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

const TALL_MEDIA = '(max-width: 1023px)';
const WIDE_MEDIA = '(min-width: 1024px)';

function FramePicture({ theme, crop }: { theme: Theme; crop: Crop }) {
  const spec = FRAMES[theme][crop];
  const base = `${theme}-${crop === 'wide' ? '16x9' : '9x16'}`;
  const small = crop === 'wide' ? `${base}-1024` : `${base}-600`;
  const smallW = crop === 'wide' ? 1024 : 600;
  const media = crop === 'wide' ? WIDE_MEDIA : TALL_MEDIA;
  const set = (ext: 'avif' | 'webp') =>
    `${src(small, ext)} ${smallW}w, ${src(base, ext)} ${spec.width}w`;

  return (
    <picture>
      <source media={media} type="image/avif" srcSet={set('avif')} sizes="100vw" />
      <source media={media} type="image/webp" srcSet={set('webp')} sizes="100vw" />
      <img
        className={styles.picture}
        src={EMPTY}
        alt=""
        width={spec.width}
        height={spec.height}
        decoding="async"
        // React 18 does not know the camelCase prop; the lowercase attribute is passed through.
        {...{ fetchpriority: 'high' }}
      />
    </picture>
  );
}

interface FrameProps {
  theme: Theme;
  crop: Crop;
  /** Mount the animated characters (current crop, after idle). */
  life: boolean;
  running: boolean;
  /** Reduced motion: no animation patches over the picture. */
  still: boolean;
}

function Frame({ theme, crop, life, running, still }: FrameProps) {
  const spec = FRAMES[theme][crop];
  const ratio: Vars = { '--ratio': `${spec.width} / ${spec.height}` };

  return (
    <div className={styles.frame} data-crop={crop} style={ratio}>
      <FramePicture theme={theme} crop={crop} />

      {theme === 'night'
        ? STARS.map((s, i) => (
            <span
              key={`s${i}`}
              className={styles.star}
              data-big={s.big || undefined}
              style={{ left: `${s.x}%`, top: `${s.y}%`, animationDelay: `${s.delay}s` }}
            />
          ))
        : null}

      {spec.clouds.map((c, i) => {
        // The track spans the picture; the cloud starts at its painted spot and
        // drifts right, leaving one edge and coming back in at the other.
        const duration = 70 + i * 20 + (20 - Math.min(20, c.w)) * 1.5;
        const style: Vars = {
          top: `${c.y}%`,
          '--from': `${-(c.x + c.w)}%`,
          '--to': `${100 - c.x}%`,
          animationDuration: `${duration}s`,
          animationDelay: `${(-duration * (c.x + c.w)) / (100 + c.w)}s`,
        };
        return (
          <span key={c.file} className={styles.cloudTrack} style={style}>
            {/* lazy: the hidden crop's clouds (display: none) are never fetched */}
            <img
              className={styles.cloud}
              src={src(c.file, 'webp')}
              alt=""
              decoding="async"
              loading="lazy"
              style={{ left: `${c.x}%`, width: `${c.w}%` }}
            />
          </span>
        );
      })}

      {spec.window ? (
        <span
          className={styles.glow}
          style={{
            left: `${spec.window.x}%`,
            top: `${spec.window.y}%`,
            width: `${spec.window.w}%`,
            height: `${spec.window.h}%`,
          }}
        />
      ) : null}
      {spec.lamp ? (
        <span className={styles.lamp} style={{ left: `${spec.lamp.x}%`, top: `${spec.lamp.y}%` }} />
      ) : null}
      {spec.leds?.map((p, i) => (
        <span
          key={`l${i}`}
          className={styles.led}
          data-tone={i % 2 ? 'blue' : 'green'}
          style={{ left: `${p.x}%`, top: `${p.y}%`, animationDelay: `${-i * 0.7}s` }}
        />
      ))}

      <span
        className={styles.smoke}
        style={{ left: `${spec.chimney.x}%`, top: `${spec.chimney.y}%` }}
      >
        {Array.from({ length: SMOKE_PUFFS }, (_, i) => (
          <span
            key={i}
            className={styles.puff}
            style={{ animationDelay: `${-(SMOKE_SECONDS / SMOKE_PUFFS) * i}s` }}
          />
        ))}
      </span>

      {theme === 'night'
        ? FIREFLIES.map((f, i) => (
            <span
              key={`f${i}`}
              className={styles.firefly}
              style={{
                left: `${f.x}%`,
                top: `${f.y}%`,
                animationDelay: `${f.delay}s`,
                animationDuration: `${f.duration}s`,
              }}
            />
          ))
        : null}

      {life ? <GroundLife theme={theme} crop={crop} running={running} still={still} /> : null}
    </div>
  );
}

interface Layer {
  theme: Theme;
  /** Fading in on top of the previous theme's layer. */
  entering: boolean;
}

export function HeroScene() {
  const theme: Theme = useIsDark() ? 'night' : 'day';
  const [layers, setLayers] = useState<Layer[]>(() => [{ theme, entering: false }]);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [offScreen, setOffScreen] = useState(false);
  const [hidden, setHidden] = useState(() => document.hidden);
  const ready = useAfterIdle();
  const tall = useMediaQuery(TALL_MEDIA);
  const reduced = useReducedMotion();
  const paused = offScreen || hidden;
  const running = ready && !paused && !reduced;

  // Theme switch: the new scene goes on top in a layout effect — synchronous
  // inside the switch's flushSync, so it is in place before a View Transition
  // animates — fades in unless the transition already animates it, then the
  // old one is dropped. (Not a state update during render: that loses
  // useSyncExternalStore's snapshot and the scene stops following the theme.)
  useLayoutEffect(() => {
    setLayers((current) => {
      const top = current[current.length - 1];
      if (top?.theme === theme) return current;
      const entering = !themeViewTransitionRunning();
      return [...current.filter((l) => l.theme !== theme), { theme, entering }];
    });
  }, [theme]);

  useEffect(() => {
    if (layers.length < 2 && !layers.some((l) => l.entering)) return;
    const timer = window.setTimeout(() => {
      setLayers((current) =>
        current.filter((l) => l.theme === theme).map((l) => ({ ...l, entering: false })),
      );
    }, CROSSFADE_MS + 50);
    return () => window.clearTimeout(timer);
  }, [theme, layers]);

  // Pause every animation while the hero is off screen or the tab is hidden.
  useEffect(() => {
    const onVisibility = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    const node = rootRef.current;
    let observer: IntersectionObserver | undefined;
    if (node && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(([entry]) => setOffScreen(!entry?.isIntersecting));
      observer.observe(node);
    }
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      observer?.disconnect();
    };
  }, []);

  return (
    <div
      ref={rootRef}
      className={styles.scene}
      data-paused={paused || undefined}
      aria-hidden="true"
    >
      {layers.map((layer) => (
        <div
          key={layer.theme}
          className={styles.layer}
          data-theme-scene={layer.theme}
          data-entering={layer.entering || undefined}
        >
          <Frame
            theme={layer.theme}
            crop="wide"
            life={ready && !tall}
            running={running}
            still={reduced}
          />
          <Frame
            theme={layer.theme}
            crop="tall"
            life={ready && tall}
            running={running}
            still={reduced}
          />
          {ready ? <SkyLife theme={layer.theme} running={running} /> : null}
        </div>
      ))}
    </div>
  );
}
