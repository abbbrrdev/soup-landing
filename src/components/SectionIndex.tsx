import { useEffect, useRef, useState } from 'react';

import { focusSection } from '../lib/focusSection';
import type { Route } from '../routing/routes';

import styles from './SectionIndex.module.css';

interface SectionIndexProps {
  route: Route;
}

interface Entry {
  el: HTMLElement;
  label: string;
}

/** Hidden while at least this share of the hero / project header is on screen. */
const HERO_SHARE = 0.3;
/** Within this many px of the bottom the last entry is the active one. */
const END_SLACK = 4;

/**
 * "On this page": a thin numbered list on the left edge of wide screens, built
 * from the sections that are actually on the page (data-index), so a project
 * without key numbers simply has no "Key numbers" entry.
 *
 * - Out of the way while the hero (or project header) is mostly on screen.
 * - Active: the section under the middle of the screen; none above the first,
 *   the last one at the very end of the page.
 * - Dark over night scenes (data-tone="night"), light elsewhere.
 */
export default function SectionIndex({ route }: SectionIndexProps) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [active, setActive] = useState<HTMLElement | null>(null);
  const [overHero, setOverHero] = useState(true);
  const [night, setNight] = useState(false);
  const navRef = useRef<HTMLElement>(null);

  // Which sections there are (they may mount late: lazy chunks, filters).
  useEffect(() => {
    const main = document.getElementById('main');
    if (!main) return;
    const scan = () => {
      const found = [...main.querySelectorAll<HTMLElement>('[data-index]')].map((el) => ({
        el,
        label: el.dataset.index ?? '',
      }));
      setEntries((prev) =>
        prev.length === found.length && prev.every((p, i) => p.el === found[i]?.el) ? prev : found,
      );
    };
    scan();
    const mutations = new MutationObserver(scan);
    mutations.observe(main, { childList: true, subtree: true });
    return () => mutations.disconnect();
  }, [route]);

  // Hidden over the hero / project header.
  useEffect(() => {
    const top = document.querySelector<HTMLElement>('#main > [data-reveal-skip]');
    if (!top || typeof IntersectionObserver === 'undefined') {
      setOverHero(false);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return;
        const visible = entry.intersectionRect.height;
        const full = Math.min(entry.boundingClientRect.height, window.innerHeight);
        setOverHero(full > 0 && visible / full >= HERO_SHARE);
      },
      { threshold: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 1] },
    );
    io.observe(top);
    return () => io.disconnect();
  }, [route]);

  // Active entry and tone, from the section boxes on scroll (a handful of reads per frame).
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const doc = document.documentElement;
      const atEnd = window.scrollY + window.innerHeight >= doc.scrollHeight - END_SLACK;
      const middle = window.innerHeight / 2;
      let current: HTMLElement | null = null;
      if (atEnd) current = entries[entries.length - 1]?.el ?? null;
      else {
        for (const { el } of entries) {
          const r = el.getBoundingClientRect();
          if (r.top <= middle && r.bottom > middle) current = el;
        }
      }
      setActive(current);

      const nav = navRef.current?.getBoundingClientRect();
      let dark = false;
      if (nav) {
        document.querySelectorAll<HTMLElement>('#main [data-tone="night"]').forEach((scene) => {
          const r = scene.getBoundingClientRect();
          if (r.top < nav.bottom && r.bottom > nav.top) dark = true;
        });
      }
      setNight(dark);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      cancelAnimationFrame(frame);
    };
  }, [entries]);

  if (entries.length < 2) return null;

  const go = (el: HTMLElement) => {
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: smooth ? 'smooth' : 'instant', block: 'start' });
    focusSection(el);
  };

  return (
    <nav
      ref={navRef}
      className={styles.index}
      aria-label="On this page"
      aria-hidden={overHero || undefined}
      data-reveal-skip
      data-hidden={overHero || undefined}
      data-tone={night ? 'night' : undefined}
    >
      <ol>
        {entries.map(({ el, label }, i) => (
          <li key={`${label}-${i}`}>
            <button
              type="button"
              className={styles.item}
              aria-current={el === active ? 'true' : undefined}
              tabIndex={overHero ? -1 : undefined}
              onClick={() => go(el)}
              title={label}
            >
              <span className={styles.number}>{String(i + 1).padStart(2, '0')}</span>
              <span className={styles.label}>{label}</span>
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}
