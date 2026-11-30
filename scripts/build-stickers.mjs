#!/usr/bin/env node
/**
 * Builds the sticker assets used by the site from assets-src/stickers/*.webm
 * (VP9 with alpha, 512px, ~3 s; the Soup community Telegram pack).
 *
 * For every sticker in STICKERS:
 *   public/stickers/<name>.webp  — one still frame, 160px, lossy WebP with alpha (~4 KB)
 *   public/stickers/<name>.webm  — the original animation, copied as is (loaded only on hover)
 *
 * Requires ffmpeg (with libvpx) and cwebp: `brew install ffmpeg webp`.
 * Run: npm run build:stickers
 */
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SRC_DIR = 'assets-src/stickers';
const OUT_DIR = 'public/stickers';
const SIZE = 160;

/**
 * name → { n: number in the source file name, at?: still-frame time in seconds }.
 * Without `at` the last frame is used; `at` is set where the last frame is mid-animation.
 */
const STICKERS = {
  // Status stickers
  'it-works': { n: 2, at: 2.25 },
  'on-it': { n: 8, at: 2.5 },
  'let-it-cook': { n: 18 },
  gn: { n: 23 },
  // Decor
  'you-got-this': { n: 17 },
  lol: { n: 20, at: 1.25 },
  fast: { n: 36, at: 0.5 },
  bot: { n: 30, at: 0.5 },
  coffee: { n: 3 },
  ai: { n: 28, at: 0.5 },
  lora: { n: 29, at: 0.5 },
  xp: { n: 32, at: 0.5 },
  run: { n: 37, at: 0.5 },
};

function run(cmd, args) {
  try {
    execFileSync(cmd, args, { stdio: ['ignore', 'ignore', 'pipe'] });
  } catch (error) {
    if (error.code === 'ENOENT') {
      console.error(`${cmd} not found. Install it with: brew install ffmpeg webp`);
      process.exit(1);
    }
    throw error;
  }
}

mkdirSync(OUT_DIR, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), 'stickers-'));

try {
  for (const [name, { n, at }] of Object.entries(STICKERS)) {
    const src = join(SRC_DIR, n === 0 ? 'sticker.webm' : `sticker${n}.webm`);
    const png = join(tmp, `${name}.png`);
    const seek = at === undefined ? ['-sseof', '-0.3'] : ['-ss', String(at)];
    // libvpx-vp9 must be forced as the decoder, otherwise ffmpeg drops the alpha channel.
    run('ffmpeg', [
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-c:v',
      'libvpx-vp9',
      ...seek,
      '-i',
      src,
      '-frames:v',
      '1',
      '-update',
      '1',
      '-vf',
      `scale=${SIZE}:${SIZE}:flags=lanczos`,
      '-pix_fmt',
      'rgba',
      png,
    ]);
    const webp = join(OUT_DIR, `${name}.webp`);
    run('cwebp', ['-quiet', '-q', '82', '-alpha_q', '90', '-m', '6', png, '-o', webp]);
    copyFileSync(src, join(OUT_DIR, `${name}.webm`));
    console.log(`${name.padEnd(14)} #${String(n).padEnd(3)} webp ${statSync(webp).size} B`);
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
