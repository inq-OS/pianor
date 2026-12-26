// Covers ft_1_39.AC15: the parts of a tune and the two voices of one hand, in a lesson's marks and questions.
import { describe, expect, it } from 'vitest';
import { spellingToMidi } from '../chart/pitch';
import { lessonChart } from './chart';
import { partAsked, voiceLengths, wrongVoices, type FormAsked } from './form';
import { itemsSchema, lessonItems, standingMarks } from './lesson';
import { spelledNotes } from './parts';
import { staffItem, type PlayedStep } from './run';
import { soundsOf } from './sounds';
import { struckPlaces, takeKey } from './strikes';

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
    // a chorus may come first, and more than twice
    expect(part('A4 G4 C4 E4 A4 G4 D4 F4 A4 G4', [2, 4, 6, 8], 'chorus')).toEqual([0, 1]);
    // a part comes back only with the same lengths
    expect(part('C4 E4 A4 G4 C4 E4', [2, 4], 'partAgain', [1, 3, 2, 2, 3, 1])).toBeNull();
  });

  // two themes, the second a fifth over its place at the end; two notes; the themes again
  const SONATA = 'C4 E4 D5 B4 F4 A4 C4 E4 G4 E4', FROM = [2, 4, 6, 8];
  it('ft_1_39.AC21 a sonata’s themes come back with the second one in the first one’s key', () => {
    expect(part(SONATA, FROM, 'development')).toEqual([4, 5]);
    expect(part(SONATA, FROM, 'recapitulation')).toEqual([6, 7, 8, 9]);
    expect(part(SONATA, FROM, 'secondHome')).toEqual([8, 9]);
    expect(part(SONATA, FROM, 'secondAway')).toEqual([2, 3]);
    // the second theme as it was first is not at home, and one note off is another tune
    expect(part('C4 E4 D5 B4 F4 A4 C4 E4 D5 B4', FROM, 'secondHome')).toBeNull();
    expect(part('C4 E4 D5 B4 F4 A4 C4 E4 G4 F4', FROM, 'development')).toBeNull();
    expect(part(SONATA, FROM, 'recapitulation', [1, 1, 1, 1, 1, 1, 1, 1, 2, 1])).toBeNull();
    // what follows the themes is no part of them
    expect(part(`${SONATA} D4 C4`, FROM, 'secondHome')).toBeNull();
    const marks = [{ from: 0, to: 3, kind: 'exposition' }, { from: 4, to: 5, kind: 'development' }, { from: 6, to: 9, kind: 'recapitulation' }, { from: 0, to: 1, kind: 'firstTheme' }, { from: 2, to: 3, kind: 'secondAway' }, { from: 6, to: 7, kind: 'firstTheme' }, { from: 8, to: 9, kind: 'secondHome' }] as Staff['marks'];
    expect(standingMarks(staff(SONATA, { marks }))).toHaveLength(7);
    expect(standingMarks(staff('C4 E4 D5 B4 F4 A4 C4 E4 D5 B4', { marks })).map((m) => [m.kind, m.from])).toEqual([['firstTheme', 0], ['firstTheme', 6]]);
    expect(standingMarks(staff(SONATA, { marks: [{ from: 2, to: 3, kind: 'secondHome' }, { from: 8, to: 9, kind: 'secondAway' }, { from: 4, to: 5, kind: 'firstTheme' }] }))).toHaveLength(0);
  });

  it('ft_1_39.AC15 the notes a variation adds are those that are not its theme’s on their own beats', () => {
    expect(part('C4 E4 C4 D4 E4 G4', [2], 'newNotes', [2, 2, 1, 1, 1, 1])).toEqual([3, 5]);
    expect(part('C4 E4 C4 E4 D4 G4', [2], 'newNotes', [2, 2, 1, 1, 1, 1])).toBeNull();
    const of = [{ notes: 'C4 E4 C4 E4 D4 G4', beats: [2, 2, 1, 1, 1, 1], parts: [2], asks: 'newNotes' }];
    expect(() => itemsSchema.parse({ kind: 'find', of: [of[0], of[0]] })).toThrow();
  });

  it('ft_1_39.AC8 a mark that names a part goes when the notes under it change', () => {
    const marks = [{ from: 0, to: 1, kind: 'partA' }, { from: 2, to: 3, kind: 'partB' }, { from: 4, to: 5, kind: 'partAgain' }] as Staff['marks'];
    expect(standingMarks(staff('C4 E4 A4 G4 C4 E4', { marks }))).toHaveLength(3);
    expect(standingMarks(staff('C4 E4 A4 G4 C4 F4', { marks })).map((m) => m.kind)).toEqual(['partA', 'partB']);
    const sung = [{ from: 0, to: 1, kind: 'verse' }, { from: 2, to: 3, kind: 'chorus' }] as Staff['marks'];
    expect(standingMarks(staff('C4 E4 A4 G4 D4 F4 A4 G4', { marks: sung }))).toHaveLength(2);
    expect(standingMarks(staff('C4 E4 A4 G4 D4 F4 A4 F4', { marks: sung })).map((m) => m.kind)).toEqual(['verse']);
    // a note held on is not the note struck once
    expect(standingMarks(staff('C4 E4 G4 C4 E4 G4 A4', { ties: [0], marks: [{ from: 3, to: 5, kind: 'partAgain' }] }))).toHaveLength(0);
    const varied = [{ from: 0, to: 1, kind: 'theme' }, { from: 2, to: 5, kind: 'variation' }] as Staff['marks'];
    expect(standingMarks(staff('C4 E4 C4 D4 E4 G4', { beats: [2, 2, 1, 1, 1, 1], marks: [...varied, { from: 3, to: 3, kind: 'newNote' }] }))).toHaveLength(3);
    expect(standingMarks(staff('C4 E4 C4 D4 E4 G4', { beats: [2, 2, 1, 1, 1, 1], marks: [{ from: 4, to: 4, kind: 'newNote' }] }))).toHaveLength(0);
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

  it('ft_1_39.AC12 the upper key first: each note keeps its place, its voice and its mark, and the one struck turns green', () => {
    const now = takeKey(staffItem(two), 0, 64)!;
    expect([now.shown, now.answer.slice(0, 2)]).toEqual([[60, 64, 65, 67, 64], [64, 60]]);
    expect(lessonChart({ ...now, played: 1 }, false).notes.slice(0, 2).map((n) => [n.midi, n.voice])).toEqual([[60, 2], [64, 1]]);
    expect(struckPlaces({ ...now, played: 1 })).toEqual({ struck: [1], awaited: [0] });
    expect(struckPlaces({ ...now, played: 2 }).awaited).toEqual([2]);
  });

  it('refuses voices one staff cannot write', () => {
    const wrong = (over: Parameters<typeof wrongVoices>[1]) => wrongVoices(5, { chords: [2, 1, 1, 1], beats: [1, 1, 1, 1], lower: [0], ...over });
    expect(wrong({})).toBeNull();
    // no lengths, a slur, a lower voice on top, or a key the other hand of the voice still holds
    expect(wrongVoices(5, { chords: [2, 1, 1, 1], lower: [0] })).not.toBeNull();
    expect(wrong({ slurs: [[1, 3]] })).not.toBeNull();
    const keys = (midis: number[]) => wrongVoices(5, { chords: [2, 1, 1, 1], beats: [1, 1, 1, 1], lower: [0] }, midis);
    expect([keys([60, 64, 65, 67, 64]), keys([67, 64, 65, 67, 64]), keys([60, 64, 60, 67, 64])].map((w) => w === null)).toEqual([true, false, false]);
    const twice = { notes: 'C4 E4 F4 G4 E4 C4 E4 F4 G4 E4', chords: [2, 1, 1, 1, 2, 1, 1, 1], beats: [1, 1, 1, 1, 1, 1, 1, 1], lower: [0, 5] };
    expect(itemsSchema.safeParse({ kind: 'find', of: [{ ...twice, second: 5 }, { ...twice, second: 5 }] }).success).toBe(false);
    expect([wrong({ lower: [1] }), wrong({ lower: [0, 5] }), wrong({ chords: [1, 2, 1, 1] }), wrong({ signs: [[0, 'accent']] }), wrong({ measure: 'three', beats: [1, 1, 1, 3] })].every((w) => w !== null)).toBe(true);
  });
});
