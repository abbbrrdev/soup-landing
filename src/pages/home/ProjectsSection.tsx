import { useEffect, useMemo, useState } from 'react';

import { ProjectCard } from '../../components/ProjectCard';
import { findChildren, findParent } from '../../data/normalize';
import type { Project } from '../../data/types';
import {
  categoriesOf,
  filterProjects,
  hasActiveFilters,
  NO_FILTERS,
  type ProjectFilters as Filters,
} from '../../lib/filterProjects';
import { focusSection } from '../../lib/focusSection';
import { groupAnchorId, groupProjects } from '../../lib/groupProjects';
import { safeDecode } from '../../lib/safeDecode';

import { ProjectFilters } from './ProjectFilters';
import { StatusLegend } from './StatusLegend';

import styles from './ProjectsSection.module.css';

interface ProjectsSectionProps {
  projects: Project[];
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

/** Every project, no pagination, grouped by whether it can be used today. */
export function ProjectsSection({ projects }: ProjectsSectionProps) {
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [pendingAnchor, setPendingAnchor] = useState<string | undefined>(undefined);

  const allGroups = useMemo(() => groupProjects(projects), [projects]);
  const categories = useMemo(() => categoriesOf(projects), [projects]);
  const visible = useMemo(() => filterProjects(projects, filters), [projects, filters]);
  const groups = useMemo(() => groupProjects(visible), [visible]);

  // A link to a card or group that the filters currently hide (hero map,
  // "Part of", status bar) clears the filters, then scrolls to the target.
  useEffect(() => {
    const onHashChange = () => {
      const id = safeDecode(window.location.hash.slice(1));
      if (!id || !/^(p|status)-/.test(id) || document.getElementById(id)) return;
      setFilters(NO_FILTERS);
      setPendingAnchor(id);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    if (!pendingAnchor) return;
    const target = document.getElementById(pendingAnchor);
    setPendingAnchor(undefined);
    if (!target) return;
    target.scrollIntoView({ block: 'start' });
    focusSection(target);
  }, [pendingAnchor]);

  return (
    <section
      id="projects"
      className={styles.section}
      aria-labelledby="projects-title"
      data-index="All projects"
      tabIndex={-1}
    >
      <div className={styles.inner}>
        <header className={styles.header}>
          <p className={styles.eyebrow}>Projects</p>
          <h2 id="projects-title" className={styles.title}>
            <span>Every project in plain words.</span>{' '}
            <span className={styles.muted}>
              What it does, who it is for, and whether you can use it today.
            </span>
          </h2>
        </header>

        {projects.length === 0 ? (
          <p className={styles.empty}>No projects are listed yet.</p>
        ) : (
          <>
            <StatusLegend projects={projects} />
            <ProjectFilters
              filters={filters}
              onChange={setFilters}
              groups={allGroups}
              categories={categories}
              shown={visible.length}
              total={projects.length}
            />
            {visible.length === 0 ? (
              <div className={styles.noResults}>
                <p>No projects match these filters.</p>
                <button
                  type="button"
                  className={styles.clear}
                  onClick={() => setFilters(NO_FILTERS)}
                >
                  Clear filters
                </button>
              </div>
            ) : hasActiveFilters(filters) ? (
              <div className={styles.activeNote}>
                <button
                  type="button"
                  className={styles.clear}
                  onClick={() => setFilters(NO_FILTERS)}
                >
                  Clear filters
                </button>
              </div>
            ) : null}
            {groups.map((group, index) => (
              <section
                key={group.key}
                id={groupAnchorId(group.key)}
                tabIndex={-1}
                className={styles.group}
                aria-labelledby={`group-${group.key}`}
              >
                <h3 id={`group-${group.key}`} className={styles.groupTitle}>
                  <span className={styles.groupNumber}>{pad(index + 1)} —</span>
                  <span>{group.label}</span>
                  <span className={styles.groupCount}>
                    {group.projects.length}
                    <span className="visuallyHidden">
                      {group.projects.length === 1 ? ' project' : ' projects'}
                    </span>
                  </span>
                </h3>
                <ul className={styles.grid} data-pair={group.projects.length === 2 || undefined}>
                  {group.projects.map((project) => {
                    // A lone card fills the row instead of leaving empty columns beside it.
                    const wide = group.projects.length === 1;
                    return (
                      <li
                        key={project.id}
                        className={styles.cell}
                        data-featured={project.featured || undefined}
                        data-wide={wide || undefined}
                      >
                        <ProjectCard
                          project={project}
                          wide={wide}
                          parent={findParent(projects, project)}
                          subprojects={findChildren(projects, project)}
                        />
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </>
        )}
      </div>
    </section>
  );
}
