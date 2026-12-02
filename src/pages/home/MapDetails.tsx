import { useRef } from 'react';

import { InstallCommand } from '../../components/InstallCommand';
import { SafeText } from '../../components/SafeText';
import type { Project } from '../../data/types';
import { isKnownStatus, statusMeaning } from '../../lib/status';
import { projectHref } from '../../routing/routes';

import styles from './MapDetails.module.css';

interface MapDetailsProps {
  project: Project;
}

/**
 * The dark panel next to the map: the picked project in short. Announced
 * politely when it changes. Only a change of project fades the new one in:
 * the first one is simply there, so the panel never slides while the page
 * scrolls past it (the reveal is the only entrance).
 */
export function MapDetails({ project }: MapDetailsProps) {
  const firstId = useRef(project.id);
  const swapped = project.id !== firstId.current;
  const status = isKnownStatus(project.status) ? project.status : 'other';
  const text = project.summary ?? project.tagline;
  return (
    <div className={styles.details} aria-live="polite">
      <div key={project.id} className={swapped ? `${styles.body} ${styles.swap}` : styles.body}>
        <p className={styles.label}>Selected project</p>
        <SafeText as="h3" className={styles.name}>
          {project.name}
        </SafeText>
        <p className={styles.status} data-status={status}>
          <span className={styles.dot} aria-hidden="true" />
          <span dir="auto">
            {status === 'other' ? project.status : statusMeaning(project.status)}
          </span>
          {project.statusNote ? (
            <>
              <span aria-hidden="true">·</span>
              <SafeText className={styles.note}>{project.statusNote}</SafeText>
            </>
          ) : null}
        </p>
        {text ? (
          <SafeText as="p" className={styles.summary}>
            {text}
          </SafeText>
        ) : null}
        {project.audience ? (
          <p className={styles.audience}>
            <span className={styles.key}>For</span> <SafeText>{project.audience}</SafeText>
          </p>
        ) : null}
        {project.install ? <InstallCommand command={project.install} /> : null}
        <a className={styles.more} href={projectHref(project.id)}>
          Read more<span className="visuallyHidden"> about {project.name}</span>{' '}
          <span aria-hidden="true">→</span>
        </a>
      </div>
    </div>
  );
}
