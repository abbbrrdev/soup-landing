import { type Ref, useRef } from 'react';

import { CommandLine } from '../../components/CommandLine';
import { CopyButton } from '../../components/CopyButton';
import { SafeText } from '../../components/SafeText';
import { StatusBadge } from '../../components/StatusBadge';
import type { Project } from '../../data/types';
import type { CSSVars } from '../../lib/cssVars';
import { installParts, panelBody, panelChain } from '../../lib/explorer';
import { isKnownStatus } from '../../lib/status';
import { projectHref } from '../../routing/routes';

import { Plate } from './Plate';

import styles from './MapDetails.module.css';

/** Up to this many characters a key number stays on one line. */
const NUMBER_MAX_CHARS = 12;

const BOX_TITLE = { numbers: 'Key numbers', features: "What's inside", summary: 'In short' };

interface MapDetailsProps {
  project: Project;
  parent: Project | undefined;
  glyph: number;
  /** The "Open project" link, followed by Enter / a second click on the card. */
  openRef?: Ref<HTMLAnchorElement> | undefined;
}

/**
 * The picked project in short: what it is, its status, and a "how it works"
 * box filled from whatever the data has (key numbers, else features, else the
 * summary), plus the first install command. Fields that are not there are
 * not drawn. Only a change of project fades the new one in.
 */
export function MapDetails({ project, parent, glyph, openRef }: MapDetailsProps) {
  const firstId = useRef(project.id);
  const swapped = project.id !== firstId.current;
  const status = isKnownStatus(project.status) ? project.status : 'other';
  const body = panelBody(project);
  const chain = panelChain(project);
  const install = installParts(project.install);

  return (
    <div
      key={project.id}
      className={swapped ? `${styles.details} ${styles.swap}` : styles.details}
      data-status={status}
    >
      <div className={styles.top}>
        <Plate glyph={glyph} status={project.status} solid className={styles.icon} />
        <StatusBadge status={project.status} />
      </div>

      <div className={styles.head}>
        <SafeText as="h3" className={styles.name}>
          {project.name}
        </SafeText>
        {project.tagline ? (
          <SafeText as="p" className={styles.tagline}>
            {project.tagline}
          </SafeText>
        ) : null}
        {project.statusNote ? (
          <SafeText as="p" className={styles.note}>
            {project.statusNote}
          </SafeText>
        ) : null}
        {parent ? (
          <p className={styles.note}>
            Part of{' '}
            <a className={styles.parent} href={projectHref(parent.id)}>
              <SafeText>{parent.name}</SafeText>
            </a>
          </p>
        ) : null}
      </div>

      {body || install ? (
        <div className={styles.box}>
          {body ? <p className={styles.boxTitle}>{BOX_TITLE[body.kind]}</p> : null}
          {body?.kind === 'numbers' ? <Numbers numbers={body.numbers} /> : null}
          {body?.kind === 'features' ? (
            <ul className={styles.features}>
              {body.features.map((f, i) => {
                const full = f.text ? `${f.title} — ${f.text}` : f.title;
                return (
                  <li key={i} className={styles.feature} title={full}>
                    <span className={styles.check} aria-hidden="true">
                      ✓
                    </span>
                    <span className={styles.featureLine} dir="auto">
                      <span className={styles.featureTitle}>{f.title}</span>
                      {f.text ? <span className={styles.featureText}> — {f.text}</span> : null}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : null}
          {body?.kind === 'summary' ? (
            <SafeText as="p" className={styles.summary}>
              {body.text}
            </SafeText>
          ) : null}

          {chain.length > 0 ? (
            <ol className={styles.chain} aria-label="Features">
              {chain.map((title, i) => (
                <li key={i} className={styles.step} title={title}>
                  {i > 0 ? (
                    <span className={styles.arrow} aria-hidden="true">
                      →
                    </span>
                  ) : null}
                  <span className={styles.stepName} dir="auto">
                    {title}
                  </span>
                </li>
              ))}
            </ol>
          ) : null}

          {install ? (
            <div className={styles.term}>
              <span className={styles.sigil} aria-hidden="true">
                $
              </span>
              <CommandLine command={install.first} className={styles.command} />
              <CopyButton
                value={install.first}
                size="small"
                ariaLabel={`Copy the install command of ${project.name}`}
              />
            </div>
          ) : null}
          {install && install.more > 0 ? (
            <a className={styles.moreCommands} href={projectHref(project.id)}>
              +{install.more} more {install.more === 1 ? 'command' : 'commands'}
              <span className="visuallyHidden"> for {project.name}</span>
            </a>
          ) : null}
        </div>
      ) : null}

      <a ref={openRef} className={styles.open} href={projectHref(project.id)}>
        Open project<span className="visuallyHidden"> {project.name}</span>{' '}
        <span aria-hidden="true">→</span>
      </a>
    </div>
  );
}

function Numbers({ numbers }: { numbers: Project['highlights'] }) {
  const chars = Math.max(1, ...numbers.map((n) => [...n.value].length));
  const long = chars > NUMBER_MAX_CHARS;
  const style: CSSVars = { '--chars': Math.min(chars, NUMBER_MAX_CHARS) };
  return (
    <dl className={styles.numbers} data-long={long || undefined} style={style}>
      {numbers.map((n, i) => (
        <div key={i} className={styles.number}>
          <dt className={styles.value} dir="auto">
            {n.value}
          </dt>
          {n.label ? (
            <dd className={styles.label} dir="auto">
              {n.label}
            </dd>
          ) : null}
        </div>
      ))}
    </dl>
  );
}
