import type { Site } from '../data/types';
import { decor } from '../lib/decor';
import { footerFacts } from '../lib/home/footer';
import { safeUrl } from '../lib/safeUrl';
import { scrollToTop } from '../lib/scrollToTop';
import { useLoadWhenNear } from '../lib/useLoadWhenNear';
import { usePauseOffscreen } from '../lib/usePauseOffscreen';

import { LinkIcon } from './LinkIcon';
import { LinkList } from './LinkList';
import { SafeText } from './SafeText';

import styles from './SiteFooter.module.css';

interface SiteFooterProps {
  site: Site;
}

/**
 * Company name, links and address; then the closing line: a small pixel mark,
 * the first sentence of `about`, "© <newest year> <name>" and the license when
 * every project shares one; a square "back to top". Steppe grass along the
 * bottom.
 */
export function SiteFooter({ site }: SiteFooterProps) {
  const { company, projects } = site;
  const facts = footerFacts(company, projects);
  const grass = decor('grass-strip');
  const [ref, ready] = useLoadWhenNear<HTMLDivElement>();
  const mailto = company.contactEmail ? safeUrl(`mailto:${company.contactEmail}`) : undefined;
  const pauseRef = usePauseOffscreen<HTMLElement>();

  return (
    <footer ref={pauseRef} className={styles.footer}>
      <div className={styles.inner} data-reveal="group">
        <p className={styles.name} dir="auto">
          {company.name}
        </p>
        <LinkList links={company.links} className={styles.links} />
        {company.contactEmail ? (
          mailto ? (
            <a className={styles.email} href={mailto}>
              <LinkIcon name="mail" inline />
              <SafeText>{company.contactEmail}</SafeText>
            </a>
          ) : (
            <SafeText className={styles.email}>{company.contactEmail}</SafeText>
          )
        ) : null}
      </div>
      <div className={styles.legal}>
        <span className={styles.mark} aria-hidden="true" />
        <div className={styles.legalText}>
          {facts.about ? (
            <SafeText as="p" className={styles.about}>
              {facts.about}
            </SafeText>
          ) : null}
          <p className={styles.copy}>
            © {facts.year} <SafeText>{company.name}</SafeText>
            {facts.license ? (
              <>
                <span aria-hidden="true"> · </span>
                <span className="visuallyHidden">. </span>
                Projects released under <SafeText>{facts.license}</SafeText>
              </>
            ) : null}
          </p>
        </div>
        <button
          type="button"
          className={styles.top}
          onClick={scrollToTop}
          aria-label="Back to top"
          title="Back to top"
        >
          <span aria-hidden="true">↑</span>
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
      {/* Night only (CSS): fireflies over the darkened grass, outside its filter. */}
      {grass && ready ? <div className={styles.fireflies} aria-hidden="true" /> : null}
    </footer>
  );
}
