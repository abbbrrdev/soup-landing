import type { ElementType, ReactNode } from 'react';

interface SafeTextProps {
  as?: ElementType;
  children: ReactNode;
  className?: string | undefined;
}

/**
 * Renders data-sourced text as plain text (JSX already escapes it — no
 * dangerouslySetInnerHTML anywhere in this app) with `dir="auto"` so
 * right-to-left content lays out correctly regardless of the page's own
 * direction.
 */
export function SafeText({ as: Tag = 'span', children, className }: SafeTextProps) {
  return (
    <Tag dir="auto" className={className}>
      {children}
    </Tag>
  );
}
