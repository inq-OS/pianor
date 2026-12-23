// Covers core_03.AC7: the clean laps in a row of a section, and the slower tempo offered after missed ones.
import { afterEach, describe, expect, it } from 'vitest';
import { LAP_RULES, NO_LAPS, lapRulesFor, lapSettingsSchema, lapsAfterBreak, slowerOffered, slowerPercent, streakAfterLap, streakMark, type LapStreak } from './lapStreak';

const LIVE = { ...LAP_RULES };
afterEach(() => { Object.assign(LAP_RULES, LIVE); });

const after = (...laps: boolean[]): LapStreak => laps.reduce(streakAfterLap, NO_LAPS);

describe('clean laps in a row (core_03 rule 11)', () => {
  it('core_03.AC7 counts clean laps in a row, and one missed lap starts the count again', () => {
    expect(after(true, true)).toEqual({ clean: 2, missed: 0 });
    expect(after(true, true, false)).toEqual({ clean: 0, missed: 1 });
    expect(after(false, false, true)).toEqual({ clean: 1, missed: 0 });
  });

  it('core_03.AC7 a lap given up after a miss is a missed lap; one given up with none wrong changes nothing', () => {
    expect(lapsAfterBreak(after(true, true), true)).toEqual({ clean: 0, missed: 1 });
    expect(lapsAfterBreak(after(true, true), false)).toEqual({ clean: 2, missed: 0 });
  });

  it('core_03.AC7 the mark counts up to the goal, then stands gold and goes on counting', () => {
    expect(streakMark(NO_LAPS, 3)).toEqual({ text: '✓0/3', reached: false });
    expect(streakMark(after(true, true), 3)).toEqual({ text: '✓2/3', reached: false });
    expect(streakMark(after(true, true, true), 3)).toEqual({ text: '✓3', reached: true });
    expect(streakMark(after(true, true, true, true), 3)).toEqual({ text: '✓4', reached: true });
  });

  it('core_03.AC7 offers one step slower after three missed laps in a row, and takes the offer back at a clean one', () => {
    expect(slowerOffered(after(false, false), 100, 3)).toBeNull();
    expect(slowerOffered(after(false, false, false), 100, 3)).toBe(90);
    expect(slowerOffered(after(false, false, false, false), 74, 3)).toBe(64);
    expect(slowerOffered(after(false, false, false, true), 100, 3)).toBeNull();
    // clean laps between misses: no offer
    expect(slowerOffered(after(false, false, true, false), 100, 3)).toBeNull();
  });

  it('core_03.AC7 offers nothing slower at the slowest tempo, and the last step only down to it', () => {
    const missed = after(false, false, false);
    expect(slowerOffered(missed, 30, 3)).toBeNull();
    expect(slowerOffered(missed, 35, 3)).toBe(30);
    // the slower button takes the same step
    expect(slowerPercent(100)).toBe(90);
    expect(slowerPercent(200)).toBe(150);
  });

  it('core_03.AC7 follows the System config, and over it what the teacher set for the player', () => {
    expect(lapRulesFor({})).toEqual({ count: true, slower: true, inRow: 3, slowerAfter: 3 });
    Object.assign(LAP_RULES, { inRow: 5, slowerAfter: 2 });
    expect(lapRulesFor({})).toEqual({ count: true, slower: true, inRow: 5, slowerAfter: 2 });
    expect(lapRulesFor({ laps: { slower: false, inRow: 4 } })).toEqual({ count: true, slower: false, inRow: 4, slowerAfter: 2 });
    expect(streakMark(after(true, true, true), 5).text).toBe('✓3/5');
    expect(slowerOffered(after(false, false), 80, 2)).toBe(70);
  });

  it('core_03.AC7 refuses a saved number outside its range', () => {
    expect(lapSettingsSchema.safeParse({ inRow: 10, slowerAfter: 1 }).success).toBe(true);
    expect([{ inRow: 1 }, { inRow: 2.5 }, { slowerAfter: 0 }, { slowerAfter: 11 }].map((l) => lapSettingsSchema.safeParse(l).success)).toEqual([false, false, false, false]);
  });
});
