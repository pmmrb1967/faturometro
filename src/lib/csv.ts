/**
 * CSV for spreadsheets set up for Portugal: fields separated by ";" (the
 * comma is the decimal separator), lines by CRLF, a UTF-8 BOM so accents open
 * right in Excel, and quotes only where needed.
 */

export const CSV_SEPARATOR = ';';

function field(value: string): string {
  // Text starting like a formula is not run by the spreadsheet.
  const safe = /^[=+\-@\t\r]/.test(value) && !/^-?\d+(,\d+)?$/.test(value) ? `'${value}` : value;
  return /[";\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

export function toCsv(rows: readonly (readonly string[])[]): string {
  return `\uFEFF${rows.map((row) => row.map(field).join(CSV_SEPARATOR)).join('\r\n')}\r\n`;
}
