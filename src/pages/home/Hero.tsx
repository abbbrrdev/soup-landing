import type { Site } from '../../data/types';
import { summarizeStatuses } from '../../lib/status';
import { HeroScene } from '../../components/HeroScene';
import { PixelDivider } from '../../components/PixelDivider';
import { ProjectMap } from './ProjectMap';
import styles from './Hero.module.css';

interface HeroProps {
  site: Site;
}

/** First screen: who the company is (name + tagline), what it has (summary line + map). */
export function Hero({ site }: HeroProps) {
  const { company, projects } = site;
  const summary = summarizeStatuses(projects);

  return (
    <section className={styles.hero} aria-labelledby="page-title">
      <HeroScene />

      <div className={styles.inner}>
        <div className={styles.copy}>
          <h1 id="page-title" tabIndex={-1} className={styles.title}>
            <span className={styles.name} dir="auto">
              {company.name}
            </span>
            {company.tagline ? (
              <span className={styles.tagline} dir="auto">
                {company.tagline}
              </span>
            ) : null}
          </h1>

          <ul className={styles.summary} aria-label="Projects by status">
            {summary.map((part) => (
              <li key={part.key} data-key={part.key}>
                {part.key !== 'total' ? <span className={styles.dot} aria-hidden="true" /> : null}
                {part.text}
              </li>
            ))}
          </ul>

          {projects.length > 0 ? (
            <div className={styles.actions}>
              <a className={styles.primary} href="#projects">
                See every project <span aria-hidden="true">↓</span>
              </a>
              <a className={styles.secondary} href="#about">
                About us
              </a>
            </div>
          ) : null}
        </div>

        <div className={styles.visual}>
          <ProjectMap company={company} projects={projects} />
        </div>
      </div>

      <PixelDivider fill="var(--color-bg)" className={styles.edge} immediate />
    </section>
  );
}
