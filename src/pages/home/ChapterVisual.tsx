import { useState } from 'react';

import { DecorPicture } from '../../components/DecorPicture';
import { InstallCommand } from '../../components/InstallCommand';
import { SafeText } from '../../components/SafeText';
import type { Project } from '../../data/types';
import { decorCycle } from '../../lib/decor';
import { resolveImageSrc } from '../../lib/resolveAsset';

import styles from './ChapterVisual.module.css';

interface ChapterVisualProps {
  project: Project;
  index: number;
}

/** At most this many number tiles on the window; the rest are on the project page. */
const MAX_TILES = 3;

/**
 * The chapter's "window", built from the project's own data: its local image
 * (or, without one, a decorative chapter picture that says nothing about the
 * project), with the key numbers as tiles and the install command as a
 * terminal laid over it.
 */
export function ChapterVisual({ project, index }: ChapterVisualProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const src = imageFailed ? undefined : resolveImageSrc(project.image);
  const fallback = decorCycle('chapter', index);
  const tiles = project.highlights.slice(0, MAX_TILES);
  if (!src && !fallback && tiles.length === 0 && !project.install) return null;

  return (
    <div data-reveal="image" className={styles.frame}>
      <div className={`${styles.window} ragged`} data-has-image={src ? '' : undefined}>
        {src ? (
          <img
            className={styles.image}
            src={src}
            alt={project.name}
            // A data image (not counted in the first load): eager, so the window is never an empty box.
            loading="eager"
            fetchPriority="low"
            decoding="async"
            onError={() => setImageFailed(true)}
          />
        ) : fallback ? (
          <DecorPicture image={fallback} className={styles.decor} />
        ) : null}

        {tiles.length > 0 || project.install ? (
          <div className={styles.overlay}>
            {tiles.length > 0 ? (
              <dl className={styles.tiles}>
                {tiles.map((h, i) => (
                  <div key={i} className={styles.tile}>
                    <dt className={styles.value}>
                      <SafeText>{h.value}</SafeText>
                    </dt>
                    {h.label ? (
                      <dd className={styles.tileLabel}>
                        <SafeText>{h.label}</SafeText>
                      </dd>
                    ) : null}
                  </div>
                ))}
              </dl>
            ) : null}
            {project.install ? <InstallCommand command={project.install} /> : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
