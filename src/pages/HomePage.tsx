import { lazy, Suspense } from 'react';

import { PixelEdge } from '../components/PixelEdge';
import type { Site } from '../data/types';
import { hasAbout } from '../lib/home/about';

import { About } from './home/About';
import { Hero } from './home/Hero';
import { ProjectsSection } from './home/ProjectsSection';
import { story } from './home/storyChunk';

const StoryTop = lazy(() => story.then((m) => ({ default: m.StoryTop })));
const StoryBottom = lazy(() => story.then((m) => ({ default: m.StoryBottom })));
const StoryEnd = lazy(() => story.then((m) => ({ default: m.StoryEnd })));

interface HomePageProps {
  site: Site;
}

/**
 * Home: hero → what the company makes → the company map → a chapter per
 * project → every project by group (always in the main chunk: every project is
 * on the page at first load) → every link in a night scene → the install
 * command to start with → About (when the data has anything for it).
 */
export function HomePage({ site }: HomePageProps) {
  const { company, projects } = site;

  return (
    <main id="main" tabIndex={-1}>
      <Hero site={site} />
      {/* Holds the space while the chunk arrives, so the projects below never jump up into view. */}
      <Suspense fallback={<div style={{ minHeight: '100vh' }} />}>
        <StoryTop site={site} />
      </Suspense>
      <ProjectsSection projects={projects} />
      <Suspense fallback={null}>
        <StoryBottom site={site} />
      </Suspense>
      {/* No about text, email or link: no About section at all (and no sky edge into it). */}
      {hasAbout(company) ? (
        <>
          <PixelEdge fill="var(--sky-pic)" />
          <About company={company} />
        </>
      ) : null}
      <Suspense fallback={null}>
        <StoryEnd site={site} />
      </Suspense>
    </main>
  );
}
