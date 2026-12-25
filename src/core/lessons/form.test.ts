// Covers ft_1_39.AC15: the parts of a tune and the two voices of one hand, in a lesson's marks and questions.
import { describe, expect, it } from 'vitest';
import { spellingToMidi } from '../chart/pitch';
import { lessonChart } from './chart';
import { partAsked, voiceLengths, wrongVoices, type FormAsked } from './form';
import { itemsSchema, lessonItems, standingMarks } from './lesson';
import { spelledNotes } from './parts';
import { staffItem, type PlayedStep } from './run';
import { soundsOf } from './sounds';

type Staff = NonNullable<PlayedStep['staff']>;
const staff = (names: string, over: Partial<Staff> = {}): Staff => ({ notes: spelledNotes(names).map(spellingToMidi), names, marks: [], ...over });
const part = (names: string, parts: number[], asked: FormAsked, beats?: number[]) => { const written = spelledNotes(names); return partAsked(asked, { written, beats: beats ?? written.map(() => 1) }, parts); };

describe('the parts of a tune', () => {
  const RONDO = 'C4 E4 A4 G4 C4 E4 F4 D4 C4 E4', STARTS = [2, 4, 6, 8];
  it('ft_1_39.AC15 are found by their notes alone', () => {
    expect(part(RONDO, STARTS, 'partB')).toEqual([2, 3]);
    expect(part(RONDO, STARTS, 'partC')).toEqual([6, 7]);
    expect(part(RONDO, STARTS, 'partAgain')).toEqual([4, 5]);
    expect(part('C4 E4 A4 G4', [2], 'partAgain')).toBeNull();
    expect(part('C4 E4 A4 G4 D4 F4 A4 G4', [2, 4, 6], 'chorus')).toEqual([2, 3]);
    expect(part('C4 E4 A4 G4 D4 F4 A4 G4', [2, 4, 6], 'verseTwo')).toEqual([4, 5]);
    // a part comes back only with the same lengths
    expect(part('C4 E4 A4 G4 C4 E4', [2, 4], 'partAgain', [1, 3, 2, 2, 3, 1])).toBeNull();
  });

  it('ft_1_39.AC15 the theme is found in its variation on its own beats', () => {
    expect(part('C4 E4 C4 D4 E4 G4', [2], 'themeNotes', [2, 2, 1, 1, 1, 1])).toEqual([2, 4]);
    expect(part('C4 E4 C4 E4 D4 G4', [2], 'themeNotes', [2, 2, 1, 1, 1, 1])).toBeNull();
    const of = [{ notes: 'C4 E4 C4 E4 D4 G4', beats: [2, 2, 1, 1, 1, 1], parts: [2], asks: 'themeNotes' }];
    expect(() => itemsSchema.parse({ kind: 'find', of: [of[0], of[0]] })).toThrow();
  });

  it('ft_1_39.AC8 a mark that names a part goes when the notes under it change', () => {
    const marks = [{ from: 0, to: 1, kind: 'partA' }, { from: 2, to: 3, kind: 'partB' }, { from: 4, to: 5, kind: 'partAgain' }] as Staff['marks'];
    expect(standingMarks(staff('C4 E4 A4 G4 C4 E4', { marks }))).toHaveLength(3);
    expect(standingMarks(staff('C4 E4 A4 G4 C4 F4', { marks })).map((m) => m.kind)).toEqual(['partA', 'partB']);
    const sung = [{ from: 0, to: 1, kind: 'verse' }, { from: 2, to: 3, kind: 'chorus' }] as Staff['marks'];
    expect(standingMarks(staff('C4 E4 A4 G4 D4 F4 A4 G4', { marks: sung }))).toHaveLength(2);
    expect(standingMarks(staff('C4 E4 A4 G4 D4 F4 A4 F4', { marks: sung })).map((m) => m.kind)).toEqual(['verse']);
    const varied = [{ from: 0, to: 1, kind: 'theme' }, { from: 2, to: 5, kind: 'variation' }] as Staff['marks'];
    expect(standingMarks(staff('C4 E4 C4 D4 E4 G4', { beats: [2, 2, 1, 1, 1, 1], marks: varied }))).toHaveLength(2);
    expect(standingMarks(staff('C4 E4 C4 D4 F4 G4', { beats: [2, 2, 1, 1, 1, 1], marks: varied }))).toHaveLength(1);
  });
});

describe('two voices in one hand', () => {
  const two = staff('C4 E4 F4 G4 E4', { chords: [2, 1, 1, 1], beats: [1, 1, 1, 1], lower: [0] });
  it('ft_1_39.AC15 each note lasts to the next of its own voice, on the staff and as Kiur plays it', () => {
    expect(voiceLengths(5, two)).toEqual([4, 1, 1, 1, 1]);
    const chart = lessonChart({ ...staffItem(two), played: 0 }, false);
    expect(chart.notes.map((n) => [n.voice, n.dur / 480])).toEqual([[2, 4], [1, 1], [1, 1], [1, 1], [1, 1]]);
    const { sounds } = soundsOf(staffItem(two));
    expect(sounds.find((s) => s.notes[0] === 0)!.to).toBeGreaterThan(3.5);
    expect(sounds.find((s) => s.notes[0] === 1)!.to).toBeLessThan(1);
  });

  it('ft_1_39.AC15 one voice alone is asked by its notes, and heard at its own lengths', () => {
    const of = ['lowerVoice', 'upperVoice'].map((asks, i) => ({ notes: i ? 'D4 F4 G4 A4 F4 C4 E4' : 'C4 E4 F4 G4 E4 B3 D4', chords: [2, 1, 1, 1, 2], beats: [1, 1, 1, 1, 4], lower: [0, 5], asks }));
    const items = lessonItems(itemsSchema.parse({ kind: 'find', of }), 'seed', 8), low = items.find((i) => i.named === 'lowerVoice')!;
    expect(low.answer).toEqual([60, 59]);
    expect(soundsOf(low).sounds.map((s) => s.from)).toEqual([0, 4]);
    expect(items.find((i) => i.named === 'upperVoice')!.answer).toEqual([65, 67, 69, 65, 64]);
  });

  it('refuses voices one staff cannot write', () => {
    const wrong = (over: Parameters<typeof wrongVoices>[1]) => wrongVoices(5, { chords: [2, 1, 1, 1], beats: [1, 1, 1, 1], lower: [0], ...over });
    expect(wrong({})).toBeNull();
    expect([wrong({ lower: [1] }), wrong({ lower: [0, 5] }), wrong({ chords: [1, 2, 1, 1] }), wrong({ signs: [[0, 'accent']] }), wrong({ measure: 'three', beats: [1, 1, 1, 3] })].every((w) => w !== null)).toBe(true);
  });
});
