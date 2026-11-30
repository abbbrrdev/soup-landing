import type { ComponentPropsWithoutRef, ElementType, ReactNode } from 'react';
import { useInView } from '../lib/useInView';
import styles from './Reveal.module.css';

interface RevealOwnProps {
  as?: ElementType;
  children: ReactNode;
  delay?: number;
  className?: string | undefined;
}

type RevealProps = RevealOwnProps & Omit<ComponentPropsWithoutRef<'div'>, keyof RevealOwnProps>;

/** Fades and lifts its content in once it scrolls into view (once only). */
export function Reveal({ as: Tag = 'div', children, delay = 0, className, ...rest }: RevealProps) {
  const [ref, inView] = useInView<HTMLElement>();
  const classes = [styles.reveal, inView ? styles.visible : '', className]
    .filter(Boolean)
    .join(' ');

  return (
    <Tag ref={ref} className={classes} style={{ transitionDelay: `${delay}ms` }} {...rest}>
      {children}
    </Tag>
  );
}
