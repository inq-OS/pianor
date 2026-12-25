// Covers ft_1_90.AC19: harder reading on the way round the game, as the student grows or as the teacher sets it.
import { afterEach, describe, expect, it } from 'vitest';
import type { PracticeRecord } from '../trainer/noteBook';
import { chooseKeys, PIANO_NAV_RULES } from './pianoNavigation';
import { NAV_STAVES, navStaves, staffKeys, staffOf, staffRead } from './navStaves';

const EZ = { low: 36, high: 96 };
const [MIDDLE, BASS, HIGH, LOW] = NAV_STAVES as [typeof NAV_STAVES[number], typeof NAV_STAVES[number], typeof NAV_STAVES[number], typeof NAV_STAVES[number]];
const RULES = { ...PIANO_NAV_RULES };
afterEach(() => { Object.assign(PIANO_NAV_RULES, RULES); });

/** A record where each key was asked `asked` times on a day, `missed` of them wrong, the right ones in `ms`. */
const record = (midis: readonly number[], { asked = 6, missed = 0, ms = 1500, kind = 'reach' } = {}): PracticeRecord => ({
  drill: [], items: Object.fromEntries(midis.map((m) => [`${kind}:${m}`, { days: { '2000-01-02': [asked, missed] as const }, times: Array.from({ length: asked - missed }, () => ['2000-01-02', ms] as const), lates: [] }])),
});

describe('the staves of the piano navigation', () => {
  it('ft_1_90.AC19 each staff has eight white keys inside its clef, four things a third or more apart', () => {
    expect(staffKeys(EZ, MIDDLE, 8)).toEqual(chooseKeys(EZ));
    expect(staffKeys(EZ, BASS, 8)).toEqual([48, 50, 52, 53, 55, 57, 59, 60]);
    expect(staffKeys(EZ, HIGH, 4)).toEqual([67, 71, 74, 79]);
    expect(staffKeys(EZ, LOW, 4)).toEqual([41, 45, 48, 53]);
  });

  it('ft_1_90.AC19 a student not known to read more has the notes from middle C up only', () => {
    expect(navStaves(EZ, undefined, null)).toEqual([MIDDLE]);
    expect(navStaves(EZ, undefined, record([60, 62, 64, 65, 67]))).toEqual([MIDDLE]);
  });

  it('ft_1_90.AC19 a staff comes once half of the notes it adds are read right and soon, in the note trainer or in pieces', () => {
    expect(staffRead(record([48, 50, 52]), BASS)).toBe(false);
    expect(staffRead(record([48, 50, 52, 53]), BASS)).toBe(true);
    expect(staffRead(record([48, 50, 52, 53], { kind: 'note' }), BASS)).toBe(true);
    expect(staffRead(record([48, 50, 52, 53], { asked: 2 }), BASS)).toBe(false);
    expect(staffRead(record([48, 50, 52, 53], { missed: 3 }), BASS)).toBe(false);
    expect(staffRead(record([48, 50, 52, 53], { ms: 9000 }), BASS)).toBe(false);
    expect(navStaves(EZ, undefined, record([48, 50, 52, 53]))).toEqual([MIDDLE, BASS]);
    // the notes a staff shares with the ones before it tell nothing
    expect(navStaves(EZ, undefined, record([60, 62, 64, 65, 67, 69, 71, 72]))).toEqual([MIDDLE]);
    // each on its own: the bass may come after the high notes
    expect(navStaves(EZ, undefined, record([72, 74, 76, 77]))).toEqual([MIDDLE, HIGH]);
  });

  it('ft_1_90.AC19 misses and slow answers of long ago do not count once the last days are right', () => {
    const items = Object.fromEntries([48, 50, 52, 53].map((m) => [`note:${m}`, { days: { '2000-01-01': [20, 18] as const, '2000-01-02': [12, 0] as const }, times: [...Array.from({ length: 5 }, () => ['2000-01-01', 9000] as const), ['2000-01-02', 900] as const], lates: [] }]));
    expect(staffRead({ drill: [], items }, BASS)).toBe(true);
  });

  it('ft_1_90.AC19 the teacher sets how many staves there are, whatever is read', () => {
    expect(navStaves(EZ, 1, record([48, 50, 52, 53]))).toEqual([MIDDLE]);
    expect(navStaves(EZ, 3, null)).toEqual([MIDDLE, BASS, HIGH]);
    expect(navStaves(EZ, 4, null)).toEqual([...NAV_STAVES]);
  });

  it('ft_1_90.AC19 a staff the keyboard has no room for beside its end keys is left out', () => {
    expect(navStaves({ low: 48, high: 72 }, 4, null)).toEqual([MIDDLE]);
    expect(navStaves({ low: 41, high: 77 }, 4, null)).toEqual([MIDDLE, BASS]);
    PIANO_NAV_RULES.notes = 10;
    expect(navStaves(EZ, 4, null)).toEqual([MIDDLE]);
  });

  it('ft_1_90.AC19 the staves take turns, from one screen to the next and from one page of notes to the next', () => {
    const three = [MIDDLE, BASS, HIGH];
    expect([0, 1, 2, 3].map((visit) => staffOf(three, visit, 0))).toEqual([MIDDLE, BASS, HIGH, MIDDLE]);
    expect([0, 1, 2].map((page) => staffOf(three, 1, page))).toEqual([BASS, HIGH, MIDDLE]);
    expect(staffOf([MIDDLE], 7, 2)).toBe(MIDDLE);
  });
});
