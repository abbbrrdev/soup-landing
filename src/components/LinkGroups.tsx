import type { SiteLink } from '../data/types';
import { groupLinksByKind } from '../lib/linkKinds';

import { SafeLink } from './LinkList';

import styles from './LinkGroups.module.css';

interface LinkGroupsProps {
  links: SiteLink[];
}

/** Links as rows: a mono kind label ("DOCS", "COMMUNITY") and that kind's links. */
export function LinkGroups({ links }: LinkGroupsProps) {
  const groups = groupLinksByKind(links);
  if (groups.length === 0) return null;
  return (
    <dl className={styles.groups}>
      {groups.map((group) => (
        <div key={group.label} className={styles.row}>
          <dt>{group.label}</dt>
          <dd>
            <ul className={styles.list}>
              {group.links.map((link, i) => (
                <li key={i} className={styles.item}>
                  <SafeLink link={link} />
                </li>
              ))}
            </ul>
          </dd>
        </div>
      ))}
    </dl>
  );
}
