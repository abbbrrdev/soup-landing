import type { Site } from '../../data/types';

import { Chapters } from './Chapters';
import { ComingNext } from './ComingNext';
import { CompanyMap } from './CompanyMap';
import { DotName } from './DotName';
import { NightCatalog } from './NightCatalog';
import { StartCta } from './StartCta';
import { Statement } from './Statement';
import { TagRibbon } from './TagRibbon';

/**
 * The detailed sections of the home page, below the first screen. Loaded as
 * their own chunk (see HomePage), so the hero only waits for the code it needs.
 */

interface StoryProps {
  site: Site;
}

/** Between the hero and the list of projects: what the company makes, its tags, the map, the chapters. */
export function StoryTop({ site }: StoryProps) {
  return (
    <>
      <Statement company={site.company} />
      <TagRibbon projects={site.projects} />
      <CompanyMap company={site.company} projects={site.projects} />
      <Chapters projects={site.projects} />
    </>
  );
}

/** After the list of projects: every link in the night scene, then the command to start with. */
export function StoryBottom({ site }: StoryProps) {
  return (
    <>
      <NightCatalog company={site.company} projects={site.projects} />
      <StartCta company={site.company} projects={site.projects} />
      <ComingNext projects={site.projects} />
    </>
  );
}

/** After About: the company name in dots. */
export function StoryEnd({ site }: StoryProps) {
  return <DotName name={site.company.name} />;
}
