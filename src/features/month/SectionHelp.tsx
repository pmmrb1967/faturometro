import type { ReactNode } from 'react';
import { t } from '../../i18n/pt-PT';

/** Closed by default: what a block of "Este mês" is for, read once. */
export function SectionHelp({ children }: { children: ReactNode }) {
  return (
    <details className="spending-help">
      <summary>{t.month.help}</summary>
      {children}
    </details>
  );
}
