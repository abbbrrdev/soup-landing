import { SafeText } from '../../components/SafeText';
import { StatusBadge } from '../../components/StatusBadge';
import type { Project } from '../../data/types';
import { groupAnchorId } from '../../lib/groupProjects';
import { projectHref } from '../../routing/routes';

import { SectionHead } from './SectionHead';

import styles from './ComingNext.module.css';

interface ComingNextProps {
  projects: Project[];
}

/** The status these cards are about (the same normalized value as the badge). */
const STATUS = 'in_development';
const MAX_CARDS = 3;

/**
 * "Coming next": small cards for the projects still in development — badge,
 * name, tagline, status note, "Explore →". At most three; the rest are one
 * link away, in their group of the catalogue. No such projects, no block.
 */
export function ComingNext({ projects }: ComingNextProps) {
  const upcoming = projects.filter((p) => p.status === STATUS);
  if (upcoming.length === 0) return null;
  const shown = upcoming.slice(0, MAX_CARDS);
  const more = upcoming.length - shown.length;

  return (
    <section className={styles.section} aria-labelledby="next-title" data-index="Coming next">
      <SectionHead
        eyebrow="Coming next"
        id="next-title"
        title="On the way."
        muted="Not ready yet; here is where each one stands."
      />
      <ul className={styles.cards}>
        {shown.map((project) => (
          <li key={project.id} className={styles.card} data-reveal="card">
            <StatusBadge status={project.status} />
            <SafeText as="h3" className={styles.name}>
              {project.name}
            </SafeText>
            {project.tagline ? (
              <SafeText as="p" className={styles.tagline}>
                {project.tagline}
              </SafeText>
            ) : null}
            {project.statusNote ? (
              <SafeText as="p" className={styles.note}>
                {project.statusNote}
              </SafeText>
            ) : null}
            <a className={styles.explore} href={projectHref(project.id)}>
              Explore<span className="visuallyHidden"> {project.name}</span>{' '}
              <span aria-hidden="true">→</span>
            </a>
          </li>
        ))}
      </ul>
      {more > 0 ? (
        <a className={styles.more} href={`#${groupAnchorId(STATUS)}`}>
          +{more} more in development <span aria-hidden="true">↓</span>
        </a>
      ) : null}
    </section>
  );
}
