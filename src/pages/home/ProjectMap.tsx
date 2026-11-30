import type { CSSProperties } from 'react';
import type { Company, Project } from '../../data/types';
import { mapEntries, ringPositions, type Point } from '../../lib/projectMap';
import { isKnownStatus, statusLabel } from '../../lib/status';
import { groupAnchorId, groupProjects } from '../../lib/groupProjects';
import { projectAnchorId } from '../../routing/routes';
import styles from './ProjectMap.module.css';

/** Up to RING_MAX projects are drawn as a ring, up to GRID_MAX as a grid of chips, more as a status bar. */
const RING_MAX = 8;
const GRID_MAX = 12;
const CENTER: Point = { x: 50, y: 50 };

interface ProjectMapProps {
  company: Company;
  projects: Project[];
}

/**
 * "One company, several projects": the company in the middle, every project
 * around it with its status colour, dashed lines to the company — or to the
 * parent project for sub-projects. Each node links to its card below.
 * Below 640px (and for 9–12 projects) it becomes a simple two-column list;
 * above 12 the names would turn into noise, so it shows a status bar instead.
 */
export function ProjectMap({ company, projects }: ProjectMapProps) {
  const entries = mapEntries(projects);
  if (entries.length === 0) return null;
  if (entries.length > GRID_MAX) return <StatusBar company={company} projects={projects} />;

  const mode = entries.length <= RING_MAX ? 'ring' : 'grid';
  const points = mode === 'ring' ? ringPositions(entries.length) : [];
  const pointById = new Map(entries.map((e, i) => [e.project.id, points[i] ?? CENTER]));

  return (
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
                vectorEffect="non-scaling-stroke"
              />
            );
          })}
        </svg>
      ) : null}

      <div className={styles.center}>
        <span className={styles.centerLabel}>Company</span>
        <span className={styles.centerName} dir="auto">
          {company.name}
        </span>
      </div>

      <ul className={styles.nodes} aria-label="Projects at a glance">
        {entries.map(({ project, parentId }, i) => {
          const point = points[i];
          const style = point
            ? ({
                '--x': `${point.x}%`,
                '--y': `${point.y}%`,
                // Keep the node inside the box: it is centred on its point, so it
                // may be at most twice as wide as the distance to the nearer edge.
                '--node-max': `${Math.min(30, 2 * Math.min(point.x, 100 - point.x) - 2)}%`,
              } as CSSProperties)
            : undefined;
          const parent = parentId ? projects.find((p) => p.id === parentId) : undefined;
          const title = parent ? `${project.name} (part of ${parent.name})` : project.name;
          return (
            <li
              key={project.id}
              className={styles.item}
              style={style}
              data-child={parentId ? '' : undefined}
            >
              <a
                className={styles.node}
                href={`#${projectAnchorId(project.id)}`}
                title={title}
                data-status={isKnownStatus(project.status) ? project.status : 'other'}
              >
                <span className={styles.dot} aria-hidden="true" />
                <span className={styles.nodeName} dir="auto">
                  {project.name}
                </span>
                <span className="visuallyHidden">
                  {', '}
                  {statusLabel(project.status)}
                </span>
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * Many projects: the company card over one proportional bar of statuses.
 * Every part (and its label) links to that status group further down.
 */
function StatusBar({ company, projects }: ProjectMapProps) {
  const groups = groupProjects(projects);
  return (
    <div className={styles.map} data-mode="bar">
      <div className={styles.center}>
        <span className={styles.centerLabel}>Company</span>
        <span className={styles.centerName} dir="auto">
          {company.name}
        </span>
      </div>
      <div className={styles.barBox}>
        <div className={styles.bar} aria-hidden="true">
          {groups.map((group) => (
            <a
              key={group.key}
              href={`#${groupAnchorId(group.key)}`}
              tabIndex={-1}
              className={styles.segment}
              data-status={group.key}
              style={{ flexGrow: group.projects.length }}
              title={`${group.label}: ${group.projects.length}`}
            />
          ))}
        </div>
        <ul className={styles.barLegend} aria-label="Projects by status">
          {groups.map((group) => (
            <li key={group.key}>
              <a
                href={`#${groupAnchorId(group.key)}`}
                className={styles.barLink}
                data-status={group.key}
              >
                <span className={styles.dot} aria-hidden="true" />
                <span className={styles.barCount}>{group.projects.length}</span>
                <span>{group.label}</span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
