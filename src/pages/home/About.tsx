import { LinkGroups } from '../../components/LinkGroups';
import { LinkIcon } from '../../components/LinkIcon';
import { SafeText } from '../../components/SafeText';
import { Sticker } from '../../components/Sticker';
import type { Company } from '../../data/types';
import { safeUrl } from '../../lib/safeUrl';
import { usePauseOffscreen } from '../../lib/usePauseOffscreen';
import { useIsDark } from '../../lib/useTheme';

import styles from './About.module.css';

interface AboutProps {
  company: Company;
}

export function About({ company }: AboutProps) {
  const mailto = company.contactEmail ? safeUrl(`mailto:${company.contactEmail}`) : undefined;
  const hasAside = Boolean(company.contactEmail) || company.links.length > 0;
  const dark = useIsDark();
  const pauseRef = usePauseOffscreen<HTMLElement>();

  return (
    <section
      ref={pauseRef}
      id="about"
      className={styles.section}
      aria-labelledby="about-title"
      tabIndex={-1}
      data-index="About"
    >
      <div className={styles.sky} aria-hidden="true">
        {/* The hero's cloud sprites, so the two skies match. */}
        <img
          className={`${styles.cloud} ${styles.cloudA}`}
          src={`./bg/${dark ? 'night-16x9-cloud1' : 'day-16x9-cloud0'}.webp`}
          alt=""
          loading="lazy"
          decoding="async"
        />
        <img
          className={`${styles.cloud} ${styles.cloudB}`}
          src={`./bg/${dark ? 'night-16x9-cloud2' : 'day-16x9-cloud1'}.webp`}
          alt=""
          loading="lazy"
          decoding="async"
        />
      </div>

      <div className={hasAside ? styles.inner : `${styles.inner} ${styles.single}`}>
        <div className={styles.main}>
          <p className={styles.eyebrow}>About</p>
          <h2 id="about-title" className={styles.title}>
            <span>Who is behind</span>{' '}
            <span className={styles.muted} dir="auto">
              {company.name}
            </span>
          </h2>
          {company.about ? (
            <div className={styles.text}>
              {company.about.map((paragraph, i) => (
                <SafeText as="p" key={i}>
                  {paragraph}
                </SafeText>
              ))}
            </div>
          ) : null}
        </div>

        {hasAside ? (
          <aside data-reveal="card" className={styles.aside} aria-label="Contact and links">
            <Sticker name="you-got-this" size={72} className={styles.sticker} />
            {company.contactEmail ? (
              <div className={styles.block}>
                <h3 className={styles.label}>Write to us</h3>
                {mailto ? (
                  <a className={styles.email} href={mailto}>
                    <LinkIcon name="mail" inline />
                    <SafeText>{company.contactEmail}</SafeText>
                  </a>
                ) : (
                  <SafeText className={styles.email}>{company.contactEmail}</SafeText>
                )}
              </div>
            ) : null}
            {company.links.length > 0 ? (
              <div className={styles.block}>
                <h3 className={styles.label}>Find us</h3>
                <LinkGroups links={company.links} />
              </div>
            ) : null}
          </aside>
        ) : null}
      </div>
    </section>
  );
}
