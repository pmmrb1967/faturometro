import { describe, expect, it } from 'vitest';
import { alertHref } from './alert-href';

describe('alertHref', () => {
  it('opens Este mês for a payment due', () => {
    expect(alertHref({ kind: 'payment_due', contractId: 'c1' })).toBe(
      '/app/mes?separador=despesas',
    );
  });

  it('opens the electricity tab of Comparar for a cheaper offer', () => {
    expect(alertHref({ kind: 'cheaper_offer', contractId: 'c1' })).toBe(
      '/app/comparar?separador=luz',
    );
  });

  it('opens the warranties tab for a warranty', () => {
    expect(alertHref({ kind: 'warranty_ending', contractId: 'c1' })).toBe(
      '/app/contratos?separador=garantias',
    );
    expect(alertHref({ kind: 'warranty_proof', contractId: 'c1' })).toBe(
      '/app/contratos?separador=garantias',
    );
  });

  it('opens the complaint letter for an E-Redes mismatch', () => {
    expect(
      alertHref({ kind: 'eredes_mismatch', contractId: 'c1', data: { invoiceId: 'i 1' } }),
    ).toBe('/app/contratos/c1?carta=estimated_reading&fatura=i%201');
  });

  it('opens the contract for anything else', () => {
    expect(alertHref({ kind: 'loyalty_ending', contractId: 'c1' })).toBe('/app/contratos/c1');
  });
});
