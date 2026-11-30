/** Size limits of the brief (§3): whole dist ≤ 15 MB, first load of the home page ≤ 1500 KB uncompressed. */
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { DATASETS, VIEWPORTS, baseUrl } from './datasets';

const MB = 1024 * 1024;
const KB = 1024;

function folderSize(dir: string): number {
  return readdirSync(dir).reduce((sum, entry) => {
    const path = join(dir, entry);
    const stat = statSync(path);
    return sum + (stat.isDirectory() ? folderSize(path) : stat.size);
  }, 0);
}

test('whole dist is at most 15 MB', () => {
  const size = folderSize('dist');
  test.info().annotations.push({ type: 'dist size', description: `${(size / KB).toFixed(1)} KB` });
  expect(size).toBeLessThanOrEqual(15 * MB);
});

for (const dataset of DATASETS) {
  for (const viewport of VIEWPORTS) {
    test(`first load of the home page ≤ 1500 KB (${dataset.name}, ${viewport.width}px)`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      let bytes = 0;
      page.on('response', async (response) => {
        // Images referenced by the data do not count (brief §3). Build images live
        // in assets/, stickers/ and bg/; anything else that is an image came from the data.
        const path = new URL(response.url()).pathname;
        const buildFile =
          path.startsWith('/assets/') || path.startsWith('/stickers/') || path.startsWith('/bg/');
        if (response.request().resourceType() === 'image' && !buildFile) return;
        try {
          bytes += (await response.body()).length;
        } catch {
          // Redirects and aborted requests have no body.
        }
      });
      await page.goto(`${baseUrl(dataset)}/`, { waitUntil: 'networkidle' });
      test.info().annotations.push({
        type: 'first load',
        description: `${(bytes / KB).toFixed(1)} KB`,
      });
      expect(bytes).toBeLessThanOrEqual(1500 * KB);
    });
  }
}
