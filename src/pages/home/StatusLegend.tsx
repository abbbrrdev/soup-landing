import { StatusBadge } from '../../components/StatusBadge';
import type { Project } from '../../data/types';
import { presentStatuses, statusMeaning } from '../../lib/status';

import styles from './StatusLegend.module.css';

interface StatusLegendProps {
  projects: Project[];
}

/** Plain-words key for every status that actually appears in the data. */
export function StatusLegend({ projects }: StatusLegendProps) {
  const statuses = presentStatuses(projects);
  if (statuses.length === 0) return null;

  return (
    <div data-reveal="card" className={styles.legend}>
      <h3 className={styles.title}>How to read the status</h3>
      <dl className={styles.list}>
        {statuses.map((status) => (
          <div key={status} className={styles.item}>
            <dt>
              <StatusBadge status={status} />
            </dt>
            <dd>{statusMeaning(status)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
