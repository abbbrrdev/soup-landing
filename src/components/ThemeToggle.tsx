import { useTheme } from '../lib/useTheme';
import { warmOtherThemePicture } from '../lib/warmOtherTheme';

import styles from './ThemeToggle.module.css';

export function ThemeToggle() {
  const { isDark, toggle } = useTheme();
  const label = isDark ? 'Switch to light theme' : 'Switch to dark theme';

  return (
    <button
      type="button"
      className={`${styles.toggle} glass`}
      // Intent to switch: get the other theme's hero picture ready now.
      onPointerEnter={warmOtherThemePicture}
      onPointerDown={warmOtherThemePicture}
      onFocus={warmOtherThemePicture}
      onClick={(event) => {
        const box = event.currentTarget.getBoundingClientRect();
        toggle({ x: box.left + box.width / 2, y: box.top + box.height / 2 });
      }}
      aria-label={label}
      title={label}
    >
      <svg
        viewBox="0 0 16 16"
        width="16"
        height="16"
        aria-hidden="true"
        shapeRendering="crispEdges"
      >
        {isDark ? (
          // Pixel sun
          <path
            fill="currentColor"
            d="M7 0h2v2H7zM7 14h2v2H7zM0 7h2v2H0zM14 7h2v2h-2zM2 2h2v2H2zM12 2h2v2h-2zM2 12h2v2H2zM12 12h2v2h-2zM5 4h6v1h1v6h-1v1H5v-1H4V5h1z"
          />
        ) : (
          // Pixel moon
          <path
            fill="currentColor"
            d="M6 1h4v1H8v1H7v2H6v6h1v1h1v1h3v1h1v1H6v-1H4v-1H3v-2H2V5h1V3h1V2h2z"
          />
        )}
      </svg>
    </button>
  );
}
