import { useEffect, useRef, useState } from 'react';

import type { Project } from '../../data/types';
import { THEME_SWITCHED } from '../../lib/fx/themeTransition';
import { navHeightPx } from '../../lib/navOverSky';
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
 *
 * Phones (< 768px) get their own, quieter version: up to three flat one-line
 * chips over the roof, tied to the chimney by a thread — with more than three
 * projects, two chips and a "+N more" chip to the catalogue. Static rather than
 * one rotating chip: at 360px every status is readable at once, nothing to wait
 * for, no motion on the first screen.
 */

/** Chips on a phone. */
const CHIPS = 3;

const VISIBLE = 3;
const STEP_MS = 2500;
/** How long a card takes to leave; then it is parked below the stack, unseen. */
const LEAVE_MS = 700;
/** The stack keeps at least this far from the right edge of the screen. */
const EDGE_PX = 24;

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
  const rootRef = useRef<HTMLDivElement>(null);

  const running = cycles && !hovered && !focused && !offScreen && !hidden;

  // After every theme switch the stack's 3D transform is set anew (an identity
  // translateZ that alternates): WebKit can drop the 3D layer while a View
  // Transition rebuilds the page and paint the cards flat until the transform
  // changes. Invisible everywhere else.
  useEffect(() => {
    let flip = false;
    const relayer = () => {
      flip = !flip;
      ref.current?.style.setProperty('--relayer', `translateZ(${flip ? 0.01 : 0}px)`);
    };
    window.addEventListener(THEME_SWITCHED, relayer);
    return () => window.removeEventListener(THEME_SWITCHED, relayer);
  }, []);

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

  // The stack stands on the roof but never past the right edge of the
  // screen: its drawn box (turned in 3D, so wider on the right than its
  // layout box) keeps EDGE_PX clear of it, on any width and in any engine.
  // The CSS already limits `left`; this corrects what the perspective adds.
  useEffect(() => {
    const root = rootRef.current;
    const stack = ref.current;
    if (!root || !stack) return;
    let frame = 0;
    let nudge = 0;
    const fit = () => {
      frame = 0;
      const r = stack.getBoundingClientRect();
      if (r.width === 0) return; // phones: the chips instead
      const limit = document.documentElement.clientWidth - EDGE_PX;
      // Push left when past the limit; give back what is no longer needed.
      const next = Math.min(0, Math.round(nudge - (r.right - limit)));
      if (Math.abs(next - nudge) < 1) return;
      nudge = next;
      root.style.setProperty('--nudge', `${nudge}px`);
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(fit);
    };
    fit();
    void document.fonts?.ready.then(schedule);
    window.addEventListener('resize', schedule);
    return () => {
      window.removeEventListener('resize', schedule);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  // Cards never pass under the sticky nav: one that reaches it fades out
  // (data-under-nav, see the CSS). The top card gets a card's height of margin,
  // since it rises that much when it leaves.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const nav = navHeightPx();
      // Room for the 180ms fade while a card is still sliding up.
      const limit = nav + 24;
      for (const item of Array.from(root.querySelectorAll<HTMLElement>('li'))) {
        const rect = item.getBoundingClientRect();
        const rise = item.dataset.slot === '0' ? rect.height : 0;
        if (rect.top - rise < limit) item.setAttribute('data-under-nav', '');
        else item.removeAttribute('data-under-nav');
      }
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(measure);
    };
    measure();
    // The slots just moved: the cards slide for LEAVE_MS, so follow them every
    // frame until they settle (a card rising into the top row may reach the nav).
    const until = performance.now() + LEAVE_MS + 100;
    let follow = 0;
    const track = (now: number) => {
      measure();
      follow = now < until ? window.requestAnimationFrame(track) : 0;
    };
    follow = window.requestAnimationFrame(track);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (frame) window.cancelAnimationFrame(frame);
      if (follow) window.cancelAnimationFrame(follow);
    };
    // `start`: the slots moved, so the top card changed.
  }, [start, count]);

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
  const chips = count > CHIPS ? projects.slice(0, CHIPS - 1) : projects;
  const chipsMore = count - chips.length;

  return (
    <div className={styles.ticker} ref={rootRef} data-offscreen={offScreen ? '' : undefined}>
      {/* Phones: flat chips over the roof, a thread down to the chimney. */}
      <ul className={styles.chips} aria-label="Projects at a glance">
        {chips.map((project) => {
          const status = isKnownStatus(project.status) ? project.status : 'other';
          return (
            <li key={project.id} className={styles.chipItem} data-slot="chip">
              <a
                className={styles.chip}
                href={`#${projectAnchorId(project.id)}`}
                data-status={status}
                title={[project.name, statusWords(project.status), project.statusNote]
                  .filter(Boolean)
                  .join(' · ')}
              >
                <span className={styles.dot} aria-hidden="true" />
                <span className={styles.chipStatus} dir="auto">
                  {statusWords(project.status)}
                </span>
                <span className={styles.chipSep} aria-hidden="true">
                  ·
                </span>
                <span className={styles.chipName} dir="auto">
                  {project.name}
                </span>
              </a>
            </li>
          );
        })}
        {chipsMore > 0 ? (
          <li className={styles.chipItem} data-slot="chip">
            <a className={`${styles.chip} ${styles.chipMore}`} href="#projects">
              +{chipsMore} more
            </a>
          </li>
        ) : null}
      </ul>
      <span className={styles.thread} aria-hidden="true" />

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
          const to = e.relatedTarget;
          if (!(to instanceof Node && e.currentTarget.contains(to))) setFocused(false);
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
