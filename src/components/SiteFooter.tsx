import type { Company } from '../data/types';
import { decor } from '../lib/decor';
import { safeUrl } from '../lib/safeUrl';
import { scrollToTop } from '../lib/scrollToTop';
import { useLoadWhenNear } from '../lib/useLoadWhenNear';
import { LinkList } from './LinkList';
import { SafeText } from './SafeText';
import styles from './SiteFooter.module.css';

interface SiteFooterProps {
  company: Company;
}

/** Company name, links and address; a strip of steppe grass grows along the bottom. */
export function SiteFooter({ company }: SiteFooterProps) {
  const grass = decor('grass-strip');
  const [ref, ready] = useLoadWhenNear<HTMLDivElement>();
  const mailto = company.contactEmail ? safeUrl(`mailto:${company.contactEmail}`) : undefined;

  return (
    <footer className={styles.footer}>
      <div className={styles.inner} data-reveal="group">
        <p className={styles.name} dir="auto">
          {company.name}
        </p>
        <LinkList links={company.links} className={styles.links} />
        {company.contactEmail ? (
          mailto ? (
            <a className={styles.email} href={mailto}>
              <SafeText>{company.contactEmail}</SafeText>
            </a>
          ) : (
            <SafeText className={styles.email}>{company.contactEmail}</SafeText>
          )
        ) : null}
        <button type="button" className={styles.top} onClick={scrollToTop}>
          Back to top <span aria-hidden="true">↑</span>
        </button>
      </div>
      {grass ? (
        // A background, not an <img>: nothing at all is drawn until the file is
        // requested (no empty frame), and it repeats instead of stretching on wide screens.
        <div
          ref={ref}
          className={styles.grass}
          data-decor={grass.name}
          aria-hidden="true"
          style={
            ready
              ? {
                  backgroundImage: `url("${grass.webp}")`,
                }
              : undefined
          }
        />
      ) : null}
    </footer>
  );
}
