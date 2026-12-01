import { type KeyboardEvent, useId, useRef } from 'react';

import { InstallCommand } from '../../components/InstallCommand';
import { SafeText } from '../../components/SafeText';
import type { Project } from '../../data/types';
import { safeUrl } from '../../lib/safeUrl';
import { isKnownStatus } from '../../lib/status';

import styles from './InstallTabs.module.css';

interface InstallTabsProps {
  /** Projects with an install command (at least one). */
  projects: Project[];
  selectedId: string;
  onSelect: (id: string) => void;
}

/**
 * The install terminal with one tab per project that has an install command
 * (a single project: no tabs). Under the command: the status note and the
 * project's docs (else site) link. Tabs follow the ARIA pattern: arrow keys,
 * Home/End, roving tabindex.
 */
export function InstallTabs({ projects, selectedId, onSelect }: InstallTabsProps) {
  const base = useId();
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const index = Math.max(
    0,
    projects.findIndex((p) => p.id === selectedId),
  );
  const project = projects[index];
  if (!project?.install) return null;
  const multi = projects.length > 1;

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const last = projects.length - 1;
    // From the focused tab (it may differ from the selected one after a click elsewhere).
    const focused = tabs.current.findIndex((t) => t === document.activeElement);
    const from = focused >= 0 ? focused : index;
    const rtl = getComputedStyle(event.currentTarget).direction === 'rtl';
    const step = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1 }[event.key];
    let next: number | undefined;
    if (step !== undefined) next = (from + step + projects.length) % projects.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = last;
    if (next === undefined) return;
    event.preventDefault();
    const target = projects[next];
    if (!target) return;
    onSelect(target.id);
    tabs.current[next]?.focus();
  };

  const docs =
    project.links.find((l) => l.kind === 'docs' && safeUrl(l.url)) ??
    project.links.find((l) => l.kind === 'site' && safeUrl(l.url));
  const docsHref = docs ? safeUrl(docs.url) : undefined;

  const panel = (
    <div className={styles.panel}>
      <InstallCommand command={project.install} />
      {project.statusNote || docsHref ? (
        <p className={styles.meta}>
          {project.statusNote ? (
            <SafeText className={styles.note}>{project.statusNote}</SafeText>
          ) : null}
          {docs && docsHref ? (
            <a
              className={styles.docs}
              href={docsHref}
              {...(docsHref.startsWith('mailto:')
                ? {}
                : { target: '_blank', rel: 'noopener noreferrer' })}
            >
              {docs.kind === 'docs' ? 'Read the docs' : 'Open the site'}
              <span className="visuallyHidden"> of {project.name}</span>{' '}
              <span aria-hidden="true">→</span>
            </a>
          ) : null}
        </p>
      ) : null}
    </div>
  );

  if (!multi) return panel;

  return (
    <div className={styles.tabs}>
      <div
        className={styles.list}
        role="tablist"
        aria-label="Install a project"
        onKeyDown={onKeyDown}
      >
        {projects.map((p, i) => (
          <button
            key={p.id}
            ref={(el) => {
              tabs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`${base}-tab-${i}`}
            aria-selected={i === index}
            aria-controls={`${base}-panel`}
            tabIndex={i === index ? 0 : -1}
            className={styles.tab}
            onClick={() => onSelect(p.id)}
          >
            <span
              className={styles.dot}
              data-status={isKnownStatus(p.status) ? p.status : 'other'}
              aria-hidden="true"
            />
            <SafeText className={styles.tabName}>{p.name}</SafeText>
          </button>
        ))}
      </div>
      <div
        role="tabpanel"
        id={`${base}-panel`}
        aria-labelledby={`${base}-tab-${index}`}
        tabIndex={0}
      >
        {panel}
      </div>
    </div>
  );
}
