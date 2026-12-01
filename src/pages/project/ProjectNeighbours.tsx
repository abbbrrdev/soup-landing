import { SafeText } from '../../components/SafeText';
import { StatusBadge } from '../../components/StatusBadge';
import type { Project } from '../../data/types';
import { projectHref } from '../../routing/routes';

import styles from './ProjectPage.module.css';

interface ProjectNeighboursProps {
  /** The projects before and after this one, in home page order. */
  prev: Project | undefined;
  next: Project | undefined;
}

export function ProjectNeighbours({ prev, next }: ProjectNeighboursProps) {
  if (!prev && !next) return null;
  return (
    <nav className={styles.neighbours} aria-label="More projects">
      {/* An empty cell keeps "Next" on the right when there is no previous one. */}
      {prev ? <NeighbourLink project={prev} direction="prev" /> : <span />}
      {next ? <NeighbourLink project={next} direction="next" /> : null}
    </nav>
  );
}

function NeighbourLink({ project, direction }: { project: Project; direction: 'prev' | 'next' }) {
  return (
    <a
      className={styles.neighbour}
      data-reveal="card"
      data-direction={direction}
      href={projectHref(project.id)}
    >
      <span className={styles.label}>{direction === 'prev' ? '← Previous' : 'Next →'}</span>
      <SafeText className={styles.neighbourName}>{project.name}</SafeText>
      <StatusBadge status={project.status} />
    </a>
  );
}
