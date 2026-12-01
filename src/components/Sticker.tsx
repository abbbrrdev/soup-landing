import { useState } from 'react';

import { useReducedMotion } from '../lib/useReducedMotion';

import styles from './Sticker.module.css';

const BASE = `${import.meta.env.BASE_URL}stickers/`;

/**
 * Safari cannot play VP9 with an alpha channel (the sticker would get a black
 * box), so it only ever gets the still frame.
 */
const canPlayAlphaWebm =
  typeof navigator !== 'undefined' &&
  !/^((?!chrome|chromium|android|crios|fxios|edg).)*safari/i.test(navigator.userAgent);

interface StickerProps {
  name: string;
  /** Rendered size in px (the source still is 160px, so up to 80 stays sharp on 2x screens). */
  size: number;
  /** When true the animated version plays (e.g. while its card is hovered or focused). */
  playing?: boolean;
  className?: string | undefined;
}

/**
 * Decorative sticker: a ~4 KB still WebP by default; the WebM animation is
 * only requested the first time it should play, and never under
 * prefers-reduced-motion or in Safari.
 */
export function Sticker({ name, size, playing = false, className }: StickerProps) {
  const reducedMotion = useReducedMotion();
  const animate = playing && canPlayAlphaWebm && !reducedMotion;
  // Once loaded, keep the <video> mounted so a second hover does not re-download it.
  const [loaded, setLoaded] = useState(false);
  if (animate && !loaded) setLoaded(true);

  return (
    <span
      className={className ? `${styles.sticker} ${className}` : styles.sticker}
      style={{ inlineSize: size, blockSize: size }}
      aria-hidden="true"
    >
      <img
        className={styles.still}
        src={`${BASE}${name}.webp`}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        decoding="async"
        data-hidden={animate || undefined}
      />
      {loaded ? (
        <video
          className={styles.video}
          src={`${BASE}${name}.webm`}
          width={size}
          height={size}
          muted
          playsInline
          loop
          autoPlay
          preload="none"
          data-hidden={!animate || undefined}
          ref={(node) => {
            if (!node) return;
            if (animate) void node.play().catch(() => undefined);
            else node.pause();
          }}
        />
      ) : null}
    </span>
  );
}
