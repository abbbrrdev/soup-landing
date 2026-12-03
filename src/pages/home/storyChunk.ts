import type { Site } from '../../data/types';
import { afterFirstScreen } from '../../lib/afterFirstScreen';

/**
 * The sections below the first screen are one separate chunk, fetched once
 * the hero has been painted (lib/afterFirstScreen), so the hero never waits
 * for it or shares bandwidth with it. Coming back to the home page waits for
 * it too before restoring the scroll position (routing/scrollMemory).
 */
export type StoryPart = (props: { site: Site }) => JSX.Element | null;
const nothing: StoryPart = () => null;

// If the chunk cannot load, the page still has the hero, every project and About.
export const story: Promise<{ StoryTop: StoryPart; StoryBottom: StoryPart; StoryEnd: StoryPart }> =
  afterFirstScreen
    .then(() => import('./HomeStory'))
    .catch(() => ({
      StoryTop: nothing,
      StoryBottom: nothing,
      StoryEnd: nothing,
    }));
