import { defineConfig, devices } from '@playwright/test';

import { DATASETS } from './tests/e2e/datasets';

/**
 * One static server per data set, each on a copy of dist/ with site.json
 * replaced: the build as it is deployed. `npm run test:e2e` builds first.
 *
 * Chromium runs every spec. WebKit (desktop Safari and an iPhone) and Firefox
 * run the gate, the CSP check and the specs about engine-specific behaviour:
 * the theme switch, the hero cards, the reveal and layout stability.
 */
const CROSS_ENGINE =
  /(acceptance|security|theme-switch|hero-cards|reveal|layout-stability)\.spec\.ts$/;

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  reporter: [['list']],
  use: {
    serviceWorkers: 'block',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] }, testMatch: CROSS_ENGINE },
    {
      name: 'webkit-mobile',
      use: { ...devices['iPhone 15 Pro Max'] },
      testMatch: /(acceptance|security|reveal|layout-stability)\.spec\.ts$/,
    },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] }, testMatch: CROSS_ENGINE },
  ],
  webServer: DATASETS.map((d) => ({
    command: `node tests/e2e/serve-dataset.mjs ${d.file} ${d.port}`,
    url: `http://127.0.0.1:${d.port}/`,
    reuseExistingServer: false,
    stdout: 'ignore' as const,
  })),
});
