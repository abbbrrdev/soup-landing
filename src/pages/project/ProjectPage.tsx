import { lazy, Suspense } from 'react';

import { InstallCommand } from '../../components/InstallCommand';
import { LongText } from '../../components/LongText';
import { ProjectImage } from '../../components/ProjectImage';
import { SafeText } from '../../components/SafeText';
import { findChildren, findParent } from '../../data/normalize';
import type { Project, Site } from '../../data/types';
import { homeOrder } from '../../lib/groupProjects';
import { projectLinkColumns } from '../../lib/home/linkCatalog';
import { resolveImageSrc } from '../../lib/resolveAsset';
import { formatDate } from '../../lib/text';

import { KeyNumbers } from './KeyNumbers';
import { ProjectDetails } from './ProjectDetails';
import { ProjectFeatures } from './ProjectFeatures';
import { ProjectHeader } from './ProjectHeader';
import { ProjectLinks } from './ProjectLinks';
import { ProjectNeighbours } from './ProjectNeighbours';

import styles from './ProjectPage.module.css';

/** Only projects with five or more features need it: its own chunk. */
const FeatureExplorer = lazy(() =>
  import('../../components/FeatureExplorer').then((m) => ({ default: m.FeatureExplorer })),
);

/** From this many features on, the full-width explorer replaces the steps. */
const EXPLORER_MIN_FEATURES = 5;

interface ProjectPageProps {
  site: Site;
  project: Project;
}

/**
 * Everything the data says about one project. Every field that is present is
 * shown somewhere; a field that is missing renders nothing (no empty boxes).
 */
export function ProjectPage({ site, project }: ProjectPageProps) {
  const { projects } = site;
  const parent = findParent(projects, project);
  const subprojects = findChildren(projects, project);
  const order = homeOrder(projects);
  const index = order.findIndex((p) => p.id === project.id);
  const prev = index > 0 ? order[index - 1] : undefined;
  const next = index >= 0 ? order[index + 1] : undefined;
  const linkColumns = projectLinkColumns(project, site.company.contactEmail);
  const imageSrc = resolveImageSrc(project.image);

  const hasDetails =
    Boolean(project.license) ||
    Boolean(project.parent) ||
    subprojects.length > 0 ||
    project.tags.length > 0 ||
    Boolean(project.image && !imageSrc);
  const explorer = project.features.length >= EXPLORER_MIN_FEATURES;
  const hasIntro = Boolean(project.summary || project.audience);
  const hasMain =
    project.highlights.length > 0 ||
    Boolean(project.install) ||
    (project.features.length > 0 && !explorer) ||
    Boolean(project.description) ||
    Boolean(imageSrc);

  return (
    <main id="main" tabIndex={-1} className={styles.page}>
      <ProjectHeader project={project} updated={formatDate(project.updated)} />

      {hasIntro || hasDetails || hasMain ? (
        <div
          className={styles.body}
          data-has-details={hasDetails || undefined}
          data-has-main={hasMain || undefined}
        >
          {/* DOM order = reading order on phones: intro, details, then the long content.
              On wide screens the details move into the right column (CSS grid areas). */}
          {hasIntro ? (
            <section className={styles.intro} aria-label="In short">
              {project.summary ? (
                <SafeText as="p" className={styles.summary}>
                  {project.summary}
                </SafeText>
              ) : null}
              {project.audience ? (
                <p className={styles.audience}>
                  <span className={styles.label}>For</span>
                  <SafeText>{project.audience}</SafeText>
                </p>
              ) : null}
            </section>
          ) : null}

          {hasDetails ? (
            <ProjectDetails
              project={project}
              parent={parent}
              subprojects={subprojects}
              imageSrc={imageSrc}
            />
          ) : null}

          {hasMain ? (
            <div className={styles.main}>
              {project.highlights.length > 0 ? (
                <KeyNumbers highlights={project.highlights} />
              ) : null}

              {project.install ? (
                <section
                  className={styles.section}
                  aria-labelledby="install-title"
                  data-index="Install"
                >
                  <h2 id="install-title" className={styles.sectionTitle}>
                    Install
                  </h2>
                  <InstallCommand command={project.install} />
                </section>
              ) : null}

              {project.features.length > 0 && !explorer ? (
                <ProjectFeatures features={project.features} />
              ) : null}

              {project.description ? (
                <section
                  className={styles.section}
                  aria-labelledby="description-title"
                  data-index="About"
                >
                  <h2 id="description-title" className={styles.sectionTitle}>
                    About this project
                  </h2>
                  <LongText paragraphs={project.description} className={styles.description} />
                </section>
              ) : null}

              {imageSrc ? <ProjectImage src={imageSrc} alt={project.name} /> : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {explorer ? (
        <Suspense fallback={null}>
          <FeatureExplorer project={project} />
        </Suspense>
      ) : null}

      {linkColumns.length > 0 ? <ProjectLinks name={project.name} columns={linkColumns} /> : null}

      <ProjectNeighbours prev={prev} next={next} />
    </main>
  );
}
