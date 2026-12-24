import { describe, expect, it } from 'vitest';
import type { NoteFade } from './fading';
import { addFadeChange, FADE_RULE, FADE_STEPS, fadeCounts, fadeSteps, notesOnTheirOwn, noteWasRead, placeLetter, recordFadeNote } from './fading';
import { colourLookOf } from './colours';

const ALL = fadeSteps({ tint: 'used', letters: true });
/** `notes` played one after the other on `day`, each read or not. */
const read = (from: NoteFade | undefined, notes: readonly boolean[], day: string, steps = ALL): NoteFade =>
  notes.reduce<NoteFade | undefined>((fade, ok) => recordFadeNote(fade, ok, day, steps).fade, from)!;
const times = (n: number, ok = true) => Array.from({ length: n }, () => ok);

describe('a note\'s colours fade as it is learned (ft_1_61 rule 17)', () => {
  it('ft_1_61.AC22 a note loses one help after nine of its last ten were right at once and quick', () => {
    expect(read(undefined, times(9), '2000-01-01').step).toBe(0);
    expect(read(undefined, times(10), '2000-01-01').step).toBe(1);
    expect(read(undefined, [false, ...times(9)], '2000-01-01').step).toBe(1);
    expect(read(undefined, [false, false, ...times(8)], '2000-01-01').step).toBe(0);
  });

  it('ft_1_61.AC22 a note is read when its key comes right at once and quickly; a slow key is right but not yet read', () => {
    const note = { firstTry: true, reachMs: 1200, afterMs: 500, helpAtMs: null };
    expect(noteWasRead(note)).toBe(true);
    expect(noteWasRead({ ...note, firstTry: false })).toBe(false);
    expect(noteWasRead({ ...note, reachMs: FADE_RULE.withinMs + 500 })).toBe(false);
  });

  it('ft_1_61.AC22 a long note or a rest before it is no slow reading', () => {
    // a whole note held in time at 66 beats a minute, then the next key at once
    expect(noteWasRead({ firstTry: true, reachMs: 3640, afterMs: 3636, helpAtMs: null })).toBe(true);
    // the key lit while the note before was still held: it tells nothing
    expect(noteWasRead({ firstTry: true, reachMs: 3640, afterMs: 3636, helpAtMs: 3000 })).toBeNull();
    expect(noteWasRead({ firstTry: true, reachMs: 9000, afterMs: 3636, helpAtMs: 3000 })).toBe(false);
  });

  it('ft_1_61.AC22 a note whose key lit once the note before was over is not read, even if it came soon after', () => {
    expect(noteWasRead({ firstTry: true, reachMs: 3500, afterMs: 900, helpAtMs: 3000 })).toBe(false);
  });

  it('ft_1_61.AC22 the first note of a run tells nothing when right, however long the student settled, and is a miss when wrong', () => {
    expect(noteWasRead({ firstTry: true, reachMs: 20_000, afterMs: null, helpAtMs: 3000 })).toBeNull();
    expect(noteWasRead({ firstTry: false, reachMs: 900, afterMs: null, helpAtMs: null })).toBe(false);
  });

  it('ft_1_61.AC22 at most one help goes a day, however often the piece is played', () => {
    const first = read(undefined, times(60), '2000-01-01');
    expect(first.step).toBe(1);
    expect(read(first, times(1), '2000-01-02').step).toBe(2);
  });

  it('ft_1_61.AC22 a note that slips gets its last help back, on the same day too, and never below all its help', () => {
    const learned = read(undefined, times(10), '2000-01-01');
    const slipped = read(learned, [...times(5, false), ...times(5)], '2000-01-01');
    expect(slipped.step).toBe(0);
    expect(read(slipped, times(30, false), '2000-01-03').step).toBe(0);
  });

  it('ft_1_61.AC22 counting starts afresh after each change', () => {
    expect(read(undefined, times(10), '2000-01-01').recent).toBe('');
  });

  it('ft_1_61.AC22 the last step is the plain note, and it stays there while read', () => {
    let fade: NoteFade | undefined;
    for (let day = 1; day <= 9; day++) fade = read(fade, times(10), `2000-01-0${day}`);
    expect(fade!.step).toBe(FADE_STEPS.plain);
  });

  it('ft_1_61.AC22 a help the teacher switched off is no step of its own', () => {
    expect(fadeSteps(colourLookOf({ lightAfterS: 5, letters: false, tint: false })!)).toEqual([0, FADE_STEPS.head, FADE_STEPS.plain]);
    expect(read(undefined, times(10), '2000-01-01', fadeSteps({ tint: false, letters: true })).step).toBe(FADE_STEPS.noLetter);
    // a step kept from when the letters were on goes on from where it was
    expect(read({ step: 2, recent: '' }, times(10), '2000-01-01', fadeSteps({ tint: 'used', letters: false })).step).toBe(FADE_STEPS.head);
  });

  it('ft_1_61.AC22 one help at a time: nothing fades until the key light has gone off, unless the teacher keeps its wait fixed', () => {
    const young = { lightAfterS: 5 };
    expect(fadeCounts(young, { startS: 5, waitS: 9, recent: '' }, true)).toBe(false);
    expect(fadeCounts(young, { startS: 5, waitS: null, recent: '' }, true)).toBe(true);
    expect(fadeCounts({ ...young, grows: false }, { startS: 5, waitS: 5, recent: '' }, true)).toBe(true);
    // the keyboard has no lights, or the student's switch is off
    expect(fadeCounts(young, { startS: 5, waitS: 9, recent: '' }, false)).toBe(true);
    expect(fadeCounts({ ...young, fades: false }, { startS: 5, waitS: null, recent: '' }, true)).toBe(false);
  });

  it('ft_1_61.AC22 the score screen shows a note that changed twice once, and not at all when it came back', () => {
    expect(placeLetter('treble:E4')).toBe('E');
    const first = addFadeChange([], { place: 'treble:E4', from: 1, to: 2 });
    const second = addFadeChange(first, { place: 'treble:F4', from: 0, to: 1 });
    expect(second).toHaveLength(2);
    expect(addFadeChange(second, { place: 'treble:E4', from: 2, to: 1 })).toEqual([{ place: 'treble:F4', from: 0, to: 1 }]);
  });

  it('ft_1_61.AC22 the teacher sees how many notes stand on their own', () => {
    expect(notesOnTheirOwn({ 'treble:E4': { step: 4, recent: '' }, 'treble:F4': { step: 3, recent: '' }, 'bass:C3': { step: 4, recent: '1' } })).toBe(2);
    expect(notesOnTheirOwn({})).toBe(0);
  });
});
