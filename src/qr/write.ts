/**
 * QR codes for invites to the family share. Loaded only where an invite is shown; the
 * WASM is bundled with the app (no CDN) and left out of the offline cache.
 */
import { prepareZXingModule, writeBarcode } from 'zxing-wasm/writer';
import zxingWriterUrl from 'zxing-wasm/writer/zxing_writer.wasm?url';

prepareZXingModule({
  overrides: {
    locateFile: (path: string, prefix: string) =>
      path.endsWith('.wasm') ? zxingWriterUrl : prefix + path,
  },
});

/** The QR code of `text`, as SVG markup. */
export async function qrSvg(text: string): Promise<string> {
  const result = await writeBarcode(text, { format: 'QRCode', ecLevel: 'M', scale: 0 });
  if (result.error) throw new Error(result.error);
  return result.svg;
}
