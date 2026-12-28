import { describe, expect, it } from 'vitest';
import { F } from './pierInks.ts';
import { PAN } from './pierFire.ts';
import { PAN_SEEN, paintStatue } from './pierStatue.ts';

describe('the worshipper of the seas', () => {
  const laid = new Map<string, number>();
  paintStatue((x, y, c) => laid.set(`${x},${y}`, c));

  it('stands inside the picture the pan out before her and clear of her head', () => {
    const rows = [...laid.keys()].map((k) => Number(k.split(',')[1]));
    expect(Math.min(...rows)).toBeGreaterThan(72);
    expect(Math.max(...rows)).toBeLessThan(329);
    expect(PAN).toEqual(PAN_SEEN);
    expect(PAN.x - PAN.half).toBeGreaterThan(306);
    for (let y = 100; y < 122; y++) for (let x = 286; x < 308; x++) expect(laid.has(`${x},${y}`)).toBe(false);
  });

  it('is one stone, all but her chalice', () => {
    const iron = new Set(F.iron);
    // down to where the raw rock begins; that has slate in it
    expect([...laid].filter(([k, c]) => iron.has(c) && Number(k.split(',')[0]) < PAN.x - 18 && Number(k.split(',')[1]) > 118 && Number(k.split(',')[1]) < 208)).toEqual([]);
  });

  it('shows no speck of sky between hands and bowl, nor anywhere inside her', () => {
    const has = (x: number, y: number): boolean => laid.has(`${x},${y}`);
    for (let y = 93; y < 274; y++) for (let x = 266; x < 351; x++) expect(has(x, y) || !(has(x - 1, y) && has(x + 1, y) && has(x, y - 1) && has(x, y + 1)), `sky at ${x},${y}`).toBe(true);
  });

  it('has hair of the same rock: no sky between plaits, throat and shoulders', () => {
    for (let y = 154; y < 196; y++) for (let x = 294; x < 321; x++) expect(laid.has(`${x},${y}`), `sky at ${x},${y}`).toBe(true);
  });

  it('shows no gap in the boulder', () => {
    for (let y = 281; y < 307; y++) for (let x = 280; x < 348; x++) expect(laid.has(`${x},${y}`)).toBe(true);
  });
});
