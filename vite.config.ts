import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import type { HtmlTagDescriptor, Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/**
 * Preloads for the production build, added after Vite has processed index.html
 * so Vite never rewrites them:
 * - ./site.json exactly as loadSite() fetches it (it is replaced after the
 *   build to show another company, so it must not be bundled into assets/);
 * - the hashed Latin Inter file, so the headline font arrives with the CSS.
 */
function preloadPlugin(): Plugin {
  return {
    name: 'preload-data-and-font',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(_html, ctx) {
        const tags: HtmlTagDescriptor[] = [
          {
            tag: 'link',
            attrs: { rel: 'preload', href: './site.json', as: 'fetch', crossorigin: 'anonymous' },
            injectTo: 'head',
          },
        ];
        // Hero picture: the browser would only find it after the JS and site.json,
        // and it is the largest element on the first screen (LCP). One preload per
        // crop × theme; media makes the browser fetch only the matching one.
        // (An explicit theme toggle that disagrees with the system costs one image.)
        for (const theme of ['day', 'night'] as const) {
          const scheme = theme === 'day' ? 'light' : 'dark';
          for (const [crop, small, smallW, fullW, width] of [
            ['9x16', '600', 600, 941, '(max-width: 1023px)'],
            ['16x9', '1024', 1024, 1672, '(min-width: 1024px)'],
          ] as const) {
            const base = `./bg/${theme}-${crop}`;
            tags.push({
              tag: 'link',
              attrs: {
                rel: 'preload',
                as: 'image',
                type: 'image/avif',
                fetchpriority: 'high',
                imagesrcset: `${base}-${small}.avif ${smallW}w, ${base}.avif ${fullW}w`,
                imagesizes: '100vw',
                media: `${width} and (prefers-color-scheme: ${scheme})`,
              },
              injectTo: 'head',
            });
          }
        }
        const font = Object.values(ctx.bundle ?? {}).find(
          (chunk) =>
            chunk.type === 'asset' && (chunk.names ?? [chunk.name]).includes('inter-latin.woff2'),
        );
        if (font) {
          tags.push({
            tag: 'link',
            attrs: {
              rel: 'preload',
              href: `./${font.fileName}`,
              as: 'font',
              type: 'font/woff2',
              crossorigin: 'anonymous',
            },
            injectTo: 'head',
          });
        }
        return tags;
      },
    },
  };
}

/**
 * Content-Security-Policy for the production build, as a <meta> (static
 * hosting such as GitHub Pages sets no headers). The one inline script (the
 * theme set before the first paint, in index.html) is allowed by its SHA-256,
 * computed here from the final HTML, so editing it can never break the policy.
 * Styles need 'unsafe-inline' for React's style attributes. The policy also
 * guarantees the site never talks to another host. Not in dev: HMR injects
 * scripts of its own.
 */
function cspPlugin(): Plugin {
  return {
    name: 'content-security-policy',
    apply: 'build',
    enforce: 'post',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        const hashes = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
          ([, body]) =>
            `'sha256-${createHash('sha256')
              .update(body ?? '')
              .digest('base64')}'`,
        );
        const policy = [
          "default-src 'self'",
          `script-src 'self' ${hashes.join(' ')}`.trim(),
          "style-src 'self' 'unsafe-inline'",
          "img-src 'self' data: blob:",
          "font-src 'self'",
          "connect-src 'self'",
          "media-src 'self'",
          "object-src 'none'",
          "base-uri 'self'",
          "form-action 'none'",
        ].join('; ');
        return html.replace(
          /<meta charset="UTF-8" \/>/,
          (charset) =>
            `${charset}\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`,
        );
      },
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), preloadPlugin(), cspPlugin()],
  build: {
    target: 'es2019',
    assetsInlineLimit: 0,
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts'],
    globals: true,
  },
});
