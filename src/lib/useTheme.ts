import { useEffect, useState } from 'react';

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

/** The theme in effect right now: explicit attribute, then the stored choice, then the system. */
function currentIsDark(): boolean {
  const attr = document.documentElement.getAttribute('data-theme');
  if (attr === 'light' || attr === 'dark') return attr === 'dark';
  const stored = readStored();
  return stored ? stored === 'dark' : systemPrefersDark();
}

/**
 * Read-only view of the theme for components other than the toggle (the hero
 * scene): follows the data-theme attribute and the system preference.
 */
export function useIsDark(): boolean {
  const [isDark, setIsDark] = useState(currentIsDark);

  useEffect(() => {
    const update = () => setIsDark(currentIsDark());
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });
    const mql = window.matchMedia('(prefers-color-scheme: dark)');
    mql.addEventListener('change', update);
    update();
    return () => {
      observer.disconnect();
      mql.removeEventListener('change', update);
    };
  }, []);

  return isDark;
}

/** Explicit light/dark overrides the system theme and persists; default follows the system. */
export function useTheme(): { isDark: boolean; toggle: () => void } {
  const [theme, setTheme] = useState<ThemeChoice>(readStored);

  useEffect(() => {
    const root = document.documentElement;
    if (theme) root.setAttribute('data-theme', theme);
    else root.removeAttribute('data-theme');
  }, [theme]);

  function toggle() {
    setTheme((current) => {
      const effectiveCurrent = current ?? (systemPrefersDark() ? 'dark' : 'light');
      const next = effectiveCurrent === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // Storage may be unavailable (private mode); the toggle still works for this load.
      }
      return next;
    });
  }

  const isDark = theme ? theme === 'dark' : systemPrefersDark();
  return { isDark, toggle };
}
