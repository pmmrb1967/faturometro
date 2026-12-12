/**
 * Drawings that stand in for photos in the demonstration: an appliance and
 * the label with its serial number, as SVG made here (no real photo, no real
 * brand). Shown like photos (an <img>, where SVG runs no script).
 */

const WIDTH = 480;
const HEIGHT = 360;

function svg(body: string): Uint8Array<ArrayBuffer> {
  const text =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" ` +
    `viewBox="0 0 ${WIDTH} ${HEIGHT}">${body}</svg>`;
  return new TextEncoder().encode(text) as Uint8Array<ArrayBuffer>;
}

/** A fridge in a kitchen corner, with "EXEMPLO" across it. */
export function demoFridgePhoto(): Uint8Array<ArrayBuffer> {
  return svg(
    '<rect width="480" height="360" fill="#e9e4da"/>' +
      '<rect y="290" width="480" height="70" fill="#b9a98f"/>' +
      '<rect x="170" y="40" width="140" height="270" rx="10" fill="#f4f6f7" stroke="#9aa3a8" stroke-width="3"/>' +
      '<line x1="170" y1="130" x2="310" y2="130" stroke="#9aa3a8" stroke-width="3"/>' +
      '<rect x="285" y="70" width="8" height="40" rx="3" fill="#7c868c"/>' +
      '<rect x="285" y="150" width="8" height="70" rx="3" fill="#7c868c"/>' +
      '<text x="240" y="345" font-family="sans-serif" font-size="22" font-weight="700" ' +
      'text-anchor="middle" fill="#5d4f3a">EXEMPLO</text>',
  );
}

/** The label inside the door: model and serial number of the example. */
export function demoLabelPhoto(model: string, serial: string): Uint8Array<ArrayBuffer> {
  return svg(
    '<rect width="480" height="360" fill="#dfe3e6"/>' +
      '<rect x="60" y="70" width="360" height="220" rx="8" fill="#ffffff" stroke="#8a949a" stroke-width="2"/>' +
      '<text x="84" y="120" font-family="sans-serif" font-size="20" font-weight="700" fill="#222">Etiqueta de exemplo</text>' +
      `<text x="84" y="170" font-family="monospace" font-size="20" fill="#222">Modelo: ${model}</text>` +
      `<text x="84" y="210" font-family="monospace" font-size="20" fill="#222">N.º série: ${serial}</text>` +
      '<text x="84" y="260" font-family="sans-serif" font-size="16" fill="#555">220-240 V · 50 Hz</text>',
  );
}
