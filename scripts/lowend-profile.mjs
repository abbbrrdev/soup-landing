/**
 * A weak phone swiping fast through the home page, measured: Chromium at
 * 390×844 with touch, CPU 6× slower (CDP), touch flicks to the end of the page.
 *
 *   node scripts/lowend-profile.mjs <url> <label> [outDir] [rate]
 *
 * Prints the long tasks (> 50ms) and long animation frames (> 80ms, with the
 * scripts in them) during the swipe, the blocks that stayed hidden longer
 * than 150ms after coming on screen and whether lite mode switched on. Writes
 * <label>.trace.json (open it in DevTools → Performance) and <label>.png, the
 * frame timeline of the swipe.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { chromium, devices } from '@playwright/test';

const [url, label = 'run', outDir = 'test-results/lowend', rateArg = '6'] = process.argv.slice(2);
if (!url) {
  console.error('usage: node scripts/lowend-profile.mjs <url> <label> [outDir] [rate]');
  process.exit(1);
}
const rate = Number(rateArg);
mkdirSync(outDir, { recursive: true });

const pixel = devices['Pixel 7'];
const browser = await chromium.launch();
const context = await browser.newContext({
  userAgent: pixel.userAgent,
  deviceScaleFactor: pixel.deviceScaleFactor,
  isMobile: true,
  hasTouch: true,
  viewport: { width: 390, height: 844 },
});
const page = await context.newPage();

await page.addInitScript(() => {
  try {
    sessionStorage.setItem('intro-seen', '1');
  } catch {
    // no storage
  }
  const m = { on: false, frames: [], loaf: [], longTasks: [], late: [] };
  window.__profile = m;
  const observe = (type, fn) => {
    try {
      new PerformanceObserver((list) => m.on && list.getEntries().forEach(fn)).observe({ type });
    } catch {
      // not supported
    }
  };
  observe('longtask', (e) => m.longTasks.push(Math.round(e.duration)));
  observe('long-animation-frame', (e) =>
    m.loaf.push({
      ms: Math.round(e.duration),
      scripts: e.scripts.map(
        (s) => `${s.invoker} ${(s.sourceURL || '').split('/').pop()} ${Math.round(s.duration)}ms`,
      ),
    }),
  );
  const SELECTOR = '[data-reveal], h1, h2, h3, h4, p, dl > div';
  const entered = new Map();
  const reported = new WeakSet();
  const watched = new WeakSet();
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting && e.boundingClientRect.height > 0) {
        if (!entered.has(e.target)) entered.set(e.target, performance.now());
      } else entered.delete(e.target);
    }
  });
  new MutationObserver(() =>
    document.querySelectorAll(SELECTOR).forEach((el) => {
      if (watched.has(el) || !el.closest('main, footer')) return;
      watched.add(el);
      io.observe(el);
    }),
  ).observe(document, { childList: true, subtree: true });
  let last = 0;
  const tick = (now) => {
    if (m.on && last) m.frames.push(Math.round(now - last));
    last = now;
    if (m.on) {
      for (const [el, since] of entered) {
        if (reported.has(el)) continue;
        const hidden =
          el.classList.contains('rv-wait') || el.querySelector(':scope > .rv-cover') !== null;
        if (hidden && now - since > 150) {
          reported.add(el);
          m.late.push(
            `${el.tagName.toLowerCase()} "${(el.textContent ?? '').trim().slice(0, 30)}"`,
          );
        }
      }
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
});

const cdp = await context.newCDPSession(page);
await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForTimeout(600);
await cdp.send('Emulation.setCPUThrottlingRate', { rate });
await page.waitForTimeout(3000);
await browser.startTracing(page, { path: join(outDir, `${label}.trace.json`), screenshots: true });
await page.evaluate(() => {
  window.__profile.on = true;
});
for (let i = 0; i < 80; i += 1) {
  const atEnd = await page.evaluate(
    () => scrollY + innerHeight >= document.documentElement.scrollHeight - 2,
  );
  if (atEnd) break;
  await cdp.send('Input.synthesizeScrollGesture', {
    x: 195,
    y: 633,
    yDistance: -1182,
    speed: 5000,
    gestureSourceType: 'touch',
    preventFling: false,
  });
}
await page.waitForTimeout(600);
const m = await page.evaluate(() => ({
  ...window.__profile,
  lite: document.documentElement.classList.contains('fx-lite'),
}));
await browser.stopTracing();
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });

const sorted = [...m.frames].sort((a, b) => a - b);
const pct = (p) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] ?? 0;
const summary = {
  label,
  url,
  cpu: `${rate}x`,
  lite: m.lite,
  frames: m.frames.length,
  frameMedianMs: pct(0.5),
  frameP95Ms: pct(0.95),
  framesOver50ms: m.frames.filter((f) => f > 50).length,
  longTasksOver50ms: m.longTasks,
  longTasksOver100ms: m.longTasks.filter((d) => d > 100),
  longFramesOver80ms: m.loaf.filter((f) => f.ms > 80),
  blocksLateOver150ms: m.late,
};
writeFileSync(join(outDir, `${label}.json`), JSON.stringify(summary, null, 2));
console.log(
  JSON.stringify(
    {
      ...summary,
      longFramesOver80ms: summary.longFramesOver80ms.length,
      blocksLateOver150ms: m.late.length,
    },
    null,
    2,
  ),
);

// The frame timeline as a picture: one bar per frame, 16ms and 50ms lines.
const chart = await context.newPage();
await chart.setViewportSize({ width: 1200, height: 360 });
await chart.setContent(`<body style="margin:0;font:14px system-ui;background:#fff">
<canvas id="c" width="1200" height="360"></canvas></body>`);
await chart.evaluate(
  ({ frames, title }) => {
    const c = document.getElementById('c');
    const ctx = c.getContext('2d');
    const top = 40;
    const h = 280;
    const max = 200;
    const y = (ms) => top + h - (Math.min(ms, max) / max) * h;
    ctx.fillStyle = '#111';
    ctx.fillText(title, 12, 22);
    const w = Math.max(1, (1200 - 24) / Math.max(1, frames.length));
    frames.forEach((ms, i) => {
      ctx.fillStyle = ms > 50 ? '#d33' : ms > 32 ? '#e9a23b' : '#3a8';
      ctx.fillRect(12 + i * w, y(ms), Math.max(1, w - 0.5), top + h - y(ms));
    });
    for (const [ms, label] of [
      [16.7, '60 fps'],
      [50, '50 ms'],
      [100, '100 ms'],
    ]) {
      ctx.strokeStyle = '#999';
      ctx.beginPath();
      ctx.moveTo(12, y(ms));
      ctx.lineTo(1188, y(ms));
      ctx.stroke();
      ctx.fillStyle = '#666';
      ctx.fillText(label, 1130, y(ms) - 4);
    }
  },
  {
    frames: m.frames,
    title: `${label} · CPU ${rate}× · ${m.frames.length} frames · median ${summary.frameMedianMs}ms · p95 ${summary.frameP95Ms}ms · long tasks >100ms: ${summary.longTasksOver100ms.length} · late blocks: ${m.late.length}${m.lite ? ' · lite' : ''}`,
  },
);
await chart.screenshot({ path: join(outDir, `${label}.png`) });
await browser.close();
