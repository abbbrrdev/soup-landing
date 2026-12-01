import { Suspense, lazy, useState, type CSSProperties } from 'react';
import type { Project, Site } from '../data/types';
import { findChildren, findParent } from '../data/normalize';
import { homeOrder } from '../lib/groupProjects';
import { resolveImageSrc } from '../lib/resolveAsset';
import { safeUrl } from '../lib/safeUrl';
import { isKnownStatus, statusMeaning, statusMeta } from '../lib/status';
import { formatDate } from '../lib/text';
import { homeHref, projectHref } from '../routing/routes';
import { Counter } from '../components/Counter';
import { InstallCommand } from '../components/InstallCommand';
import { FeatureSteps } from '../components/FeatureSteps';

import { LongText } from '../components/LongText';
import { LinkCatalog } from '../components/LinkCatalog';
import { projectLinkColumns } from '../lib/homeModel';
import { PixelEdge } from '../components/PixelEdge';
import { useSkySentinel } from '../lib/navOverSky';
import { ProjectImage } from '../components/ProjectImage';
import { SafeText } from '../components/SafeText';
import { StatusBadge } from '../components/StatusBadge';
import { Sticker } from '../components/Sticker';
import styles from './ProjectPage.module.css';

/** Only projects with five or more features need it: its own chunk. */
const FeatureExplorer = lazy(() =>
  import('../components/FeatureExplorer').then((m) => ({ default: m.FeatureExplorer })),
);

interface ProjectPageProps {
  site: Site;
  project: Project;
}

/** Up to this many characters a highlight value is a "number" and stays on one line. */
const NUMBER_MAX_CHARS = 12;

/**
 * One size for every key number, picked so the longest value still fits its
 * cell on one line (see .highlightValue): numbers that end up side by side never
 * differ in size. Longer values are treated as text and may wrap.
 */
function highlightsSizing(values: string[]): { long: boolean; chars: number } {
  const chars = Math.max(1, ...values.map((v) => [...v].length));
  return { long: chars > NUMBER_MAX_CHARS, chars };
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
  // Not a local file: never requested (offline rule), offered as a link or shown as text instead.
  const imageLink = project.image && !imageSrc ? safeUrl(project.image) : undefined;
  const updated = formatDate(project.updated);
  const sizing = highlightsSizing(project.highlights.map((h) => h.value));

  // The links are in "Everything else" at the bottom.
  const hasDetails =
    Boolean(project.license) ||
    Boolean(project.parent) ||
    subprojects.length > 0 ||
    project.tags.length > 0 ||
    Boolean(project.image && !imageSrc);

  /** Five or more features get the full-width explorer below the main column. */
  const explorer = project.features.length >= 5;
  const hasIntro = Boolean(project.summary || project.audience);
  const hasMain =
    project.highlights.length > 0 ||
    Boolean(project.install) ||
    (project.features.length > 0 && !explorer) ||
    Boolean(project.description) ||
    Boolean(imageSrc);

  return (
    <main id="main" tabIndex={-1} className={styles.page}>
      <ProjectHeader project={project} updated={updated} />

      {hasIntro || hasDetails || hasMain ? (
        <div
          className={styles.body}
          data-has-details={hasDetails || undefined}
          data-has-main={hasMain || undefined}
        >
          {/* DOM order = reading order on phones: intro, details, then the long content.
              On wide screens the details move into the right column (see CSS grid areas). */}
          {project.summary || project.audience ? (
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
                  {project.image && !imageSrc ? (
                    <div className={styles.fact}>
                      <dt>Image</dt>
                      <dd>
                        {imageLink ? (
                          <a href={imageLink} target="_blank" rel="noopener noreferrer">
                            Open image <span aria-hidden="true">↗</span>
                          </a>
                        ) : (
                          <SafeText className={styles.muted}>{project.image}</SafeText>
                        )}
                      </dd>
                    </div>
                  ) : null}
                </dl>
              </div>
            </aside>
          ) : null}

          {hasMain ? (
            <div className={styles.main}>
              {project.highlights.length > 0 ? (
                <section
                  className={styles.section}
                  aria-labelledby="highlights-title"
                  data-index="Key numbers"
                >
                  <h2 id="highlights-title" className={styles.sectionTitle}>
                    Key numbers
                  </h2>
                  <dl
                    data-reveal="card"
                    className={styles.highlights}
                    data-long={sizing.long || undefined}
                    style={
                      {
                        '--chars': sizing.chars,
                      } as CSSProperties
                    }
                  >
                    {project.highlights.map((h, i) => (
                      <div className={`${styles.highlight} ragged`} key={i}>
                        <dt className={styles.highlightValue}>
                          <Counter value={h.value} />
                        </dt>
                        {h.label ? (
                          <dd className={styles.highlightLabel}>
                            <SafeText>{h.label}</SafeText>
                          </dd>
                        ) : null}
                      </div>
                    ))}
                  </dl>
                </section>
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
                <section
                  className={styles.section}
                  aria-labelledby="features-title"
                  data-index="What it can do"
                >
                  <h2 id="features-title" className={styles.sectionTitle}>
                    What it can do
                  </h2>
                  {/* One feature: a paragraph; two to four: steps (five and more: the explorer below). */}
                  {project.features.length === 1 && project.features[0] ? (
                    <div className={styles.feature}>
                      <SafeText as="h3" className={styles.featureTitle}>
                        {project.features[0].title}
                      </SafeText>
                      {project.features[0].text ? (
                        <SafeText as="p">{project.features[0].text}</SafeText>
                      ) : null}
                    </div>
                  ) : (
                    <FeatureSteps features={project.features} />
                  )}
                </section>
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

      {linkColumns.length > 0 ? (
        <section className={styles.everything} aria-labelledby="links-title" data-index="Links">
          <h2 id="links-title" className={styles.everythingTitle}>
            <span>Everything else.</span>{' '}
            <span className={styles.muted}>
              Links for <SafeText>{project.name}</SafeText>.
            </span>
          </h2>
          <div data-reveal="card">
            <div className={`${styles.everythingPanel} ragged`}>
              <LinkCatalog columns={linkColumns} tone="paper" />
            </div>
          </div>
        </section>
      ) : null}

      {prev || next ? (
        <nav className={styles.neighbours} aria-label="More projects">
          {prev ? <NeighbourLink project={prev} direction="prev" /> : <span />}
          {next ? <NeighbourLink project={next} direction="next" /> : null}
        </nav>
      ) : null}
    </main>
  );
}

interface ProjectHeaderProps {
  project: Project;
  updated: string | undefined;
}

function ProjectHeader({ project, updated }: ProjectHeaderProps) {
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
          <a href={homeHref}>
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
            <Sticker name={sticker} size={96} playing={active} className={styles.sticker} />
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

interface NeighbourLinkProps {
  project: Project;
  direction: 'prev' | 'next';
}

function NeighbourLink({ project, direction }: NeighbourLinkProps) {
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
