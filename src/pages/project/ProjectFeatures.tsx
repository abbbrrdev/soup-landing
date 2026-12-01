import { FeatureSteps } from '../../components/FeatureSteps';
import { SafeText } from '../../components/SafeText';
import type { Feature } from '../../data/types';

import styles from './ProjectPage.module.css';

/** One feature: a paragraph; two to four: numbered steps. (Five and more: FeatureExplorer.) */
export function ProjectFeatures({ features }: { features: Feature[] }) {
  const [only] = features;

  return (
    <section
      className={styles.section}
      aria-labelledby="features-title"
      data-index="What it can do"
    >
      <h2 id="features-title" className={styles.sectionTitle}>
        What it can do
      </h2>
      {features.length === 1 && only ? (
        <div className={styles.feature}>
          <SafeText as="h3" className={styles.featureTitle}>
            {only.title}
          </SafeText>
          {only.text ? <SafeText as="p">{only.text}</SafeText> : null}
        </div>
      ) : (
        <FeatureSteps features={features} />
      )}
    </section>
  );
}
