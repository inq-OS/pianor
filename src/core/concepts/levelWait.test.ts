import { describe, expect, it } from 'vitest';
import type { PracticeRecord } from '../trainer/noteBook';
import { levelWait } from './levelWait';
import { passesLevel } from './studentLevel';
import { shippedLadders } from '../../../tests/helpers/ladders';

const reading = shippedLadders('reading-c4')[0]!;
const DAYS = ['1998-10-01', '1998-09-30'];

/** Each key answered ten times on each of two days: `missed` of them a day, `ms` its answer time, `reach` its time in pieces. */
function record(keys: Readonly<Record<number, { asked?: number; missed?: number; ms?: number; reach?: number }>>): PracticeRecord {
  const items: Record<string, PracticeRecord['items'][string]> = {};
  const times = (ms: number | undefined) => (ms === undefined ? [] : DAYS.flatMap((d) => Array.from({ length: 5 }, () => [d, ms] as const)));
  for (const [key, { asked = 10, missed = 0, ms, reach }] of Object.entries(keys)) {
    items[`note:${key}`] = { days: Object.fromEntries(DAYS.map((d) => [d, [asked, missed] as const])), times: times(ms), lates: [] };
    if (reach !== undefined) items[`reach:${key}`] = { days: {}, times: times(reach), lates: [] };
  }
  return { items, drill: [] };
}

describe('the key a reading level waits for (core_22.AC28)', () => {
  it('core_22.AC28 a new key read right but slowly is named with its time beside the student\'s own', () => {
    const slow = record({ 60: { ms: 1800 }, 62: { ms: 1800 }, 64: { ms: 1800 }, 65: { ms: 3200 } });
    expect(passesLevel(reading, slow, 3)).toBe(false);
    expect(levelWait(reading, slow, 3)).toEqual({ why: 'slow', item: 'note:65', ms: 3200, ownMs: 1800, pieces: false });
  });

  it('core_22.AC28 a key slow in played pieces says that the times are the pieces\'', () => {
    const slow = record({ 60: { reach: 500 }, 62: { reach: 500 }, 64: {}, 65: { reach: 1200 } });
    expect(levelWait(reading, slow, 3)).toEqual({ why: 'slow', item: 'note:65', ms: 1200, ownMs: 500, pieces: true });
  });

  it('core_22.AC28 of several new keys the slowest is named', () => {
    const fast = { ms: 800 };
    const slow = record({ 60: fast, 62: fast, 64: fast, 65: fast, 67: fast, 59: fast, 57: fast, 61: { ms: 1300 }, 63: { ms: 2000 }, 66: { ms: 2400 }, 68: { ms: 2100 } });
    expect(levelWait(reading, slow, 8)).toMatchObject({ why: 'slow', item: 'note:66', ms: 2400, ownMs: 800 });
  });

  it('core_22.AC28 a new key missed by itself is named with its latest answers, before a slow one', () => {
    const good = { ms: 800 };
    const missed = record({ 60: good, 62: good, 64: good, 65: good, 67: good, 59: good, 57: good, 61: { ms: 2400 }, 63: { ms: 2400 }, 66: { ms: 2400 }, 68: { asked: 5, missed: 1, ms: 800 } });
    expect(levelWait(reading, missed, 8)).toEqual({ why: 'missed', item: 'note:68', right: 8, asked: 10, goal: 9 });
  });

  it('core_22.AC28 a level\'s only new key missed too often is named', () => {
    expect(levelWait(reading, record({ 60: {}, 62: {}, 64: {}, 65: { missed: 3 } }), 3)).toEqual({ why: 'missed', item: 'note:65', right: 7, asked: 10, goal: 9 });
    // 17 of 20 is enough for a key among several, too few for a level's only one
    expect(levelWait(reading, record({ 60: {}, 62: {}, 64: {}, 65: { asked: 20, missed: 3 } }), 3)).toEqual({ why: 'missed', item: 'note:65', right: 17, asked: 20, goal: 18 });
  });

  it('core_22.AC28 a new key long read right and mostly missed today is named with today\'s answers', () => {
    const plain = record({ 60: {}, 62: {}, 64: {}, 65: {} });
    const now = { ...plain, items: { ...plain.items, 'note:65': { ...plain.items['note:65']!, days: { '1998-09-30': [25, 0] as const, '1998-10-01': [3, 2] as const } } } };
    expect(passesLevel(reading, now, 3)).toBe(false);
    expect(levelWait(reading, now, 3)).toEqual({ why: 'missed', item: 'note:65', right: 1, asked: 3, goal: 2 });
  });

  it('core_22.AC28 where the new keys are read, the older key that is missed again is named', () => {
    expect(levelWait(reading, record({ 60: { missed: 4 }, 62: {}, 64: {}, 65: {} }), 3)).toEqual({ why: 'missed', item: 'note:60', right: 6, asked: 10, goal: 10 });
  });

  it('core_22.AC28 nothing is said when the level passes, when only more answers are missing, and past the top', () => {
    expect(levelWait(reading, record({ 60: {}, 62: {}, 64: {}, 65: {} }), 3)).toBeNull();
    expect(levelWait(reading, record({ 60: {}, 62: {}, 64: {}, 65: { asked: 2, missed: 2 } }), 3)).toBeNull();
    expect(levelWait(reading, { items: {}, drill: [] }, 1)).toBeNull();
    expect(levelWait(reading, record({ 60: { missed: 4 } }), reading.levels.length + 1)).toBeNull();
  });
});
