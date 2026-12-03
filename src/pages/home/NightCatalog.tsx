import { useEffect, useRef, useState } from 'react';

import { LinkCatalog } from '../../components/LinkCatalog';
import { PixelEdge } from '../../components/PixelEdge';
import { ShootingStar } from '../../components/ShootingStar';
import type { Company, Project } from '../../data/types';
import type { CSSVars } from '../../lib/cssVars';
import { decor } from '../../lib/decor';
import { useStaticMode } from '../../lib/fx/staticMode';
import { catalogColumns } from '../../lib/home/linkCatalog';
import { useLoadWhenNear } from '../../lib/useLoadWhenNear';
import { usePreloadedPicture } from '../../lib/usePreloadedPicture';
import { useReducedMotion } from '../../lib/useReducedMotion';

import { SectionHead } from './SectionHead';

import '../../styles/nightStars.css';
import styles from './NightCatalog.module.css';

interface NightCatalogProps {
  company: Company;
  projects: Project[];
}

const TALL = '(max-width: 1023px)';

/**
 * "Everything in one place": the page dissolves into a night steppe; over it
 * a dark glass catalogue of every link the data has (company first, then the
 * projects), sorted by what the link is for. Empty columns are left out; the
 * whole scene is left out when nobody has links.
 *
 * The picture fills the scene from the bottom; above it the sky continues in
 * the picture's own colours (nightStars.css) and its top edge fades into that
 * sky, so there is no seam however tall the catalogue gets. Pixel stars cover
 * the whole height; now and then a shooting star.
 */
export function NightCatalog({ company, projects }: NightCatalogProps) {
  const columns = catalogColumns(company, projects);
  const sectionRef = useRef<HTMLElement>(null);
  const [inView, setInView] = useState(false);
  const reduced = useReducedMotion();
  const staticMode = useStaticMode();

  useEffect(() => {
    const node = sectionRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([entry]) => setInView(Boolean(entry?.isIntersecting)));
    io.observe(node);
    return () => io.disconnect();
  }, []);

  if (columns.length === 0) return null;

  return (
    <>
      <PixelEdge fill="var(--night-sky)" className={styles.edgeIn} scroll="enter" />
      <section
        ref={sectionRef}
        className={styles.night}
        aria-labelledby="catalog-title"
        data-index="Links"
        data-tone="night"
        data-offscreen={inView ? undefined : ''}
      >
        <div className={styles.sky} aria-hidden="true">
          <span className={styles.starsSmall} />
          <span className={styles.starsBig} />
          <span className={styles.twinkle} />
          <span className={`${styles.twinkle} ${styles.twinkleLate}`} />
          <ShootingStar
            running={inView && !reduced && !staticMode}
            every={[6000, 10_000]}
            area={{ x: [10, 85], y: [4, 40] }}
          />
        </div>
        <NightPicture />
        <div className={styles.inner}>
          <SectionHead
            eyebrow="Links"
            id="catalog-title"
            title="Everything in one place."
            muted="Links, docs and downloads."
            tone="night"
          />
          <div data-reveal="card" className={styles.frame}>
            <div className={`${styles.panel} ragged`}>
              <LinkCatalog columns={columns} tone="night" />
            </div>
          </div>
        </div>
        <PixelEdge fill="var(--page-bg)" className={styles.edgeOut} grain />
      </section>
    </>
  );
}

/** The night steppe, filling the scene from the bottom; its top fades into the sky colour above. */
function NightPicture() {
  const [ref, near] = useLoadWhenNear<HTMLImageElement>();
  const wide = [decor('night-16x9-1024'), decor('night-16x9')];
  const tall = [decor('night-9x16-600'), decor('night-9x16')];
  const fallback = wide[0] ?? wide[1];

  const set = (list: typeof wide, type: 'avif' | 'webp') =>
    list
      .map((d) => (d ? `${type === 'avif' ? d.avif : d.webp} ${d.width}w` : ''))
      .filter((s) => s && !s.startsWith('undefined'))
      .join(', ');
  const hasTall = tall.some(Boolean);
  const hasAvif = [...wide, ...tall].every((d) => !d || d.avif);
  const tallFirst = tall[0] ?? tall[1];
  // The same sources as the <picture> below, loaded and decoded before they replace the preview.
  const ready = usePreloadedPicture(
    near && fallback !== undefined,
    [
      ...(hasTall && hasAvif
        ? [{ media: TALL, type: 'image/avif', srcSet: set(tall, 'avif'), sizes: '100vw' }]
        : []),
      ...(hasTall
        ? [{ media: TALL, type: 'image/webp', srcSet: set(tall, 'webp'), sizes: '100vw' }]
        : []),
      ...(hasAvif ? [{ type: 'image/avif', srcSet: set(wide, 'avif'), sizes: '100vw' }] : []),
    ],
    { src: fallback?.webp ?? '', srcSet: set(wide, 'webp'), sizes: '100vw' },
  );
  if (!fallback) return null;
  const lqipStyle: CSSVars = {
    '--lqip-wide': fallback.lqip ? `url("${fallback.lqip}")` : 'none',
    '--lqip-tall': tallFirst?.lqip ? `url("${tallFirst.lqip}")` : 'none',
  };

  return (
    <>
      <picture>
        {ready && hasTall && hasAvif ? (
          <source media={TALL} type="image/avif" srcSet={set(tall, 'avif')} sizes="100vw" />
        ) : null}
        {ready && hasTall ? (
          <source media={TALL} type="image/webp" srcSet={set(tall, 'webp')} sizes="100vw" />
        ) : null}
        {/* Before the real picture: the tall preview on narrow screens (always a real src, never a broken image). */}
        {!ready && hasTall && tallFirst?.lqip ? (
          <source media={TALL} srcSet={tallFirst.lqip} />
        ) : null}
        {ready && hasAvif ? (
          <source type="image/avif" srcSet={set(wide, 'avif')} sizes="100vw" />
        ) : null}
        <img
          ref={ref}
          className={styles.picture}
          data-decor={fallback.name}
          data-tall={hasTall ? '' : undefined}
          src={ready ? fallback.webp : (fallback.lqip ?? fallback.webp)}
          srcSet={ready ? set(wide, 'webp') : undefined}
          sizes="100vw"
          width={fallback.width}
          height={fallback.height}
          alt=""
          aria-hidden="true"
          loading="eager"
          decoding={ready ? 'sync' : 'async'}
          style={lqipStyle}
        />
      </picture>
    </>
  );
}
