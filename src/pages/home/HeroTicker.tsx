import { useEffect, useRef, useState } from 'react';
import type { Project } from '../../data/types';
import { isKnownStatus } from '../../lib/status';
import { useReducedMotion } from '../../lib/useReducedMotion';
import { projectAnchorId } from '../../routing/routes';
import styles from './HeroTicker.module.css';

/**
 * "Projects at a glance": small dark-glass cards rising from the house roof,
 * one per real project, like tasks the workshop is running. Three are
 * visible; with more projects the stack cycles through all of them: a new card
 * appears at the roof, the others move up one row, the top one floats up a
 * little and fades. Hover or focus pauses it; reduced motion shows the first
 * three and a link to the rest. The full list is the projects section below.
 */

const VISIBLE = 3;
const STEP_MS = 2500;
/** How long a card takes to leave; then it is parked below the stack, unseen. */
const LEAVE_MS = 700;

const STATUS_WORDS: Record<string, string> = {
  released: 'Ready to use',
  beta: 'In beta',
  in_development: 'In development',
  archived: 'Archived',
};

function statusWords(status: string): string {
  return STATUS_WORDS[status] ?? status;
}

interface HeroTickerProps {
  /** Already in home order: featured, then released → beta → in development → archived → other. */
  projects: Project[];
}

export function HeroTicker({ projects }: HeroTickerProps) {
  const reduced = useReducedMotion();
  const count = projects.length;
  const cycles = count > VISIBLE && !reduced;

  const [start, setStart] = useState(0);
  const [settled, setSettled] = useState(true);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [offScreen, setOffScreen] = useState(false);
  const [hidden, setHidden] = useState(() => document.hidden);
  const ref = useRef<HTMLUListElement>(null);

  const running = cycles && !hovered && !focused && !offScreen && !hidden;

  useEffect(() => {
    const onVisibility = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    const node = ref.current;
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

  useEffect(() => {
    if (!running) return;
    let settleTimer = 0;
    const timer = window.setInterval(() => {
      setSettled(false);
      setStart((s) => (s + 1) % count);
      settleTimer = window.setTimeout(() => setSettled(true), LEAVE_MS);
    }, STEP_MS);
    return () => {
      window.clearInterval(timer);
      window.clearTimeout(settleTimer);
    };
  }, [running, count]);

  if (count === 0) return null;

  const shown = cycles ? projects : projects.slice(0, VISIBLE);
  const more = count - VISIBLE;

  return (
    <div className={styles.ticker}>
      <ul
        ref={ref}
        className={styles.stack}
        aria-label="Projects at a glance"
        aria-live="off"
        data-count={Math.min(count, VISIBLE)}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocus={() => setFocused(true)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false);
        }}
      >
        {shown.map((project, i) => {
          // Slot 0 is the top card; slots ≥ VISIBLE wait below, out of sight.
          const slot = cycles ? (i - start + count) % count : i;
          const leaving = cycles && slot === count - 1;
          const state = slot < VISIBLE ? 'shown' : leaving && !settled ? 'leaving' : 'parked';
          const status = isKnownStatus(project.status) ? project.status : 'other';
          return (
            <li
              key={project.id}
              className={styles.item}
              data-state={state}
              data-slot={Math.min(slot, VISIBLE)}
              {...(state === 'shown' ? {} : { inert: '', 'aria-hidden': true })}
            >
              <a
                className={styles.card}
                href={`#${projectAnchorId(project.id)}`}
                data-status={status}
                title={[project.name, statusWords(project.status), project.statusNote]
                  .filter(Boolean)
                  .join(' · ')}
              >
                <span className={styles.dot} aria-hidden="true" />
                <span className={styles.status} dir="auto">
                  {statusWords(project.status)}
                </span>
                <span className={styles.name} dir="auto">
                  {project.name}
                </span>
                {/* The note does not fit the one-line card: kept for screen readers and the title. */}
                {project.statusNote ? (
                  <span className="visuallyHidden">
                    {', '}
                    {project.statusNote}
                  </span>
                ) : null}
              </a>
            </li>
          );
        })}
      </ul>
      {!cycles && more > 0 ? (
        <a className={styles.more} href="#projects">
          +{more} more
        </a>
      ) : null}
    </div>
  );
}
