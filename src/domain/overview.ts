import type { Cents } from '../lib/money';
import { daysBetween } from './alerts';
import { forecastInvoices, type ForecastInvoice } from './forecast';
import { householdSummary } from './household';
import { addMonthsTo, monthOf } from './month';
import type { Contract, HouseholdItem, Invoice } from './types';
import { hasWarranty, warrantyEnd } from './warranty';

/**
 * The summaries at the top of "Contratos" and "Faturas": a few numbers worked
 * out from what is stored, nothing kept. Pure: no React, no database.
 */

export interface ContractsOverview {
  activeCount: number;
  /**
   * The invoices of the last 12 months divided by 12, counted as Início counts
   * them (`householdSummary`), so both show the same; null without any.
   */
  monthlyCents: Cents | null;
  loyalty:
    | { kind: 'next'; contractId: string; endDate: string; days: number }
    /** Every date recorded has passed. */
    | { kind: 'ended' }
    /** No active contract has one recorded. */
    | { kind: 'none' };
  /** The warranty of an item in use that ends first, from today on. */
  warranty: { itemId: string; product: string; endDate: string; days: number } | null;
}

export function contractsOverview(
  contracts: readonly Contract[],
  invoices: readonly Invoice[],
  items: readonly Pick<HouseholdItem, 'id' | 'product' | 'deliveryDate' | 'months' | 'retiredOn'>[],
  today: string,
): ContractsOverview {
  const active = contracts.filter((contract) => contract.active);

  const monthlyCents =
    invoices.length === 0
      ? null
      : Math.round(
          householdSummary({
            contracts: [...contracts],
            invoices: [...invoices],
            today,
            period: 'last12',
          }).totalCents / 12,
        );

  const dated = active.flatMap((contract) =>
    contract.loyaltyEndDate ? [{ id: contract.id, endDate: contract.loyaltyEndDate }] : [],
  );
  const next = dated
    .filter(({ endDate }) => endDate >= today)
    .sort((a, b) => a.endDate.localeCompare(b.endDate))[0];
  const loyalty: ContractsOverview['loyalty'] = next
    ? {
        kind: 'next',
        contractId: next.id,
        endDate: next.endDate,
        days: daysBetween(today, next.endDate),
      }
    : dated.length > 0
      ? { kind: 'ended' }
      : { kind: 'none' };

  const warranty =
    items
      .filter((item) => !item.retiredOn)
      .flatMap((item) => {
        if (!hasWarranty(item)) return [];
        const endDate = warrantyEnd(item);
        return endDate >= today ? [{ itemId: item.id, product: item.product, endDate }] : [];
      })
      .sort((a, b) => a.endDate.localeCompare(b.endDate))
      .map((entry) => ({ ...entry, days: daysBetween(today, entry.endDate) }))[0] ?? null;

  return { activeCount: active.length, monthlyCents, loyalty, warranty };
}

export interface InvoicesOverview {
  /** Invoices issued this year. */
  yearCount: number;
  /** The invoice added last (by when it was saved, not issued). */
  last: Pick<Invoice, 'id' | 'providerId' | 'issueDate' | 'createdAt'> | null;
  /**
   * Invoices forecast to be issued in the previous or the current month, on a
   * day already past, that have not been added. Older ones are left out: they
   * are mostly contracts that ended without being marked so.
   */
  missing: ForecastInvoice[];
}

export function invoicesOverview(
  contracts: readonly Contract[],
  invoices: readonly Invoice[],
  today: string,
): InvoicesOverview {
  const year = today.slice(0, 4);
  const last = [...invoices].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ?? null;
  const previousMonth = addMonthsTo(monthOf(today), -1);
  const missing = forecastInvoices(contracts, invoices, `${previousMonth}-01`, 1).filter(
    (forecast) => forecast.issueDate < today && monthOf(forecast.issueDate) >= previousMonth,
  );
  return {
    yearCount: invoices.filter((invoice) => invoice.issueDate.startsWith(year)).length,
    last: last
      ? {
          id: last.id,
          providerId: last.providerId,
          issueDate: last.issueDate,
          createdAt: last.createdAt,
        }
      : null,
    missing,
  };
}
