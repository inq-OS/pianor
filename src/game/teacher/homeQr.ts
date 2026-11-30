import { encode } from 'uqr';
import type { Bitmap } from '../ui/pixel/bitmap';
import { C } from '../ui/pixel/palette';

/**
 * The pairing code of errands from home (ft_Y_17.AC1): the parent's page address with the key in its `#` part (never sent in
 * a request line), as a QR code (uqr, MIT, docs/dependencies.md) drawn one layout cell a module, dark ink on white, with the
 * quiet zone of four modules a reader wants.
 */

/** The parent's page on the home port: the game's language, and the key after `#`. */
export function homeAddress(host: string, port: number, key: string, lang: 'et' | 'en'): string {
  return `http://${host}:${port}/?lang=${lang}#k=${key}`;
}

export function qrBitmap(text: string): Bitmap {
  const { data, size } = encode(text, { ecc: 'M', border: 4 });
  const pixels = new Uint8Array(size * size).fill(C.white);
  data.forEach((row, y) => row.forEach((dark, x) => {
    if (dark) pixels[y * size + x] = C.ink;
  }));
  return { width: size, height: size, pixels };
}
