import type { Project } from '../../data/types';
import { presentStatuses, statusMeaning } from '../../lib/status';
import { StatusBadge } from '../../components/StatusBadge';
import { usePixelAssemble } from '../../lib/pixelAssemble';
import styles from './StatusLegend.module.css';

interface StatusLegendProps {
  projects: Project[];
}

/** Plain-words key for every status that actually appears in the data. */
export function StatusLegend({ projects }: StatusLegendProps) {
  const statuses = presentStatuses(projects);
  const assemble = usePixelAssemble<HTMLDivElement>();
  if (statuses.length === 0) return null;

  return (
    <div ref={assemble} className={styles.legend}>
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
