import { useId } from 'react';

import type { ProjectFilters as Filters } from '../../lib/filterProjects';
import type { ProjectGroup } from '../../lib/groupProjects';

import styles from './ProjectFilters.module.css';

interface ProjectFiltersProps {
  filters: Filters;
  onChange: (filters: Filters) => void;
  /** Status groups over ALL projects, for the status buttons and their counts. */
  groups: ProjectGroup[];
  categories: string[];
  shown: number;
  total: number;
}

/**
 * Search + status + category. Pure page state: nothing goes into the URL
 * hash (the hash is the route). Everything is shown by default.
 */
export function ProjectFilters({
  filters,
  onChange,
  groups,
  categories,
  shown,
  total,
}: ProjectFiltersProps) {
  const searchId = useId();
  const categoryId = useId();
  const statusLabelId = useId();

  return (
    <div className={styles.bar} data-reveal="group" role="search" aria-label="Find a project">
      <div className={styles.search}>
        <label htmlFor={searchId} className={styles.label}>
          Search
        </label>
        <input
          id={searchId}
          className={styles.input}
          type="search"
          placeholder="Name, purpose, audience, tag…"
          autoComplete="off"
          spellCheck={false}
          value={filters.query}
          onChange={(e) => onChange({ ...filters, query: e.target.value })}
        />
      </div>

      {groups.length > 1 ? (
        <div className={styles.field}>
          <span id={statusLabelId} className={styles.label}>
            Status
          </span>
          <div className={styles.chips} role="group" aria-labelledby={statusLabelId}>
            <button
              type="button"
              className={styles.chip}
              aria-pressed={filters.status === ''}
              onClick={() => onChange({ ...filters, status: '' })}
            >
              All <span className={styles.count}>{total}</span>
            </button>
            {groups.map((group) => (
              <button
                key={group.key}
                type="button"
                className={styles.chip}
                data-status={group.key}
                aria-pressed={filters.status === group.key}
                onClick={() =>
                  onChange({ ...filters, status: filters.status === group.key ? '' : group.key })
                }
              >
                <span className={styles.dot} aria-hidden="true" />
                {group.label} <span className={styles.count}>{group.projects.length}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {categories.length > 1 ? (
        <div className={styles.field}>
          <label htmlFor={categoryId} className={styles.label}>
            Category
          </label>
          {/* Own chevron (the wrapper's ::after); a long category is cut with an
              ellipsis in the closed select, the options show it in full. */}
          <span className={styles.selectWrap}>
            <select
              id={categoryId}
              className={styles.select}
              value={filters.category}
              title={filters.category || 'All categories'}
              onChange={(e) => onChange({ ...filters, category: e.target.value })}
            >
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </span>
        </div>
      ) : null}

      <p className={styles.result} aria-live="polite" aria-atomic="true">
        {shown === total
          ? `Showing all ${total} ${total === 1 ? 'project' : 'projects'}`
          : `Showing ${shown} of ${total} ${total === 1 ? 'project' : 'projects'}`}
      </p>
    </div>
  );
}
