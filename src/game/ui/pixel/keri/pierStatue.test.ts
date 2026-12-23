import { describe, expect, it } from 'vitest';
import { F } from './pierInks.ts';
import { paintStatue } from './pierStatue.ts';

describe('the worshipper of the seas', () => {
  const laid = new Map<string, number>();
  paintStatue((x, y, c) => laid.set(`${x},${y}`, c));

  it('stands inside the picture with sky between her head and the pan she lifts', () => {
    const rows = [...laid.keys()].map((k) => Number(k.split(',')[1]));
    expect(Math.min(...rows)).toBeGreaterThan(2);
    expect(Math.max(...rows)).toBeLessThan(330);
    for (let y = 54; y < 66; y++) expect(laid.has(`304,${y}`)).toBe(false);
  });

  it('is one stone under an iron pan', () => {
    const iron = new Set(F.iron);
    expect([...laid].filter(([k, c]) => iron.has(c) && Number(k.split(',')[1]) > 60)).toEqual([]);
  });

  it('holds the pan with both hands, no speck of sky between them and the bowl', () => {
    const has = (x: number, y: number): boolean => laid.has(`${x},${y}`);
    for (let y = 26; y < 52; y++) for (let x = 250; x < 360; x++) expect(has(x, y) || !(has(x - 1, y) && has(x + 1, y) && has(x, y - 1) && has(x, y + 1)), `sky at ${x},${y}`).toBe(true);
  });

  it('has hair of the same rock: no sky between plaits, throat and shoulders', () => {
    for (let y = 104; y < 160; y++) for (let x = 286; x < 322; x++) expect(laid.has(`${x},${y}`), `sky at ${x},${y}`).toBe(true);
  });

  it('shows no gap in the boulder', () => {
    for (let y = 270; y < 305; y++) for (let x = 250; x < 370; x++) expect(laid.has(`${x},${y}`)).toBe(true);
  });
});
