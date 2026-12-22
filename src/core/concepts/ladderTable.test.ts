// Covers core_22 (ladders against the starter level table, program-difficulty 4.3 item 4).
import { describe, expect, it } from 'vitest';
import levels from '../../../content/curriculum/levels.json';
import { branchDemand, furthestReading } from './branches';
import { itemDemand } from './studentLevel';
import { shippedLadders } from '../../../tests/helpers/ladders';

const reading = shippedLadders('reading');
/** The place of a key on the branches taken as one line. */
const place = (item: string) => {
  const at = branchDemand(reading, item);
  return at === null ? null : furthestReading(reading, { [at.ladder]: at.level })!.place;
};
const values = shippedLadders('values')[0]!;
const first = levels.levels[0]!;
const fifth = levels.levels.find((l) => l.noteValues.includes('eighth'))!;

describe('the ladders do not contradict the starter level table', () => {
  it('every key of the table\'s first level comes before every key outside the range of its fifth', () => {
    const inside = Array.from({ length: first.range.high - first.range.low + 1 }, (_, i) => first.range.low + i);
    const outside = Array.from({ length: 128 }, (_, m) => m).filter((m) => m < fifth.range.low || m > fifth.range.high);
    const late = Math.min(...outside.map((m) => place(`note:${m}`) ?? Infinity));
    for (const m of inside) {
      const at = place(`note:${m}`);
      if (at !== null) expect(at, `note ${m}`).toBeLessThan(late);
    }
  });

  it('the quarter, half and whole come before the eighth, sixteenth and the dotted quarter, which the table brings in together', () => {
    const at = (name: string) => itemDemand(values, `value:${name}`);
    const early = ['whole', 'half', 'quarter'].map(at).filter((x): x is number => x !== null);
    const later = ['eighth', 'sixteenth', 'dottedQuarter'].map(at).filter((x): x is number => x !== null);
    expect(early.length).toBeGreaterThan(0);
    for (const e of early) for (const l of later) expect(e).toBeLessThan(l);
  });
});
