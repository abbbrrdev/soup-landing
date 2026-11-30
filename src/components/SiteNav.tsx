import { useEffect, useRef } from 'react';
import type { Company } from '../data/types';
import type { MouseEvent } from 'react';
import { homeHref } from '../routing/routes';
import { scrollToTop } from '../lib/scrollToTop';
import { useNavOverSky } from '../lib/navOverSky';
import { ThemeToggle } from './ThemeToggle';
import styles from './SiteNav.module.css';

/** Already on the home page: the brand link just scrolls up instead of being a no-op. */
function onBrandClick(event: MouseEvent<HTMLAnchorElement>) {
  const hash = window.location.hash;
  if (hash === '' || hash === '#' || hash === homeHref) {
    event.preventDefault();
    scrollToTop();
  }
}

interface SiteNavProps {
  company: Company;
}

/**
 * Sticky bar over the hero: the company name on the left, a glass pill of
 * section links and a glass theme button on the right. Fully transparent
 * while the hero (or a project header) is under it; once that sky has
 * scrolled up behind the bar, the bar turns to glass. Its real height is written to
 * --nav-height so anchored sections and cards scroll to just below it
 * (see [id] in global.css).
 */
export function SiteNav({ company }: SiteNavProps) {
  const ref = useRef<HTMLElement>(null);
  // Fully transparent while a sky (hero, project header) is under the bar.
  const overSky = useNavOverSky();

  useEffect(() => {
    const node = ref.current;
    if (!node || typeof ResizeObserver === 'undefined') return;
    const root = document.documentElement;
    const observer = new ResizeObserver(() => {
      root.style.setProperty('--nav-height', `${node.offsetHeight}px`);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <header ref={ref} className={styles.bar} data-glass={overSky ? undefined : ''}>
      <div className={styles.inner}>
        <a className={styles.brand} href={homeHref} title={company.name} onClick={onBrandClick}>
          <span className={styles.mark} aria-hidden="true" />
          <span className={styles.name} dir="auto">
            {company.name}
          </span>
        </a>
        <nav aria-label="Sections" className={`${styles.nav} glass`}>
          {/* From a project page these lead back to the home page, to that section. */}
          <a href="#projects">Projects</a>
          <span className={styles.divider} aria-hidden="true" />
          <a href="#about">About</a>
        </nav>
        <ThemeToggle />
      </div>
    </header>
  );
}
