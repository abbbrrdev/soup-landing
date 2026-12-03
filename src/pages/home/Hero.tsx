import { HeroScene } from '../../components/HeroScene';
import { PixelEdge } from '../../components/PixelEdge';
import type { Site } from '../../data/types';
import { hasAbout } from '../../lib/home/about';
import { useSkySentinel } from '../../lib/navOverSky';
import { summarizeStatuses } from '../../lib/status';

import { HeroTicker } from './HeroTicker';

import styles from './Hero.module.css';

interface HeroProps {
  site: Site;
}

/** First screen: who the company is (name + tagline), what it has (summary line + live project cards). */
export function Hero({ site }: HeroProps) {
  const { company, projects } = site;
  const summary = summarizeStatuses(projects);
  const sentinel = useSkySentinel<HTMLSpanElement>();

  return (
    <section className={styles.hero} aria-labelledby="page-title" data-reveal-skip>
      <HeroScene />

      <div className={styles.inner}>
        <div className={styles.copy}>
          <h1 id="page-title" tabIndex={-1} className={styles.title} data-intro-text>
            <span className={styles.name} dir="auto">
              {company.name}
            </span>
            {company.tagline ? (
              <span className={styles.tagline} dir="auto">
                {company.tagline}
              </span>
            ) : null}
          </h1>

          <ul className={styles.summary} aria-label="Projects by status" data-intro-text>
            {summary.map((part) => (
              <li key={part.key} data-key={part.key}>
                {part.key !== 'total' ? <span className={styles.dot} aria-hidden="true" /> : null}
                {part.text}
              </li>
            ))}
          </ul>

          {projects.length > 0 ? (
            <div className={styles.actions} data-intro-text>
              <a className={styles.primary} href="#projects">
                See every project <span aria-hidden="true">↓</span>
              </a>
              {hasAbout(company) ? (
                <a className={styles.secondary} href="#about">
                  About us
                </a>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      {/* Over the house roof, in the picture's coordinates (see HeroTicker.module.css). */}
      <HeroTicker projects={projects} />

      {/* The landscape dissolves into the page as the hero scrolls away. */}
      <PixelEdge fill="var(--color-bg)" className={styles.edge} scroll="leave" grain />
      <span ref={sentinel} className={styles.sentinel} aria-hidden="true" />
    </section>
  );
}
