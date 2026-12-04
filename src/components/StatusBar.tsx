import { useEffect, useRef, useState } from 'react';

import type { Site } from '../data/types';
import { companySlug } from '../lib/home/footer';
import { linkIcon } from '../lib/linkIcon';
import { kindLabel } from '../lib/linkKinds';
import { safeUrl } from '../lib/safeUrl';
import type { Route } from '../routing/routes';

import { LinkIcon } from './LinkIcon';

import styles from './StatusBar.module.css';

interface StatusBarProps {
  site: Site;
  route: Route;
}

const MAX_LINKS = 4;

/**
 * A thin terminal-style status line fixed to the bottom of wide screens:
 * "■ acme · 12 projects   ~/projects/x › <section in the middle of the
 * screen>", the company links on the right, and the reading progress as a
 * line along its top edge. Sticky after the footer (see the CSS), hidden near
 * the top of the page, below 1024px and in static mode, so it never floats
 * over the middle of a screenshot of the whole page.
 */
function StatusBar({ site, route }: StatusBarProps) {
  const { company, projects } = site;
  const progressRef = useRef<HTMLSpanElement>(null);
  const [section, setSection] = useState('');
  const [atTop, setAtTop] = useState(true);
  const path = route.name === 'project' ? `~/projects/${route.id}` : '~/';

  // Reading progress: a transform on scroll, no layout and no React render.
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const p = max > 0 ? Math.min(1, window.scrollY / max) : 0;
      if (progressRef.current) progressRef.current.style.transform = `scaleX(${p})`;
      setAtTop(window.scrollY < window.innerHeight / 2);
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
  }, [route]);

  // The section crossing the middle of the screen (its h2), followed as the page changes.
  useEffect(() => {
    setSection('');
    const main = document.getElementById('main');
    if (!main || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          setSection(entry.target.querySelector('h2')?.textContent?.trim() ?? '');
        }
      },
      { rootMargin: '-50% 0px -50% 0px' },
    );
    const watched = new Set<Element>();
    const scan = () => {
      main.querySelectorAll('section').forEach((s) => {
        if (watched.has(s) || s.parentElement?.closest('section')) return;
        watched.add(s);
        io.observe(s);
      });
    };
    scan();
    const mutations = new MutationObserver(scan);
    mutations.observe(main, { childList: true, subtree: true });
    return () => {
      io.disconnect();
      mutations.disconnect();
    };
  }, [route]);

  const links = company.links
    .map((link) => ({ link, href: safeUrl(link.url) }))
    .filter((l): l is { link: (typeof company.links)[number]; href: string } => Boolean(l.href))
    .slice(0, MAX_LINKS);
  const mailto = company.contactEmail ? safeUrl(`mailto:${company.contactEmail}`) : undefined;
  const count = projects.length;

  return (
    <aside
      className={styles.bar}
      aria-label="Page status"
      data-reveal-skip
      data-hidden={atTop || undefined}
    >
      <span ref={progressRef} className={styles.progress} aria-hidden="true" />
      <p className={styles.where}>
        <span className={styles.mark} aria-hidden="true" />
        <span className={styles.slug} dir="auto">
          {companySlug(company.name)}
        </span>
        <span className={styles.sep} aria-hidden="true">
          ·
        </span>
        <span>
          {count} {count === 1 ? 'project' : 'projects'}
        </span>
        <span className={styles.path} dir="ltr">
          {path}
        </span>
        {section ? (
          <>
            <span className={styles.sep} aria-hidden="true">
              ›
            </span>
            <span className={styles.section} dir="auto">
              {section}
            </span>
          </>
        ) : null}
      </p>
      {links.length > 0 || mailto ? (
        <ul className={styles.links}>
          {links.map(({ link, href }, i) => (
            <li key={i}>
              <a href={href} target="_blank" rel="noopener noreferrer" dir="auto">
                <LinkIcon name={linkIcon(href, link.kind) ?? 'link'} />
                <span className={styles.linkText}>{link.label ?? kindLabel(link.kind)}</span>
              </a>
            </li>
          ))}
          {mailto ? (
            <li>
              <a href={mailto} dir="auto">
                <LinkIcon name="mail" />
                <span className={styles.linkText}>{company.contactEmail}</span>
              </a>
            </li>
          ) : null}
        </ul>
      ) : null}
    </aside>
  );
}

export default StatusBar;
