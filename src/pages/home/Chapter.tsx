import { DecorPicture } from '../../components/DecorPicture';
import { FeatureAccordion } from '../../components/FeatureAccordion';
import { LinkList } from '../../components/LinkList';
import { SafeText } from '../../components/SafeText';
import type { Project } from '../../data/types';
import { decorCycle } from '../../lib/decor';
import { isKnownStatus, statusLabel, statusMeaning } from '../../lib/status';
import { projectAnchorId, projectHref } from '../../routing/routes';

import { ChapterVisual } from './ChapterVisual';
import { InkDecor } from './InkDecor';

import styles from './Chapter.module.css';

interface ChapterProps {
  project: Project;
  index: number;
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export function Chapter({ project, index }: ChapterProps) {
  const number = index + 1;
  const seal = decorCycle('seal', index);
  const titleId = `chapter-${projectAnchorId(project.id)}`;
  const known = isKnownStatus(project.status);

  return (
    <article
      className={styles.chapter}
      data-side={index % 2 === 0 ? 'start' : 'end'}
      aria-labelledby={titleId}
    >
      <div className={styles.text}>
        <p className={styles.label}>
          {seal ? <DecorPicture image={seal} className={styles.seal} /> : null}
          <span className={styles.number}>{pad(number)}</span>
          <span aria-hidden="true">—</span>
          <span className={styles.kind} dir="auto">
            {project.category ?? statusLabel(project.status)}
          </span>
        </p>

        <h3 id={titleId} className={styles.title}>
          <span dir="auto">{project.name}</span>
          {project.tagline ? (
            <>
              {' '}
              <span className={styles.tagline} dir="auto">
                {project.tagline}
              </span>
            </>
          ) : null}
        </h3>

        {project.summary ? (
          <SafeText as="p" className={styles.summary}>
            {project.summary}
          </SafeText>
        ) : null}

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
            <dd className={styles.status} data-status={known ? project.status : 'other'}>
              <span className={styles.dot} aria-hidden="true" />
              <span dir="auto">{known ? statusMeaning(project.status) : project.status}</span>
              {project.statusNote ? (
                <>
                  <span aria-hidden="true">·</span>
                  <SafeText className={styles.note}>{project.statusNote}</SafeText>
                </>
              ) : null}
            </dd>
          </div>
        </dl>

        {project.features.length > 0 ? (
          <div className={styles.features}>
            <h4 className={styles.featuresTitle}>What it can do</h4>
            <FeatureAccordion features={project.features} chapter={number} />
          </div>
        ) : null}

        <div className={styles.actions} data-reveal="group">
          <LinkList links={project.links} />
          <a className={styles.more} href={projectHref(project.id)}>
            Read more<span className="visuallyHidden"> about {project.name}</span>{' '}
            <span aria-hidden="true">→</span>
          </a>
        </div>
      </div>

      <ChapterVisual project={project} index={index} />
      <InkDecor index={index} side={index % 2 === 0 ? 'start' : 'end'} />
    </article>
  );
}
