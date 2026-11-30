import { defineConfig, devices } from '@playwright/test';
import { DATASETS } from './tests/e2e/datasets';

/**
 * One static server per data set, each on a copy of dist/ with site.json
 * replaced — the same check the judges run. `npm run test:e2e` builds first.
 */
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  reporter: [['list']],
  use: {
    ...devices['Desktop Chrome'],
    serviceWorkers: 'block',
  },
  webServer: DATASETS.map((d) => ({
    command: `node tests/e2e/serve-dataset.mjs ${d.file} ${d.port}`,
    url: `http://127.0.0.1:${d.port}/`,
    reuseExistingServer: false,
    stdout: 'ignore' as const,
  })),
});
