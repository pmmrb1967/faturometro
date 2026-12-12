import { describe, expect, it } from 'vitest';
import type { HouseholdItem } from '../../domain/types';
import { groupTitle, inventoryCsv, warrantyText } from './inventory-text';

// Synthetic data only.
const CREATED = '2026-01-01T00:00:00.000Z';
const TODAY = '2026-12-12';

describe('warrantyText', () => {
  const base: HouseholdItem = { id: 'a', updatedAt: CREATED, product: 'Forno', createdAt: CREATED };
  it('says the state of the warranty, or that there is none, or that it was retired', () => {
    expect(warrantyText({ ...base, deliveryDate: '2026-01-10', months: 36 }, TODAY)).toBe(
      'Até 10-01-2029.',
    );
    expect(warrantyText({ ...base, deliveryDate: '2020-01-10', months: 36 }, TODAY)).toBe(
      'Terminou a 10-01-2023.',
    );
    expect(warrantyText(base, TODAY)).toBe('Sem garantia registada');
    expect(warrantyText({ ...base, retiredOn: '2026-11-01', retiredReason: 'sold' }, TODAY)).toBe(
      'Retirado a 01-11-2026 (vendido).',
    );
  });
});

describe('groupTitle', () => {
  it('names rooms and categories, and those without one', () => {
    expect(groupTitle('Sala', 'room')).toBe('Sala');
    expect(groupTitle('', 'room')).toBe('Sem divisão');
    expect(groupTitle('electronics', 'category')).toBe('Imagem, som e eletrónica');
    expect(groupTitle('', 'category')).toBe('Sem categoria');
  });
});

describe('inventoryCsv', () => {
  it('writes a header and one line per item, amounts with a decimal comma', () => {
    const csv = inventoryCsv(
      [
        {
          id: 'f',
          updatedAt: CREATED,
          createdAt: CREATED,
          product: 'Frigorífico',
          room: 'Cozinha',
          category: 'large_appliance',
          brand: 'Marca',
          serialNumber: 'SN; 123',
          purchaseDate: '2024-05-10',
          priceCents: 89999,
          photos: [{ fileHash: 'x', kind: 'item' }],
        },
      ],
      TODAY,
    );
    const lines = csv.replace('\uFEFF', '').split('\r\n');
    expect(lines[0]).toBe(
      'Divisão;Categoria;Nome;Marca;Modelo;N.º de série;Loja;Data da compra;Preço (€);Vale hoje (€);Garantia;Fotografias;Notas',
    );
    expect(lines[1]).toBe(
      'Cozinha;Eletrodomésticos grandes;Frigorífico;Marca;;"SN; 123";;10-05-2024;899,99;;Sem garantia registada;1;',
    );
  });
});
