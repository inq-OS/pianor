// Covers ft_1_43 rule 3.
import { describe, expect, it } from 'vitest';
import { STAFF, noteAt, stagedKeys, stagedNotes } from './stage';

describe('the lessons desk\'s stage (ft_1_43 rule 3)', () => {
  it('a note sits on its line or space, middle C on a ledger line below the staff, a sharp marked', () => {
    const [c, e, g, cs] = stagedNotes([60, 64, 67, 61]);
    expect(e!.y).toBe(STAFF.top + 4 * STAFF.gap);
    expect(g!.y).toBe(STAFF.top + 3 * STAFF.gap);
    expect(c!.ledgers).toEqual([c!.y]);
    expect(cs!.sharp).toBe(true);
    expect(c!.x).toBeLessThan(e!.x);
  });

  it('a click is read back as the natural note at that height', () => {
    for (const midi of [60, 62, 64, 65, 67, 69, 71, 72, 77, 81]) expect(noteAt(stagedNotes([midi])[0]!.y)).toBe(midi);
    expect(noteAt(stagedNotes([67])[0]!.y + 1)).toBe(67);
  });

  it('the keyboard shows C3 to C5 with the lit keys, and widens to a lit key outside it', () => {
    const keys = stagedKeys([60, 64]);
    expect(keys.filter((k) => !k.black)).toHaveLength(15);
    expect(keys.filter((k) => k.lit).map((k) => k.midi).sort()).toEqual([60, 64]);
    expect(stagedKeys([84]).some((k) => k.midi === 84 && k.lit)).toBe(true);
  });
  it('ft_1_43 rule 3: a long row of notes closes up and stays on the staff', () => {
    const row = stagedNotes(Array.from({ length: 16 }, (_, i) => 60 + i));
    expect(Math.max(...row.map((n) => n.x))).toBeLessThanOrEqual(STAFF.right);
    expect(row[1]!.x).toBeGreaterThan(row[0]!.x);
  });
});
