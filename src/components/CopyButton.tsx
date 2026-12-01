import { useEffect, useRef, useState } from 'react';

import styles from './CopyButton.module.css';

interface CopyButtonProps {
  value: string;
  /** Visible word ("Copy", "Copy all"). */
  label?: string;
  /** Accessible name when the visible word is not enough ("Copy line 2"). */
  ariaLabel?: string;
  size?: 'normal' | 'small';
}

export function CopyButton({ value, label = 'Copy', ariaLabel, size = 'normal' }: CopyButtonProps) {
  const [copied, setCopied] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(timeoutRef.current), []);

  async function handleClick() {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
      } else {
        throw new Error('no clipboard api');
      }
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = value;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopied(true);
    clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => setCopied(false), 1800);
  }

  return (
    <button
      type="button"
      className={styles.button}
      data-size={size}
      aria-label={ariaLabel}
      onClick={handleClick}
    >
      {copied ? 'Copied' : label}
      <span className="visuallyHidden" aria-live="polite">
        {copied ? 'Copied' : ''}
      </span>
    </button>
  );
}
