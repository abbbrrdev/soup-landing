/**
 * Fetches and decodes the hero picture of the other theme before the switch
 * (on hover or focus of the theme button), so the switch itself never waits
 * for a download or a decode. The URL is the one the browser already chose
 * for this theme (same crop, size and format), with day ↔ night swapped.
 */
const warmed = new Set<string>();

export function warmOtherThemePicture(): void {
  const images = document.querySelectorAll<HTMLImageElement>('[data-theme-scene] picture img');
  for (const img of Array.from(images)) {
    const current = img.currentSrc;
    if (!current || current.startsWith('data:')) continue;
    const other = /\/day-/.test(current)
      ? current.replace('/day-', '/night-')
      : current.replace('/night-', '/day-');
    if (other === current || warmed.has(other)) continue;
    warmed.add(other);
    const probe = new Image();
    probe.decoding = 'async';
    probe.src = other;
    probe.decode().catch(() => {
      // A failed warm-up only means the switch loads it as before.
    });
  }
}
