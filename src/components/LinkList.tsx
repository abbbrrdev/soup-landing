import type { SiteLink } from '../data/types';
import { linkIcon } from '../lib/linkIcon';
import { kindLabel } from '../lib/linkKinds';
import { safeUrl } from '../lib/safeUrl';

import { LinkIcon } from './LinkIcon';
import { SafeText } from './SafeText';

import styles from './LinkList.module.css';

interface LinkListProps {
  links: SiteLink[];
  className?: string | undefined;
}

export function LinkList({ links, className }: LinkListProps) {
  if (links.length === 0) return null;
  return (
    <ul className={className ? `${styles.list} ${className}` : styles.list} data-reveal="group">
      {links.map((link, index) => (
        <li key={`${link.kind}-${index}`} className={styles.item}>
          <SafeLink link={link} />
        </li>
      ))}
    </ul>
  );
}

export function SafeLink({ link }: { link: SiteLink }) {
  const href = safeUrl(link.url);
  const text = link.label ?? kindLabel(link.kind);
  const isMailto = href?.startsWith('mailto:');
  const icon = linkIcon(link.url, link.kind);

  if (!href) {
    return (
      <span className={styles.unsafe} title="This link was not shown because of its address">
        <SafeText>{text}</SafeText>
      </span>
    );
  }

  return (
    <a
      className={styles.link}
      href={href}
      {...(isMailto ? {} : { target: '_blank', rel: 'noopener noreferrer' })}
    >
      {icon ? <LinkIcon name={icon} /> : null}
      <SafeText className={styles.text}>{text}</SafeText>
    </a>
  );
}
