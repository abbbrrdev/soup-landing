/**
 * Back to the top of the current page without touching the hash (the hash is
 * the route, so an in-page '#top' link would navigate away from a project page).
 * Focus moves to the page heading so keyboard users land there too.
 */
export function scrollToTop(): void {
  const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top: 0, behavior: smooth ? 'smooth' : 'auto' });
  document.getElementById('page-title')?.focus({ preventScroll: true });
}
