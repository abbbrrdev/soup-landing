export type KnownStatus = 'released' | 'beta' | 'in_development' | 'archived';

/** Any status string the data may carry; unknown values are shown as given. */
export type Status = KnownStatus | (string & {});

export type KnownLinkKind =
  'site' | 'docs' | 'github' | 'download' | 'paper' | 'video' | 'community' | 'social';

export type LinkKind = KnownLinkKind | (string & {});

export interface SiteLink {
  kind: LinkKind;
  label: string | undefined;
  url: string;
}

export interface Highlight {
  value: string;
  label: string | undefined;
}

export interface Feature {
  title: string;
  text: string | undefined;
}

export interface Company {
  name: string;
  tagline: string | undefined;
  about: string[] | undefined;
  contactEmail: string | undefined;
  links: SiteLink[];
}

export interface Project {
  id: string;
  name: string;
  tagline: string | undefined;
  summary: string | undefined;
  description: string[] | undefined;
  audience: string | undefined;
  status: Status;
  statusNote: string | undefined;
  category: string | undefined;
  tags: string[];
  license: string | undefined;
  install: string | undefined;
  links: SiteLink[];
  highlights: Highlight[];
  features: Feature[];
  image: string | undefined;
  parent: string | undefined;
  featured: boolean;
  updated: string | undefined;
}

export interface Site {
  company: Company;
  projects: Project[];
}
