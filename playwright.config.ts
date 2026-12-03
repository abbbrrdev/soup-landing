import { defineConfig, devices } from '@playwright/test';

import { DATASETS } from './tests/e2e/datasets';

/**
 * One static server per data set, each on a copy of dist/ with site.json
 * replaced: the build as it is deployed. `npm run test:e2e` builds first.
 *
 * Chromium runs every spec. WebKit (desktop Safari and an iPhone) and Firefox
 * run the gate, the empty-block check, the CSP check and the specs about engine-specific behaviour:
 * the theme switch, the hero cards, the reveal, layout stability and picture
 * loading. A 390px Chromium phone runs the touch-scrolling reveal check.
 * The phones and Firefox run the dark-mobile checks (theme of the hero's
 * dissolve, the nav over the hero).
 */
const CROSS_ENGINE =
  /(acceptance|no-empty-blocks|security|theme-switch|hero-cards|reveal|reveal-touch|layout-stability|images|dark-mobile|scroll-return|fx-mode)\.spec\.ts$/;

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
      testMatch:
        /(acceptance|no-empty-blocks|security|reveal|reveal-touch|layout-stability|dark-mobile|scroll-return)\.spec\.ts$/,
    },
    {
      name: 'chromium-mobile',
      use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } },
      testMatch: /(reveal-touch|dark-mobile)\.spec\.ts$/,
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
