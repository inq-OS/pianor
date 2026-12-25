import { expect, it } from 'vitest';
import { risingNotes } from './risingNotes';

it('the rising notes go up and sway, one after another, and are hidden only between two rises', () => {
  const at0 = risingNotes(0), later = risingNotes(300);
  expect(at0).toHaveLength(3);
  expect(new Set(at0.map((n) => n.dy)).size).toBe(3);
  expect(new Set(at0.map((n) => n.dx)).size).toBeGreaterThan(1);
  later.forEach((n, i) => { if (n.shown && at0[i]!.shown && n.dy !== at0[i]!.dy) expect(n.dy).toBeLessThan(at0[i]!.dy); });
  for (let ms = 0; ms < 3000; ms += 100) {
    const notes = risingNotes(ms);
    expect(notes.some((n) => n.shown)).toBe(true);
    for (const n of notes) { expect(n.dy).toBeLessThanOrEqual(0); expect(n.dy).toBeGreaterThanOrEqual(-18); }
  }
  expect(risingNotes(-500)).toEqual(risingNotes(1000));
  // a drift carries them sideways as they rise
  const drifting = risingNotes(1000, 14), still = risingNotes(1000, 0);
  drifting.forEach((n, i) => expect(n.dx).toBeGreaterThanOrEqual(still[i]!.dx));
});
