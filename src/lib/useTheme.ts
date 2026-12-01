import { useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';

import { type Point, switchThemeFrom } from './fx/themeTransition';

type ThemeChoice = 'light' | 'dark' | null;

const STORAGE_KEY = 'theme';

function readStored(): ThemeChoice {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null;
  }
}

function systemPrefersDark(): boolean {
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

/**
 * The one source of truth: the data-theme attribute on <html>. It is always
 * set — by the boot script in index.html before the first paint (the stored
 * choice, else the system theme), then by the toggle, and by a system change
 * while there is no stored choice. Everything else reads it.
 */
function currentIsDark(): boolean {
  const attr = document.documentElement.getAttribute('data-theme');
  if (attr === 'light' || attr === 'dark') return attr === 'dark';
  // Only before the boot script ran (never in practice).
  return systemPrefersDark();
}

/*
 * One store for "is the page dark now", shared by every reader. It changes when
 * the data-theme attribute or the system preference changes, and — on a switch
 * from the toggle — synchronously inside the switch (notifyTheme in a
 * flushSync), so every reader re-renders and redraws (canvases, the hero
 * layer) before the transition starts animating, never during it.
 */
const listeners = new Set<() => void>();

function notifyTheme(): void {
  for (const listener of listeners) listener();
}

let watching = false;

function watchTheme(): void {
  if (watching) return;
  watching = true;
  new MutationObserver(notifyTheme).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });
  // The system theme matters only while the visitor has not chosen one; it
  // reaches everyone through the attribute, like every other change.
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (!readStored()) {
      document.documentElement.setAttribute('data-theme', systemPrefersDark() ? 'dark' : 'light');
    }
  });
}

function subscribeTheme(listener: () => void): () => void {
  watchTheme();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Read-only view of the theme for components other than the toggle (the hero
 * scene, pixel edges, canvases): follows the data-theme attribute and the
 * system preference.
 */
export function useIsDark(): boolean {
  return useSyncExternalStore(subscribeTheme, currentIsDark);
}

/**
 * The toggle: an explicit light/dark choice, stored, that overrides the system
 * theme. `toggle(origin)` switches with the pixel-circle transition from that
 * point (lib/fx/themeTransition) where supported. The attribute changes inside
 * the transition's update, and every reader re-renders synchronously there
 * (flushSync), so the new theme is complete before anything animates.
 */
export function useTheme(): { isDark: boolean; toggle: (origin?: Point) => void } {
  const isDark = useIsDark();

  function toggle(origin?: Point) {
    const next = currentIsDark() ? 'light' : 'dark';
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Storage may be unavailable (private mode); the toggle still works for this load.
    }
    const apply = () => {
      document.documentElement.setAttribute('data-theme', next);
      flushSync(notifyTheme);
    };
    if (origin) switchThemeFrom(origin, apply);
    else apply();
  }

  return { isDark, toggle };
}
