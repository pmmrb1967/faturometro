import { daysBetween } from './alerts';
import type { Alert } from './types';

/** How pressing an alert is: the colour of the strip on Início. */
export type AlertLevel = 'urgent' | 'attention' | 'info';

/** A deadline this close (or already past) makes an alert urgent. */
export const URGENT_DAYS = 7;

const LEVELS: readonly AlertLevel[] = ['urgent', 'attention', 'info'];

/** One line of the strip and of the alerts panel. */
export interface StripItem {
  key: string;
  level: AlertLevel;
  message: string;
  /** ISO date the alert is about, when it has one. */
  deadline?: string;
  /** ISO date-time; empty for alerts worked out on the page (backups). */
  createdAt: string;
}

function dateField(data: Alert['data'], field: string): string | undefined {
  const value = data?.[field];
  return typeof value === 'string' ? value : undefined;
}

/** The date an alert is about, from the data stored with it. */
export function alertDeadline(alert: Pick<Alert, 'kind' | 'data'>): string | undefined {
  switch (alert.kind) {
    case 'payment_due':
      return dateField(alert.data, 'dueDate');
    case 'meter_reading':
      return dateField(alert.data, 'start');
    case 'loyalty_ending':
    case 'warranty_ending':
      return dateField(alert.data, 'endDate');
    case 'renewal':
    case 'premium_notice':
    case 'warranty_proof':
      return dateField(alert.data, 'date');
    default:
      return undefined;
  }
}

export function alertLevel(
  alert: Pick<Alert, 'kind' | 'severity' | 'data'>,
  today: string,
): AlertLevel {
  const deadline = alertDeadline(alert);
  if (deadline && daysBetween(today, deadline) <= URGENT_DAYS) {
    // A reading window that has closed is no longer anything to do.
    const end = alert.kind === 'meter_reading' ? dateField(alert.data, 'end') : undefined;
    if (!end || today <= end) return 'urgent';
  }
  return alert.severity === 'warning' ? 'attention' : 'info';
}

/** Most pressing first: by level, then the nearest deadline, then the newest. */
export function sortStripItems<T extends StripItem>(items: readonly T[]): T[] {
  return [...items].sort(
    (a, b) =>
      LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level) ||
      (a.deadline ?? '9999').localeCompare(b.deadline ?? '9999') ||
      b.createdAt.localeCompare(a.createdAt),
  );
}

/** The strip's colour, the counts per level, and the items it rotates through. */
export function stripState<T extends StripItem>(
  items: readonly T[],
): {
  level: AlertLevel | 'ok';
  counts: Record<AlertLevel, number>;
  rotating: T[];
} {
  const counts: Record<AlertLevel, number> = { urgent: 0, attention: 0, info: 0 };
  for (const entry of items) counts[entry.level] += 1;
  const pressing = sortStripItems(items).filter((entry) => entry.level !== 'info');
  const level = counts.urgent > 0 ? 'urgent' : counts.attention > 0 ? 'attention' : 'ok';
  // Only info: the strip stays still and says how many there are (spec: it rotates urgent and attention only).
  return { level, counts, rotating: pressing };
}

/** A position in a list of `length`, wrapping both ways; 0 for an empty list. */
export function clampIndex(index: number, length: number): number {
  if (length === 0) return 0;
  return ((index % length) + length) % length;
}
