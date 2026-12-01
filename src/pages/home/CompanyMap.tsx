import { useState } from 'react';

import { DecorPicture } from '../../components/DecorPicture';
import type { Company, Project } from '../../data/types';
import { mapEntries, type Point, ringPositions } from '../../lib/companyMap';
import type { CSSVars } from '../../lib/cssVars';
import { decor } from '../../lib/decor';
import { defaultMapProject } from '../../lib/home/picks';
import { isKnownStatus, statusLabel } from '../../lib/status';

import { MapDetails } from './MapDetails';
import { SectionHead } from './SectionHead';

import styles from './CompanyMap.module.css';

/** Up to this many projects sit on a ring around the company; more form a grid below it. */
const RING_MAX = 8;
const CENTER: Point = { x: 50, y: 50 };

interface CompanyMapProps {
  company: Company;
  projects: Project[];
}

/**
 * "One company, several projects": the company (a shanyrak) in the middle,
 * every project around it as a button with its status colour, children tied
 * to their parent. Picking a node shows that project in the dark panel.
 */
export function CompanyMap({ company, projects }: CompanyMapProps) {
  const entries = mapEntries(projects);
  const [selectedId, setSelectedId] = useState(() => defaultMapProject(projects)?.id);
  const selected = projects.find((p) => p.id === selectedId) ?? projects[0];
  if (entries.length === 0 || !selected) return null;

  const mode = entries.length <= RING_MAX ? 'ring' : 'grid';
  const points = mode === 'ring' ? ringPositions(entries.length) : [];
  const pointById = new Map(entries.map((e, i) => [e.project.id, points[i] ?? CENTER]));
  const shanyrak = decor('shanyrak');
  const count = projects.length;

  return (
    <section className={styles.section} aria-labelledby="map-title" data-index="Projects map">
      <SectionHead
        eyebrow="How it fits together"
        id="map-title"
        title={`One company, ${count} ${count === 1 ? 'project' : 'projects'}.`}
        muted="Pick one to see what it is."
      />

      <div data-reveal="card">
        <div className={`${styles.panel} ragged`} data-mode={mode}>
          <div className={styles.map} data-mode={mode}>
            {mode === 'ring' ? (
              <svg
                className={styles.lines}
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                aria-hidden="true"
                focusable="false"
              >
                {entries.map(({ project, parentId }) => {
                  const from = pointById.get(project.id) ?? CENTER;
                  const to = (parentId && pointById.get(parentId)) || CENTER;
                  return (
                    <line
                      key={project.id}
                      x1={from.x}
                      y1={from.y}
                      x2={to.x}
                      y2={to.y}
                      className={parentId ? styles.childLine : styles.line}
                      data-active={project.id === selected.id || undefined}
                      vectorEffect="non-scaling-stroke"
                    />
                  );
                })}
              </svg>
            ) : null}

            <div className={styles.center}>
              <span className={styles.ring} aria-hidden="true">
                {shanyrak ? <DecorPicture image={shanyrak} className={styles.shanyrak} /> : null}
              </span>
              <span className={styles.centerName} dir="auto">
                {company.name}
              </span>
            </div>

            <ul className={styles.nodes} aria-label="Projects on the map">
              {entries.map(({ project, parentId }, i) => {
                const point = points[i];
                const style: CSSVars | undefined = point
                  ? {
                      '--x': `${point.x}%`,
                      '--y': `${point.y}%`,
                      // Centred on its point, so at most twice the distance to the nearer edge.
                      '--node-max': `${Math.min(34, 2 * Math.min(point.x, 100 - point.x) - 2)}%`,
                    }
                  : undefined;
                const parent = parentId ? projects.find((p) => p.id === parentId) : undefined;
                return (
                  <li
                    key={project.id}
                    className={styles.item}
                    style={style}
                    data-child={parentId ? '' : undefined}
                  >
                    <button
                      type="button"
                      className={styles.node}
                      aria-pressed={project.id === selected.id}
                      data-status={isKnownStatus(project.status) ? project.status : 'other'}
                      title={parent ? `${project.name} (part of ${parent.name})` : project.name}
                      onClick={() => setSelectedId(project.id)}
                    >
                      <span className={styles.dot} aria-hidden="true" />
                      <span className={styles.nodeName} dir="auto">
                        {project.name}
                      </span>
                      <span className="visuallyHidden">
                        {', '}
                        {statusLabel(project.status)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className={styles.side}>
            <MapDetails project={selected} />
          </div>
        </div>
      </div>
    </section>
  );
}
