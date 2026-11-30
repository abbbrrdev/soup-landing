import type { MouseEvent } from 'react';

/**
 * "Skip to content". Handled in script because the hash is the route here:
 * a plain '#main' link would leave a project page.
 */
function skip(event: MouseEvent<HTMLAnchorElement>) {
  event.preventDefault();
  const main = document.getElementById('main');
  if (!main) return;
  main.focus({ preventScroll: true });
  main.scrollIntoView({ block: 'start' });
}

export function SkipLink() {
  return (
    <a className="skipLink" href="#main" onClick={skip}>
      Skip to content
    </a>
  );
}
