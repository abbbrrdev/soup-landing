import { useState } from 'react';
import type { Project } from '../data/types';
import { projectAnchorId, projectHref } from '../routing/routes';
import { isKnownStatus, statusMeaning, statusMeta } from '../lib/status';
import { SafeText } from './SafeText';
import { StatusBadge } from './StatusBadge';
import { Sticker } from './Sticker';
import { usePixelAssemble } from '../lib/pixelAssemble';
import styles from './ProjectCard.module.css';

interface ProjectCardProps {
  project: Project;
  /** Spans the full row: facts move into a side column on wide screens. */
  wide?: boolean;
  parent: Project | undefined;
  subprojects: Project[];
}

/**
 * Home-page card. Answers three questions with explicit labels:
 * what it does (tagline + summary), who it is for, and whether it can be used today.
 * Empty fields render nothing.
 */
export function ProjectCard({ project, wide = false, parent, subprojects }: ProjectCardProps) {
  const [active, setActive] = useState(false);
  const sticker = statusMeta(project.status)?.sticker;
  const titleId = `${projectAnchorId(project.id)}-title`;
  const assemble = usePixelAssemble<HTMLElement>();

  return (
    <article
      ref={assemble}
      id={projectAnchorId(project.id)}
      tabIndex={-1}
      className={styles.card}
      data-featured={project.featured || undefined}
      data-wide={wide || undefined}
      data-status={isKnownStatus(project.status) ? project.status : 'other'}
      aria-labelledby={titleId}
      onMouseEnter={() => setActive(true)}
      onMouseLeave={() => setActive(false)}
      onFocus={() => setActive(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setActive(false);
      }}
    >
      <div className={styles.top}>
        <div className={styles.meta}>
          <StatusBadge status={project.status} />
          {project.featured ? <span className={styles.featured}>Featured</span> : null}
          {project.category ? (
            <SafeText className={styles.category}>{project.category}</SafeText>
          ) : null}
        </div>
        {sticker ? (
          <Sticker name={sticker} size={72} playing={active} className={styles.sticker} />
        ) : null}
      </div>

      <div className={styles.body}>
        <h4 id={titleId} className={styles.name}>
          <SafeText>{project.name}</SafeText>
        </h4>
        {project.tagline ? (
          <SafeText as="p" className={styles.tagline}>
            {project.tagline}
          </SafeText>
        ) : null}
        {project.summary ? (
          <SafeText as="p" className={styles.summary}>
            {project.summary}
          </SafeText>
        ) : null}
      </div>

      <div className={styles.side}>
        <dl className={styles.facts}>
          {project.audience ? (
            <div className={styles.fact}>
              <dt>For</dt>
              <dd>
                <SafeText>{project.audience}</SafeText>
              </dd>
            </div>
          ) : null}
          <div className={styles.fact}>
            <dt>Can I use it?</dt>
            <dd>
              <span className={styles.meaning}>{statusMeaning(project.status)}</span>
              {project.statusNote ? (
                <>
                  <span aria-hidden="true"> · </span>
                  <SafeText className={styles.note}>{project.statusNote}</SafeText>
                </>
              ) : null}
            </dd>
          </div>
          {parent ? (
            <div className={styles.fact}>
              <dt>Part of</dt>
              <dd>
                <a href={`#${projectAnchorId(parent.id)}`}>
                  <SafeText>{parent.name}</SafeText>
                </a>
              </dd>
            </div>
          ) : null}
          {subprojects.length > 0 ? (
            <div className={styles.fact}>
              <dt>Includes</dt>
              <dd>
                <ul className={styles.inlineList}>
                  {subprojects.map((child) => (
                    <li key={child.id}>
                      <a href={`#${projectAnchorId(child.id)}`}>
                        <SafeText>{child.name}</SafeText>
                      </a>
                    </li>
                  ))}
                </ul>
              </dd>
            </div>
          ) : null}
        </dl>

        <a className={styles.cta} href={projectHref(project.id)}>
          Read more
          <span className="visuallyHidden">
            {' '}
            about <SafeText>{project.name}</SafeText>
          </span>
          <span aria-hidden="true" className={styles.arrow}>
            →
          </span>
        </a>
      </div>
    </article>
  );
}
