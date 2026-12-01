import { useEffect, useRef, useState } from 'react';

import type { Project } from '../data/types';
import { useStaticMode } from '../lib/fx/staticMode';
import { docsLink } from '../lib/home/projectLinks';
import { useMediaQuery } from '../lib/useMediaQuery';
import { useReducedMotion } from '../lib/useReducedMotion';

import { InstallCommand } from './InstallCommand';
import { SafeText } from './SafeText';

import styles from './FeatureExplorer.module.css';

interface FeatureExplorerProps {
  project: Project;
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

/**
 * Five or more features: "Pick one, read how". On wide screens the section is
 * N × 60vh tall with a sticky 100vh stage: plain scrolling (no hijacking)
 * moves through the features. Left, the list (buttons; a click scrolls to
 * that feature); middle, the active one large; right, one card with the
 * project's install command, key numbers and docs link (the same for every
 * feature — the data has no per-feature commands). Narrow screens, reduced
 * motion and static mode get a plain numbered list instead.
 */
export function FeatureExplorer({ project }: FeatureExplorerProps) {
  const { features } = project;
  const wide = useMediaQuery('(min-width: 1024px)');
  const reduced = useReducedMotion();
  const staticMode = useStaticMode();
  const sticky = wide && !reduced && !staticMode;
  const sectionRef = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);
  const count = features.length;

  useEffect(() => {
    const section = sectionRef.current;
    if (!sticky || !section) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const r = section.getBoundingClientRect();
      const travel = Math.max(1, r.height - window.innerHeight);
      const progress = Math.min(1, Math.max(0, -r.top / travel));
      setActive(Math.min(count - 1, Math.floor(progress * count)));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      cancelAnimationFrame(frame);
    };
  }, [sticky, count]);

  /** Scrolls to the middle of feature i's stretch of the section. */
  const goTo = (i: number) => {
    const section = sectionRef.current;
    if (!section) return;
    const top = section.getBoundingClientRect().top + window.scrollY;
    const travel = section.offsetHeight - window.innerHeight;
    window.scrollTo({ top: top + ((i + 0.5) / count) * travel, behavior: 'smooth' });
  };

  const heading = (
    <h2 id="features-title" className={styles.title}>
      <span>What it can do.</span> <span className={styles.muted}>Pick one, read how.</span>
    </h2>
  );

  if (!sticky) {
    return (
      <section
        className={styles.plain}
        aria-labelledby="features-title"
        data-index="What it can do"
      >
        {heading}
        <ol className={styles.list} data-reveal="group">
          {features.map((feature, i) => (
            <li key={i} className={styles.plainItem}>
              <span className={styles.number} aria-hidden="true">
                {pad(i + 1)}
              </span>
              <div className={styles.plainBody}>
                <SafeText as="h3" className={styles.plainTitle}>
                  {feature.title}
                </SafeText>
                {feature.text ? (
                  <SafeText as="p" className={styles.text}>
                    {feature.text}
                  </SafeText>
                ) : null}
              </div>
            </li>
          ))}
        </ol>
      </section>
    );
  }

  const feature = features[active] ?? features[0];
  const docs = docsLink(project);
  const tiles = project.highlights.slice(0, 4);
  const hasCard = Boolean(project.install) || tiles.length > 0 || Boolean(docs);

  return (
    <section
      ref={sectionRef}
      className={styles.explorer}
      aria-labelledby="features-title"
      data-index="What it can do"
      style={{ blockSize: `${count * 60}vh` }}
      data-reveal-skip
    >
      <div className={styles.stage}>
        {heading}
        <div className={styles.grid} data-has-card={hasCard || undefined}>
          <ol className={styles.picker}>
            {features.map((f, i) => (
              <li key={i}>
                <button
                  type="button"
                  className={styles.pick}
                  aria-current={i === active ? 'step' : undefined}
                  onClick={() => goTo(i)}
                >
                  <span className={styles.box} aria-hidden="true" />
                  <SafeText className={styles.pickTitle}>{f.title}</SafeText>
                  <span className={styles.chevron} aria-hidden="true">
                    ›
                  </span>
                </button>
              </li>
            ))}
          </ol>

          <div className={styles.active} aria-live="polite">
            {feature ? (
              <div key={active} className={styles.activeBody}>
                <p className={styles.activeNumber}>{pad(active + 1)}</p>
                <SafeText as="h3" className={styles.activeTitle}>
                  {feature.title}
                </SafeText>
                {feature.text ? (
                  <SafeText as="p" className={styles.activeText}>
                    {feature.text}
                  </SafeText>
                ) : null}
              </div>
            ) : null}
            <p className={styles.counter} aria-hidden="true">
              {pad(active + 1)} / {pad(count)} · scroll to flip
            </p>
          </div>

          {hasCard ? (
            <div className={styles.card}>
              {project.install ? <InstallCommand command={project.install} /> : null}
              {tiles.length > 0 ? (
                <ul className={styles.chips}>
                  {tiles.map((h, i) => (
                    <li key={i} className={styles.chip}>
                      <SafeText className={styles.chipValue}>{h.value}</SafeText>
                      {h.label ? <SafeText>{h.label}</SafeText> : null}
                    </li>
                  ))}
                </ul>
              ) : null}
              {docs ? (
                <a
                  className={styles.docs}
                  href={docs.href}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {docs.text}
                  <span className="visuallyHidden"> of {project.name}</span>{' '}
                  <span aria-hidden="true">→</span>
                </a>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
