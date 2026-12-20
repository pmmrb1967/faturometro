import type { ReactNode } from 'react';
import { t } from '../i18n/pt-PT';
import './help-more.css';

/**
 * Explanations closed by default, the same on every page: read once, then out
 * of the way. `summary` defaults to "Como funciona?".
 */
export function HelpMore({
  summary = t.month.help,
  className,
  children,
}: {
  summary?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <details className={className ? `help-more ${className}` : 'help-more'}>
      <summary>{summary}</summary>
      {children}
    </details>
  );
}
