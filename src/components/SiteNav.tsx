import type { MouseEvent } from 'react';
import { useEffect, useRef, useState } from 'react';

import type { Company } from '../data/types';
import { hasAbout } from '../lib/home/about';
import { useNavOverSky } from '../lib/navOverSky';
import { scrollToTop } from '../lib/scrollToTop';
import { homeHref } from '../routing/routes';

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
 * over the sky while the page is at the very top; as soon as it scrolls, the
 * sky's own content (title, status line, buttons) passes under the bar, so
 * the bar takes a frosted scrim in the sky's colour and the name and links
 * stay readable over it. Once that sky has scrolled up behind the bar, the
 * bar turns to glass. Its real height is written to
 * --nav-height so anchored sections and cards scroll to just below it
 * (see [id] in global.css).
 */
export function SiteNav({ company }: SiteNavProps) {
  const ref = useRef<HTMLElement>(null);
  // Fully transparent while a sky (hero, project header) is under the bar.
  const overSky = useNavOverSky();
  const tucked = useTuckedOnScrollDown();
  const scrolled = useScrolled();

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
    <header
      ref={ref}
      className={styles.bar}
      data-glass={overSky ? undefined : ''}
      data-scrim={overSky && scrolled ? '' : undefined}
      data-tucked={tucked && !overSky ? '' : undefined}
    >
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
          {hasAbout(company) ? (
            <>
              <span className={styles.divider} aria-hidden="true" />
              <a href="#about">About</a>
            </>
          ) : null}
        </nav>
        <ThemeToggle />
      </div>
    </header>
  );
}

/** True once the page is scrolled at all: content may be under the bar. */
function useScrolled(): boolean {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      setScrolled(window.scrollY > 0);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);
  return scrolled;
}

/** Scroll distance (px) down before the bar hides… */
const TUCK_SLACK = 8;
/** …and up before it comes back: larger, because the page itself nudges the
 * scroll position back by a few px when layout settles at the bottom. */
const SHOW_SLACK = 48;

/**
 * True while the reader scrolls down the page (past half a screen): the bar
 * tucks away, and comes back as soon as they scroll up. It also keeps a
 * screenshot of the whole page, taken after scrolling down, from showing the
 * bar in the middle of the page (a sticky bar is drawn where the viewport was).
 */
function useTuckedOnScrollDown(): boolean {
  const [tucked, setTucked] = useState(false);
  useEffect(() => {
    let last = window.scrollY;
    let travel = 0;
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = window.scrollY;
      const delta = y - last;
      last = y;
      travel = Math.sign(delta) === Math.sign(travel) ? travel + delta : delta;
      if (y < window.innerHeight / 2) setTucked(false);
      else if (travel > TUCK_SLACK) setTucked(true);
      else if (travel < -SHOW_SLACK) setTucked(false);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);
  return tucked;
}
