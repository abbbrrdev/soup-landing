import type { Project } from '../../data/types';
import { chapterProjects } from '../../lib/home/picks';

import { Chapter } from './Chapter';
import { SectionHead } from './SectionHead';

import styles from './Chapters.module.css';

interface ChaptersProps {
  projects: Project[];
}

/** Numbered chapters, one per project (≤ 6) or per featured project; text and a data-built "window" alternate sides. */
export function Chapters({ projects }: ChaptersProps) {
  const chapters = chapterProjects(projects);
  if (chapters.length === 0) return null;
  return (
    <section className={styles.section} aria-labelledby="chapters-title" data-index="Up close">
      <SectionHead
        eyebrow="Up close"
        id="chapters-title"
        title={chapters.length === 1 ? 'One project, in detail.' : 'Project by project.'}
        muted="What it does, who it is for, and how to start."
      />
      <div className={styles.list}>
        {chapters.map((project, i) => (
          <Chapter key={project.id} project={project} index={i} />
        ))}
      </div>
    </section>
  );
}
