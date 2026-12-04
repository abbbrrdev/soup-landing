/**
 * After a scroll to an in-page anchor: focus goes to that section's heading
 * (its aria-labelledby, else its first heading, else the target itself),
 * without scrolling again, so a screen reader starts reading there.
 */
export function focusSection(target: HTMLElement): void {
  const labelledBy = target.getAttribute('aria-labelledby')?.split(/\s+/)[0];
  const heading =
    (labelledBy ? document.getElementById(labelledBy) : null) ??
    target.querySelector<HTMLElement>('h1, h2, h3');
  const el = heading ?? target;
  if (el !== target && !el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
  el.focus({ preventScroll: true });
}
