import { useState } from 'react';

import { DecorPicture } from '../../components/DecorPicture';
import { CatalogLink } from '../../components/LinkCatalog';
import { LinkIcon } from '../../components/LinkIcon';
import { SafeText } from '../../components/SafeText';
import { ScrambleLabel } from '../../components/ScrambleLabel';
import type { Company, Project } from '../../data/types';
import { decor } from '../../lib/decor';
import { ctaProject, installProjects } from '../../lib/home/picks';
import { sourceLinks } from '../../lib/home/projectLinks';
import { safeUrl } from '../../lib/safeUrl';

import { InstallTabs } from './InstallTabs';

import styles from './StartCta.module.css';

interface StartCtaProps {
  company: Company;
  projects: Project[];
}

/**
 * The closing call: the install terminal, one tab per project that has an
 * install command, opened on the first released one (else the first beta
 * one, else the first). Without any install command it becomes "Write to us"
 * with the contact address; without that too it is left out.
 */
export function StartCta({ company, projects }: StartCtaProps) {
  const installable = installProjects(projects);
  const [selectedId, setSelectedId] = useState(
    () => (ctaProject(projects) ?? installable[0])?.id ?? '',
  );
  const project = installable.find((p) => p.id === selectedId) ?? installable[0];
  const card = decor('footer-card');
  const mailto = company.contactEmail ? safeUrl(`mailto:${company.contactEmail}`) : undefined;
  const source = sourceLinks(company, projects, project);
  if (!project?.install && !company.contactEmail) return null;

  return (
    <section className={styles.section} aria-labelledby="cta-title" data-index="Start">
      <div className={styles.text}>
        {project?.install ? (
          <>
            <ScrambleLabel className={styles.eyebrow} text="Get started" />
            <h2 id="cta-title" className={styles.title}>
              <span>Start with one command.</span>{' '}
              <span className={styles.muted} dir="auto">
                {project.tagline ? `${project.name} — ${project.tagline}` : project.name}
              </span>
            </h2>
            <InstallTabs projects={installable} selectedId={project.id} onSelect={setSelectedId} />
            {source ? (
              <div className={styles.source} data-reveal="card">
                <h3 className={styles.sourceTitle}>Read the source</h3>
                <ul className={styles.sourceList}>
                  <li>
                    <CatalogLink entry={source.code} />
                  </li>
                  {source.paper ? (
                    <li>
                      <CatalogLink entry={source.paper} />
                    </li>
                  ) : null}
                </ul>
              </div>
            ) : null}
          </>
        ) : (
          <>
            <ScrambleLabel className={styles.eyebrow} text="Contact" />
            <h2 id="cta-title" className={styles.title}>
              <span>Write to us.</span>{' '}
              <span className={styles.muted} dir="auto">
                {company.name}
              </span>
            </h2>
            {mailto ? (
              <a className={styles.email} href={mailto}>
                <LinkIcon name="mail" inline />
                <SafeText>{company.contactEmail}</SafeText>
              </a>
            ) : (
              <SafeText className={styles.email}>{company.contactEmail}</SafeText>
            )}
          </>
        )}
      </div>
      {card ? (
        <div data-reveal="image" className={styles.cardFrame}>
          <div className={`${styles.card} ragged`}>
            <DecorPicture image={card} className={styles.cardImage} />
          </div>
        </div>
      ) : null}
    </section>
  );
}
