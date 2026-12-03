import { useState } from 'react';

import { PixelEdge } from '../../components/PixelEdge';
import { SafeText } from '../../components/SafeText';
import { StatusBadge } from '../../components/StatusBadge';
import { Sticker } from '../../components/Sticker';
import type { Project } from '../../data/types';
import { useSkySentinel } from '../../lib/navOverSky';
import { isKnownStatus, statusMeaning, statusMeta } from '../../lib/status';
import { homeHref } from '../../routing/routes';
import { leaveToHome } from '../../routing/scrollMemory';

import styles from './ProjectPage.module.css';

const STICKER_PX = 96;

interface ProjectHeaderProps {
  project: Project;
  /** `project.updated`, formatted for display. */
  updated: string | undefined;
}

/** The project's name, status and "Can I use it?", on a slice of the home page's sky. */
export function ProjectHeader({ project, updated }: ProjectHeaderProps) {
  const sentinel = useSkySentinel<HTMLSpanElement>();
  const [active, setActive] = useState(false);
  const sticker = statusMeta(project.status)?.sticker;

  return (
    <header
      data-reveal-skip
      className={styles.header}
      onMouseEnter={() => setActive(true)}
      onMouseLeave={() => setActive(false)}
    >
      <div className={styles.headerInner}>
        <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
          <a
            href={homeHref}
            onClick={(event) => {
              if (leaveToHome(project.id)) event.preventDefault();
            }}
          >
            <span aria-hidden="true">←</span> All projects
          </a>
        </nav>

        {project.featured || project.category || updated ? (
          <ul className={styles.meta}>
            {project.featured ? <li className={styles.featured}>Featured</li> : null}
            {project.category ? (
              <li>
                <SafeText>{project.category}</SafeText>
              </li>
            ) : null}
            {updated ? (
              <li>
                Updated <time dateTime={project.updated}>{updated}</time>
              </li>
            ) : null}
          </ul>
        ) : null}

        <div className={styles.headline}>
          <h1 id="page-title" tabIndex={-1} className={styles.title}>
            <SafeText className={styles.name}>{project.name}</SafeText>
            {project.tagline ? (
              <SafeText className={styles.tagline}>{project.tagline}</SafeText>
            ) : null}
          </h1>
          {sticker ? (
            <Sticker name={sticker} size={STICKER_PX} playing={active} className={styles.sticker} />
          ) : null}
        </div>

        <div className={styles.status}>
          <StatusBadge status={project.status} />
          <p className={styles.canUse}>
            <span className={styles.label}>Can I use it?</span>
            <span>
              <strong>{statusMeaning(project.status)}</strong>
              {!isKnownStatus(project.status) ? (
                <>
                  {': '}
                  <SafeText>{project.status}</SafeText>
                </>
              ) : null}
              {project.statusNote ? (
                <>
                  <span aria-hidden="true"> · </span>
                  <SafeText className={styles.note}>{project.statusNote}</SafeText>
                </>
              ) : null}
            </span>
          </p>
        </div>
      </div>
      <PixelEdge fill="var(--color-bg)" className={styles.edge} grain />
      <span ref={sentinel} className={styles.sentinel} aria-hidden="true" />
    </header>
  );
}
