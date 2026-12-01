import { forwardRef, useEffect, useRef, useState, type CSSProperties } from 'react';
import type { Project } from '../../data/types';
import { tagRibbon, type RibbonTag } from '../../lib/homeModel';
import { isKnownStatus } from '../../lib/status';
import { useFxOff } from '../../lib/fx/fxOff';
import { useReducedMotion } from '../../lib/useReducedMotion';
import { ScrambleLabel } from '../../components/ScrambleLabel';
import { SafeText } from '../../components/SafeText';
import styles from './TagRibbon.module.css';

interface TagRibbonProps {
  projects: Project[];
}

/** With fewer tags a moving ribbon looks empty: a still row instead. */
const MIN_MOVING = 4;
/** Ribbon speed, px per second. */
const SPEED = 40;

/**
 * "Built around": every tag of every project, most used first, each with a
 * pixel square in the colour of the status it usually goes with. A slow
 * endless ribbon (paused on hover, off screen and under reduced motion,
 * where it wraps into rows instead). Left out when no project has tags.
 */
export function TagRibbon({ projects }: TagRibbonProps) {
  const tags = tagRibbon(projects);
  const reduced = useReducedMotion();
  const fxOff = useFxOff();
  const moving = tags.length >= MIN_MOVING && !reduced && !fxOff;
  const trackRef = useRef<HTMLUListElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const [duration, setDuration] = useState(60);
  const [offScreen, setOffScreen] = useState(false);

  useEffect(() => {
    const track = trackRef.current;
    const box = boxRef.current;
    if (!moving || !track || !box) return;
    const resize = new ResizeObserver(() => setDuration(Math.max(10, track.scrollWidth / SPEED)));
    resize.observe(track);
    const io = new IntersectionObserver(([entry]) => setOffScreen(!entry?.isIntersecting));
    io.observe(box);
    return () => {
      resize.disconnect();
      io.disconnect();
    };
  }, [moving]);

  if (tags.length === 0) return null;

  return (
    <section className={styles.section} aria-labelledby="ribbon-title">
      <h2 id="ribbon-title" className="visuallyHidden">
        Built around
      </h2>
      <ScrambleLabel className={styles.eyebrow} text="Built around" />
      <div
        ref={boxRef}
        className={styles.box}
        data-moving={moving || undefined}
        data-paused={offScreen || undefined}
        style={{ '--duration': `${duration}s` } as CSSProperties}
      >
        <div className={styles.lane}>
          <TagList ref={trackRef} tags={tags} />
          {moving ? <TagList tags={tags} hidden /> : null}
        </div>
      </div>
    </section>
  );
}

interface TagListProps {
  tags: RibbonTag[];
  /** The second copy that makes the loop seamless: not read out, not focusable. */
  hidden?: boolean;
}

const TagList = forwardRef<HTMLUListElement, TagListProps>(function TagList({ tags, hidden }, ref) {
  return (
    <ul ref={ref} className={styles.track} aria-hidden={hidden || undefined}>
      {tags.map(({ tag, status }) => (
        <li key={tag} className={styles.tag}>
          <span
            className={styles.dot}
            data-status={isKnownStatus(status) ? status : 'other'}
            aria-hidden="true"
          />
          <SafeText>{tag}</SafeText>
        </li>
      ))}
    </ul>
  );
});
