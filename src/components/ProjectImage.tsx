import { useState } from 'react';

import styles from './ProjectImage.module.css';

interface ProjectImageProps {
  src: string;
  alt: string;
}

/** A local project image; if the file is missing the whole block disappears, leaving no gap. */
export function ProjectImage({ src, alt }: ProjectImageProps) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <figure className={styles.figure} data-reveal="card">
      <img
        className={styles.image}
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
      />
    </figure>
  );
}
