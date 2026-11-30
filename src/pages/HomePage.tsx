import type { Site } from '../data/types';
import { PixelDivider } from '../components/PixelDivider';
import { Hero } from './home/Hero';
import { ProjectsSection } from './home/ProjectsSection';
import { About } from './home/About';

interface HomePageProps {
  site: Site;
}

/** Home: hero with the company map → status legend + every project by group → About. */
export function HomePage({ site }: HomePageProps) {
  const { company, projects } = site;

  return (
    <main id="main" tabIndex={-1}>
      <Hero site={site} />
      <ProjectsSection projects={projects} />
      <PixelDivider fill="var(--sky-pic)" />
      <About company={company} />
    </main>
  );
}
