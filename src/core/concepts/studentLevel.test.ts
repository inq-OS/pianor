import { describe, expect, it } from 'vitest';
import readingJson from '../../../content/ladders/reading.json';
import type { PracticeRecord } from '../trainer/noteBook';
import { parseLadder } from './ladder';
import { GAP_RULE, LEVEL_RISE, gapFactor, keyDemand, passesReading, readingKeys, riseReading } from './studentLevel';

const reading = parseLadder(readingJson);
const C4 = 60, D4 = 62, E4 = 64, F4 = 65;

/** A record from `[midi, day, asked, missed]` rows. */
function record(rows: [number, string, number, number][]): PracticeRecord {
  const items: Record<string, { days: Record<string, [number, number]>; times: []; lates: [] }> = {};
  for (const [midi, day, asked, missed] of rows) {
    const stat = (items[`note:${midi}`] ??= { days: {}, times: [], lates: [] });
    const [a, m] = stat.days[day] ?? [0, 0];
    stat.days[day] = [a + asked, m + missed];
  }
  return { items, drill: [] };
}

describe('the student\'s reading level rises by what was played (core_22.AC14)', () => {
  it('core_22.AC14 twenty answers on the keys of level 1, nine in ten right, raise the level from 0 to 1', () => {
    expect(riseReading(reading, record([[C4, '1998-10-01', 10, 1], [D4, '1998-10-01', 10, 1]]), 0)).toBe(1);
  });

  it('core_22.AC14 fewer than twenty answers, or more than one in ten wrong, leave the level where it is', () => {
    expect(riseReading(reading, record([[C4, '1998-10-01', 9, 0], [D4, '1998-10-01', 9, 0]]), 0)).toBe(0);
    expect(riseReading(reading, record([[C4, '1998-10-01', 10, 2], [D4, '1998-10-01', 10, 1]]), 0)).toBe(0);
  });

  it('core_22.AC14 a level needs a third of its answers on its new key: old keys alone do not pass it', () => {
    const old = record([[C4, '1998-10-01', 20, 0], [D4, '1998-10-01', 20, 0]]);
    expect(passesReading(reading, old, 2)).toBe(false);
    const withE = record([[C4, '1998-10-01', 10, 0], [D4, '1998-10-01', 10, 0], [E4, '1998-10-01', 10, 0]]);
    expect(passesReading(reading, withE, 2)).toBe(true);
  });

  it('core_22.AC14 the latest answers count: old mistakes do not hold a student back', () => {
    const r = record([[C4, '1998-09-01', 20, 15], [C4, '1998-10-02', 10, 0], [D4, '1998-10-02', 10, 0]]);
    expect(passesReading(reading, r, 1)).toBe(true);
  });

  it('core_22.AC14 every fifth level needs its new keys on a second day', () => {
    const A4 = 69;
    const rows = [...readingKeys(reading, 5)].map((k) => [k, '1998-10-01', k === A4 ? 10 : 2, 0] as [number, string, number, number]);
    expect(passesReading(reading, record(rows), 5)).toBe(false);
    const twoDays = record([...rows, [A4, '1998-09-30', 1, 0]]);
    expect(passesReading(reading, twoDays, 5)).toBe(true);
  });

  it('core_22.AC14 a level is never lowered, and it climbs several levels at once when the record holds them', () => {
    expect(riseReading(reading, record([]), 7)).toBe(7);
    const climb = record([[C4, '1998-10-01', 10, 0], [D4, '1998-10-01', 10, 0], [E4, '1998-10-01', 10, 0], [F4, '1998-10-01', 20, 0]]);
    expect(riseReading(reading, climb, 0)).toBe(3);
  });
});

describe('a key\'s reading demand and the gap rule (ft_0_10.AC12, d356)', () => {
  it('a key needs the lowest level that adds it, on either staff; a key no level holds needs none', () => {
    expect(keyDemand(reading, C4)).toBe(1);
    expect(keyDemand(reading, E4)).toBe(2);
    expect(keyDemand(reading, 59)).toBe(8); // B3, first on the bass staff
    expect(keyDemand(reading, 20)).toBeNull();
    expect(LEVEL_RISE.answers).toBe(20);
  });

  it('ft_0_10.AC12 an item far below the level of the student pays less, one above it pays a bonus, capped', () => {
    expect(gapFactor(4, 4)).toBe(1);
    expect(gapFactor(10, 5)).toBe(1); // five below: in full
    expect(gapFactor(11, 5)).toBe(0.5);
    expect(gapFactor(20, 5)).toBe(0.25);
    expect(gapFactor(4, 12)).toBeCloseTo(1 + 8 * GAP_RULE.bonusPerLevel, 5);
    expect(gapFactor(0, 50)).toBeCloseTo(1 + GAP_RULE.bonusLevels * GAP_RULE.bonusPerLevel, 5);
    expect(gapFactor(30, null)).toBe(1);
    expect(gapFactor(30, 0)).toBe(1);
  });
});
