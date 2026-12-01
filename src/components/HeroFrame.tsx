import type { CSSVars } from '../lib/cssVars';

import {
  type Crop,
  FIREFLIES,
  FRAMES,
  STARS,
  TALL_MEDIA,
  type Theme,
  WIDE_MEDIA,
} from './heroFrames';
import { GroundLife } from './HeroLife';

import styles from './HeroScene.module.css';

const SMOKE_PUFFS = 5;
const SMOKE_SECONDS = 3.5;

function src(file: string, ext: 'avif' | 'webp'): string {
  return `./bg/${file}.${ext}`;
}

/** 1×1 transparent GIF: what a crop's <img> resolves to when its media query does not match. */
const EMPTY = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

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

interface HeroFrameProps {
  theme: Theme;
  crop: Crop;
  /** Mount the animated characters (current crop, after idle). */
  life: boolean;
  running: boolean;
  /** Reduced motion: no animation patches over the picture. */
  still: boolean;
}

export function HeroFrame({ theme, crop, life, running, still }: HeroFrameProps) {
  const spec = FRAMES[theme][crop];
  const ratio: CSSVars = { '--ratio': `${spec.width} / ${spec.height}` };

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
        const style: CSSVars = {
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
