import type { Status } from '../data/types';
import { isKnownStatus, statusLabel } from '../lib/status';

import styles from './StatusBadge.module.css';

interface StatusBadgeProps {
  status: Status;
  statusNote?: string | undefined;
}

export function StatusBadge({ status, statusNote }: StatusBadgeProps) {
  const known = isKnownStatus(status);
  return (
    <span
      className={styles.badge}
      data-status={known ? status : 'other'}
      title={!known ? `Unrecognized status: ${status}` : undefined}
    >
      <span className={styles.dot} aria-hidden="true" />
      <span className={styles.label} dir="auto">
        {statusLabel(status)}
      </span>
      {statusNote ? (
        <>
          <span className={styles.sep} aria-hidden="true">
            ·
          </span>
          <span className={styles.note} dir="auto">
            {statusNote}
          </span>
        </>
      ) : null}
    </span>
  );
}
