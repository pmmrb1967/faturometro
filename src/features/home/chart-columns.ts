import type { Sector } from '../../domain/types';

/** A sector, or the expenses without an invoice, or the one-off expenses. */
export type ColumnType = Sector | 'expenses' | 'oneOff';

/** Bottom to top in each month's column: the sectors, then what the "Incluir…" choices add. */
export const COLUMN_ORDER: ColumnType[] = [
  'electricity',
  'gas',
  'water',
  'telecom',
  'insurance',
  'transport',
  'other',
  'expenses',
  'oneOff',
];

export interface ChartColumn {
  month: string;
  totalCents: number;
  /** Bottom to top; only the types with an amount that month. */
  parts: { type: ColumnType; cents: number }[];
}

/**
 * Início's chart, one column per month split by type: the invoices by sector,
 * and the expenses without an invoice and one-off expenses when they are
 * included (`null`: left out). Credit notes can make a sector negative in a
 * month; it is left out of the column, as a bar cannot go below nothing.
 */
export function chartColumns(
  months: readonly { month: string; bySector: Partial<Record<Sector, number>> }[],
  expenses: { months: readonly { totalCents: number }[] } | null,
  oneOff: { months: readonly { totalCents: number }[] } | null,
): ChartColumn[] {
  return months.map(({ month, bySector }, index) => {
    const amount = (type: ColumnType): number =>
      type === 'expenses'
        ? (expenses?.months[index]?.totalCents ?? 0)
        : type === 'oneOff'
          ? (oneOff?.months[index]?.totalCents ?? 0)
          : (bySector[type] ?? 0);
    const parts = COLUMN_ORDER.map((type) => ({ type, cents: amount(type) })).filter(
      ({ cents }) => cents > 0,
    );
    return { month, totalCents: parts.reduce((sum, { cents }) => sum + cents, 0), parts };
  });
}

/** The types with an amount in some month, in the columns' order: the table's and legend's. */
export function typesIn(columns: readonly ChartColumn[]): ColumnType[] {
  return COLUMN_ORDER.filter((type) =>
    columns.some((column) => column.parts.some((part) => part.type === type)),
  );
}
