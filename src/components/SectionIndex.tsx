import { useEffect, useState } from 'react';
import type { Route } from '../routing/routes';
import styles from './SectionIndex.module.css';

interface SectionIndexProps {
  route: Route;
}

interface Entry {
  el: HTMLElement;
  label: string;
}

/**
 * "On this page": a thin numbered list on the left edge of wide screens, built
 * from the sections that are actually on the page (data-index), so a project
 * without key numbers simply has no "Key numbers" entry. The section in the
 * middle of the screen is lit; a click scrolls to it.
 */
export default function SectionIndex({ route }: SectionIndexProps) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [active, setActive] = useState<HTMLElement | null>(null);

  useEffect(() => {
    const main = document.getElementById('main');
    if (!main) return;
    const io = new IntersectionObserver(
      (list) => {
        for (const entry of list) if (entry.isIntersecting) setActive(entry.target as HTMLElement);
      },
      { rootMargin: '-50% 0px -50% 0px' },
    );
    const scan = () => {
      const found = [...main.querySelectorAll<HTMLElement>('[data-index]')].map((el) => ({
        el,
        label: el.dataset.index ?? '',
      }));
      setEntries((prev) =>
        prev.length === found.length && prev.every((p, i) => p.el === found[i]?.el) ? prev : found,
      );
      io.disconnect();
      found.forEach((f) => io.observe(f.el));
    };
    scan();
    const mutations = new MutationObserver(scan);
    mutations.observe(main, { childList: true, subtree: true });
    return () => {
      io.disconnect();
      mutations.disconnect();
    };
  }, [route]);

  if (entries.length < 2) return null;

  const go = (el: HTMLElement) => {
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
  };

  return (
    <nav className={styles.index} aria-label="On this page" data-reveal-skip>
      <ol>
        {entries.map(({ el, label }, i) => (
          <li key={`${label}-${i}`}>
            <button
              type="button"
              className={styles.item}
              aria-current={el === active ? 'true' : undefined}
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
