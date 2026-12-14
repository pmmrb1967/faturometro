import type { Repositories } from '../../db/repositories';
import { hasEarlierAdjustments } from '../../domain/gas-cost';
import type { Invoice } from '../../domain/types';

/**
 * Electricity or gas invoices that settle earlier estimates (energy lines
 * without a unit price): annualUsage leaves out the estimates they replace.
 */
export async function settlingInvoices(
  repos: Repositories,
  invoices: readonly Invoice[],
): Promise<Set<string>> {
  const lines = await Promise.all(
    invoices.map((invoice) => repos.invoiceLines.findBy('invoiceId', invoice.id)),
  );
  return new Set(
    invoices
      .filter((_, index) => hasEarlierAdjustments(lines[index] ?? []))
      .map((invoice) => invoice.id),
  );
}
