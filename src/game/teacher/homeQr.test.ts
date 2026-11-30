import { encode } from 'uqr';
import { describe, expect, it } from 'vitest';
import { C } from '../ui/pixel/palette';
import { homeAddress, qrBitmap } from './homeQr';

describe('the pairing code (ft_Y_17)', () => {
  // Covers ft_Y_17.AC1.
  it('ft_Y_17.AC1 points the phone at the home port with the key after #, so it is never in a request line', () => {
    const url = homeAddress('192.168.1.20', 4174, 'a'.repeat(32), 'et');
    expect(url).toBe(`http://192.168.1.20:4174/?lang=et#k=${'a'.repeat(32)}`);
    expect(new URL(url).hash).toBe(`#k=${'a'.repeat(32)}`);
  });

  it('draws every module of the code as one cell, dark in ink and light in white, with its quiet zone', () => {
    const url = homeAddress('192.168.100.200', 4174, 'f'.repeat(32), 'en');
    const code = qrBitmap(url);
    const { data, size } = encode(url, { ecc: 'M', border: 4 });
    expect(code.width).toBe(size);
    expect(code.height).toBe(size);
    expect(size).toBeLessThanOrEqual(45);
    data.forEach((row, y) => row.forEach((dark, x) => expect(code.pixels[y * size + x]).toBe(dark ? C.ink : C.white)));
    expect(code.pixels.slice(0, size * 4).every((p) => p === C.white)).toBe(true);
  });
});
