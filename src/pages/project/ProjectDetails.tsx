import { SafeText } from '../../components/SafeText';
import type { Project } from '../../data/types';
import { safeUrl } from '../../lib/safeUrl';
import { projectHref } from '../../routing/routes';

import styles from './ProjectPage.module.css';

interface ProjectDetailsProps {
  project: Project;
  parent: Project | undefined;
  subprojects: Project[];
  /** The project image if it is a local file (shown in the main column instead). */
  imageSrc: string | undefined;
}

/** License, parent, subprojects, tags, and an image that cannot be shown inline. */
export function ProjectDetails({ project, parent, subprojects, imageSrc }: ProjectDetailsProps) {
  // Not a local file: never requested (the site makes no request to another
  // host); offered as a link, or shown as text if it is not even a safe URL.
  const remoteImage = project.image && !imageSrc ? project.image : undefined;
  const imageLink = remoteImage ? safeUrl(remoteImage) : undefined;

  return (
    <aside data-reveal="card" className={styles.details} aria-labelledby="details-title">
      <div className={`${styles.detailsPanel} ragged`}>
        <h2 id="details-title" className={styles.sectionTitle}>
          Details
        </h2>
        <dl className={styles.facts}>
          {project.license ? (
            <div className={styles.fact}>
              <dt>License</dt>
              <dd>
                <SafeText>{project.license}</SafeText>
              </dd>
            </div>
          ) : null}
          {project.parent ? (
            <div className={styles.fact}>
              <dt>Part of</dt>
              <dd>
                {parent ? (
                  <a href={projectHref(parent.id)}>
                    <SafeText>{parent.name}</SafeText>
                  </a>
                ) : (
                  // The parent id is not in the data: show the value, link nowhere.
                  <span className={styles.muted}>
                    <SafeText>{project.parent}</SafeText> (not listed here)
                  </span>
                )}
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
                      <a href={projectHref(child.id)}>
                        <SafeText>{child.name}</SafeText>
                      </a>
                    </li>
                  ))}
                </ul>
              </dd>
            </div>
          ) : null}
          {project.tags.length > 0 ? (
            <div className={styles.fact}>
              <dt>Tags</dt>
              <dd>
                <ul className={styles.tags}>
                  {project.tags.map((tag) => (
                    <li key={tag}>
                      <SafeText>{tag}</SafeText>
                    </li>
                  ))}
                </ul>
              </dd>
            </div>
          ) : null}
          {remoteImage ? (
            <div className={styles.fact}>
              <dt>Image</dt>
              <dd>
                {imageLink ? (
                  <a href={imageLink} target="_blank" rel="noopener noreferrer">
                    Open image <span aria-hidden="true">↗</span>
                  </a>
                ) : (
                  <SafeText className={styles.muted}>{remoteImage}</SafeText>
                )}
              </dd>
            </div>
          ) : null}
        </dl>
      </div>
    </aside>
  );
}
