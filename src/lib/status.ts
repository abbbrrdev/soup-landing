import type { KnownStatus, Project, Status } from '../data/types';

interface StatusMeta {
  /** Short badge label. */
  label: string;
  /** Plain-words meaning for non-technical readers (legend, "Can I use it?"). */
  meaning: string;
  /** Group heading on the home page. */
  group: string;
  /** Phrase used in the hero summary line: "2 in beta". */
  summary: string;
  /** Sticker name in public/stickers. */
  sticker: string;
}

export const STATUS_ORDER: readonly KnownStatus[] = [
  'released',
  'beta',
  'in_development',
  'archived',
];

const META: Record<KnownStatus, StatusMeta> = {
  released: {
    label: 'Released',
    meaning: 'Ready to use today',
    group: 'Available today',
    summary: 'available today',
    sticker: 'it-works',
  },
  beta: {
    label: 'Beta',
    meaning: 'Usable now, still changing',
    group: 'Beta',
    summary: 'in beta',
    sticker: 'on-it',
  },
  in_development: {
    label: 'In development',
    meaning: 'Not available yet',
    group: 'In development',
    summary: 'in development',
    sticker: 'let-it-cook',
  },
  archived: {
    label: 'Archived',
    meaning: 'No longer maintained',
    group: 'Archived',
    summary: 'archived',
    sticker: 'gn',
  },
};

export const OTHER_STATUS_MEANING = 'Status as given';

export function isKnownStatus(status: Status): status is KnownStatus {
  return Object.prototype.hasOwnProperty.call(META, status);
}

export function statusMeta(status: Status): StatusMeta | undefined {
  return isKnownStatus(status) ? META[status] : undefined;
}

/** Badge text: the known label, or the raw value as given. */
export function statusLabel(status: Status): string {
  return statusMeta(status)?.label ?? status;
}

export function statusMeaning(status: Status): string {
  return statusMeta(status)?.meaning ?? OTHER_STATUS_MEANING;
}

export interface SummaryPart {
  /** 'total', a known status, or 'other'. */
  key: string;
  text: string;
}

/**
 * "4 projects · 1 available today · 2 in beta · 1 in development".
 * Counts every project (children included); only non-empty groups are listed,
 * unknown statuses are folded into "N other".
 */
export function summarizeStatuses(projects: readonly Project[]): SummaryPart[] {
  const total = projects.length;
  const parts: SummaryPart[] = [
    { key: 'total', text: `${total} ${total === 1 ? 'project' : 'projects'}` },
  ];
  for (const status of STATUS_ORDER) {
    const count = projects.filter((p) => p.status === status).length;
    if (count > 0) parts.push({ key: status, text: `${count} ${META[status].summary}` });
  }
  const other = projects.filter((p) => !isKnownStatus(p.status)).length;
  if (other > 0) parts.push({ key: 'other', text: `${other} other` });
  return parts;
}

/** Distinct statuses present in the data, known ones first in their usual order. */
export function presentStatuses(projects: readonly Project[]): Status[] {
  const known = STATUS_ORDER.filter((s) => projects.some((p) => p.status === s));
  const other: Status[] = [];
  for (const p of projects) {
    if (!isKnownStatus(p.status) && !other.includes(p.status)) other.push(p.status);
  }
  return [...known, ...other];
}
