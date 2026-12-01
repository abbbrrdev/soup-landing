import type { Site } from '../../data/types';
import { Statement } from './Statement';
import { CompanyMap } from './CompanyMap';
import { Chapters } from './Chapters';
import { NightCatalog } from './NightCatalog';
import { StartCta } from './StartCta';

/**
 * The detailed sections of the home page, below the first screen. Loaded as
 * their own chunk (see HomePage), so the hero only waits for the code it needs.
 */

interface StoryProps {
  site: Site;
}

/** Between the hero and the list of projects: what the company makes, the map, the chapters. */
export function StoryTop({ site }: StoryProps) {
  return (
    <>
      <Statement company={site.company} />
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
    </>
  );
}
