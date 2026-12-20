import type { ReactNode } from 'react';
import { HelpMore } from '../../components/HelpMore';

/** Closed by default: what a block of "Este mês" is for, read once. */
export function SectionHelp({ children }: { children: ReactNode }) {
  return <HelpMore>{children}</HelpMore>;
}
