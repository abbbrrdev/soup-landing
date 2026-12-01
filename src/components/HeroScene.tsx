import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import { themeViewTransitionRunning } from '../lib/fx/themeTransition';
import { useAfterIdle } from '../lib/useAfterIdle';
import { useMediaQuery } from '../lib/useMediaQuery';
import { useReducedMotion } from '../lib/useReducedMotion';
import { useIsDark } from '../lib/useTheme';

import { HeroFrame } from './HeroFrame';
import { TALL_MEDIA, type Theme } from './heroFrames';
import { SkyLife } from './HeroLife';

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

/** Matches the layer fade in HeroScene.module.css. */
const CROSSFADE_MS = 400;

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
          <HeroFrame
            theme={layer.theme}
            crop="wide"
            life={ready && !tall}
            running={running}
            still={reduced}
          />
          <HeroFrame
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
