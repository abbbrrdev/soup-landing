import type { Company, Project } from '../../data/types';
import { ctaProject } from '../../lib/homeModel';
import { decor } from '../../lib/decor';
import { safeUrl } from '../../lib/safeUrl';
import { DecorPicture } from '../../components/DecorPicture';
import { InstallCommand } from '../../components/InstallCommand';
import { LinkList } from '../../components/LinkList';
import { SafeText } from '../../components/SafeText';
import { ScrambleLabel } from '../../components/ScrambleLabel';
import styles from './StartCta.module.css';

interface StartCtaProps {
  company: Company;
  projects: Project[];
}

/**
 * The closing call: the install command of the first released project that
 * has one (else the first beta one), with its site and docs. Without any
 * install command it becomes "Write to us" with the contact address; without
 * that too it is left out.
 */
export function StartCta({ company, projects }: StartCtaProps) {
  const project = ctaProject(projects);
  const card = decor('footer-card');
  const mailto = company.contactEmail ? safeUrl(`mailto:${company.contactEmail}`) : undefined;
  if (!project?.install && !company.contactEmail) return null;

  return (
    <section className={styles.section} aria-labelledby="cta-title">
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
            <InstallCommand command={project.install} />
            <LinkList links={project.links.filter((l) => l.kind === 'site' || l.kind === 'docs')} />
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
                <SafeText>{company.contactEmail}</SafeText>
              </a>
            ) : (
              <SafeText className={styles.email}>{company.contactEmail}</SafeText>
            )}
          </>
        )}
      </div>
      {card ? (
        <div data-reveal="card" className={styles.cardFrame}>
          <div className={`${styles.card} ragged`}>
            <DecorPicture image={card} className={styles.cardImage} />
          </div>
        </div>
      ) : null}
    </section>
  );
}
