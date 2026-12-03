import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

import { type DotNameLayout, layoutName } from '../../lib/fx/dotNameLayout';
import { useLiteMode } from '../../lib/fx/liteMode';
import { useStaticMode } from '../../lib/fx/staticMode';
import { useLoadWhenNear } from '../../lib/useLoadWhenNear';
import { useReducedMotion } from '../../lib/useReducedMotion';
import { useIsDark } from '../../lib/useTheme';

import styles from './DotName.module.css';

interface DotNameProps {
  name: string;
}

const PAD = 24;
/** The name never gets taller than this (px per line). */
const MAX_SIZE = 260;

/**
 * The company name, very large, in dots, just before the footer. The block's
 * height is computed before the first paint (no layout shift); the dots
 * themselves are a separate chunk (lib/fx/dotField), fetched when the block
 * is near. Decorative: the name is in the footer as text.
 */
export function DotName({ name }: DotNameProps) {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [layout, setLayout] = useState<(DotNameLayout & { width: number }) | undefined>(undefined);
  const [nearRef, near] = useLoadWhenNear<HTMLDivElement>();
  // Until the canvas has drawn, the name is shown in CSS dots (see .ghost): a
  // screenshot taken before the block was ever near never gets an empty box.
  const [drawn, setDrawn] = useState(false);
  const reduced = useReducedMotion();
  const staticMode = useStaticMode();
  // Lite mode: the CSS dots stay; the canvas (and its chunk) is never started.
  const lite = useLiteMode();
  const dark = useIsDark();
  const setBox = useCallback(
    (el: HTMLDivElement | null) => {
      boxRef.current = el;
      nearRef(el);
    },
    [nearRef],
  );

  // Layout before paint, again on resize and once the web font is in.
  useLayoutEffect(() => {
    const box = boxRef.current;
    const canvas = canvasRef.current;
    if (!box || !canvas) return;
    const measureCtx = document.createElement('canvas').getContext('2d');
    const family = getComputedStyle(box).fontFamily;
    const run = () => {
      // The canvas spans the content box (the box itself has side padding).
      const width = canvas.clientWidth;
      if (!measureCtx || width === 0) return;
      const fitted = layoutName(
        name,
        width,
        (text, size) => {
          measureCtx.font = `700 ${size}px ${family}`;
          return measureCtx.measureText(text).width;
        },
        Math.min(MAX_SIZE, width * 0.3),
      );
      const next = { ...fitted, width };
      // Same width and text box: keep the old object, so the dots are not restarted for nothing.
      setLayout((prev) =>
        prev &&
        prev.width === width &&
        prev.fontSize === next.fontSize &&
        prev.lines.join('\n') === next.lines.join('\n')
          ? prev
          : next,
      );
    };
    run();
    const resize = new ResizeObserver(run);
    resize.observe(canvas);
    document.fonts?.ready.then(run).catch(() => undefined);
    return () => resize.disconnect();
  }, [name]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const box = boxRef.current;
    if (!near || !layout || !canvas || !box || lite) return;
    let stop: (() => void) | undefined;
    let cancelled = false;
    const style = getComputedStyle(box);
    import('../../lib/fx/dotField')
      .then(({ startDotField }) => {
        if (cancelled) return;
        stop = startDotField(canvas, {
          layout,
          fontFamily: style.fontFamily,
          pad: PAD,
          colors: [
            style.getPropertyValue('--dot-top').trim() || '#b4491f',
            style.getPropertyValue('--dot-bottom').trim() || '#d99a16',
          ],
          still: reduced || staticMode,
        });
        setDrawn(true);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      stop?.();
    };
  }, [near, layout, reduced, staticMode, dark, lite]);

  return (
    <div ref={setBox} className={styles.box} data-dot-name="" aria-hidden="true">
      {layout && !drawn ? (
        <div
          className={styles.ghost}
          style={{
            fontSize: layout.fontSize,
            lineHeight: `${layout.lineHeight}px`,
            paddingBlock: PAD,
          }}
        >
          {layout.lines.map((line, i) => (
            <span key={i} dir="auto">
              {line}
            </span>
          ))}
        </div>
      ) : null}
      <canvas
        ref={canvasRef}
        className={styles.canvas}
        style={{
          blockSize: layout ? layout.height + PAD * 2 : undefined,
          visibility: drawn ? undefined : 'hidden',
        }}
      />
    </div>
  );
}
