import { describe, expect, it } from 'vitest';
import { toCsv } from './csv';

describe('toCsv', () => {
  it('separates by semicolons, ends lines with CRLF and starts with a BOM', () => {
    expect(toCsv([['Nome', 'Preço'], ['Frigorífico', '499,00']])).toBe(
      '\uFEFFNome;Preço\r\nFrigorífico;499,00\r\n',
    );
  });

  it('quotes fields with separators, quotes or line breaks', () => {
    expect(toCsv([['a;b', 'diz "olá"', 'linha\nnova']])).toBe(
      '\uFEFF"a;b";"diz ""olá""";"linha\nnova"\r\n',
    );
  });

  it('keeps text that looks like a formula from running, but not negative amounts', () => {
    expect(toCsv([['=SOMA(A1)', '-12,50', '@x']])).toBe("\uFEFF'=SOMA(A1);-12,50;'@x\r\n");
  });
});
