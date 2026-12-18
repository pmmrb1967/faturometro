import type { Alert } from '../../domain/types';

/**
 * Where an alert takes you. Paid marks are set on "Este mês"; the offer is in
 * Comparar, electricity tab; warranties are a tab of Contratos; an E-Redes
 * mismatch opens the complaint letter.
 */
export function alertHref(alert: Pick<Alert, 'kind' | 'contractId' | 'data'>): string {
  switch (alert.kind) {
    case 'payment_due':
      return '/app/mes?separador=despesas';
    case 'cheaper_offer':
      return '/app/comparar?separador=luz';
    case 'warranty_ending':
    case 'warranty_proof':
      return '/app/contratos?separador=garantias';
    case 'eredes_mismatch':
      return `/app/contratos/${alert.contractId}?carta=estimated_reading&fatura=${encodeURIComponent(String(alert.data?.invoiceId ?? ''))}`;
    default:
      return `/app/contratos/${alert.contractId}`;
  }
}
