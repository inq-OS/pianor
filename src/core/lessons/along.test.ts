// Covers ft_1_39.AC14 and AC15: what is written along a lesson's notes, the pedal, words, simile and chord symbols.
import { describe, expect, it } from 'vitest';
import { noteName, parseNoteName, spellingToMidi } from '../chart/pitch';
import { chordUnder, placesAsked, withSimile } from './along';
import { lessonChart } from './chart';
import { itemsSchema, lessonItems, type LessonItem } from './lesson';
import { wrongPhrase } from './phrase';
import { staffItem, type PlayedStep } from './run';
import { soundsOf } from './sounds';
import { takeKey } from './strikes';
import { holdAsks } from './touch';

type Staff = NonNullable<PlayedStep['staff']>;
const staff = (names: string, over: Partial<Staff> = {}): Staff => ({ notes: names.split(' ').map((n) => spellingToMidi(parseNoteName(n))), names, marks: [], ...over });
const LEAD = staff('E4 G4 F4 D4', { symbols: [[0, 'C'], [2, 'G7']] });
/** The verdict of keys pressed one after another: how many are taken before one is wrong. */
const taken = (item: LessonItem, keys: readonly number[]): number => {
  let now: LessonItem | null = item;
  for (let i = 0; i < keys.length; i++) {
    now = takeKey(now, i, keys[i]!);
    if (!now) return i;
  }
  return keys.length;
};

describe('chord symbols over a tune', () => {
  it('ft_1_39.AC15 asks the chord of each symbol under the note it stands over, and the notes between alone', () => {
    const item = staffItem(LEAD);
    expect(item.chords).toEqual([4, 1, 5, 1]);
    expect(item.answer).toEqual([48, 52, 55, 64, 67, 50, 53, 55, 59, 65, 62]);
    expect(lessonChart({ ...item, played: 0 }, false).directions).toMatchObject([{ kind: 'chord', text: 'C', startTick: 0 }, { kind: 'chord', text: 'G7', startTick: 960 }]);
  });

  it('ft_1_39.AC15 takes the chord in any inversion and octave under the tune, in any order, but not the tune elsewhere nor a chord over it', () => {
    const item = staffItem(LEAD);
    expect(taken(item, [48, 52, 55, 64, 67])).toBe(5);
    expect(taken(item, [64, 55, 60, 52, 67])).toBe(5);
    expect(taken(item, [40, 43, 48, 64, 67])).toBe(5);
    expect(taken(item, [48, 52, 55, 76])).toBe(3);
    expect(taken(item, [64, 67])).toBe(1);
    expect(taken(item, [48, 52, 55, 64, 79])).toBe(4);
  });

  it('plays a chord written out as it stands, and refuses symbols it cannot ask', () => {
    expect(staffItem(staff('C3 E3 G3 E4 G4', { chords: [4, 1], symbols: [[0, 'C']] })).answer).toHaveLength(5);
    expect(chordUnder('Am', 57).map(noteName)).toEqual(['C2', 'E2', 'A2']);
    for (const over of [{ symbols: [[1, 'H']] }, { symbols: [[4, 'C']] }, { symbols: [[0, 'C']], signs: [[0, 'accent']] }]) expect(wrongPhrase(4, over as never)).not.toBeNull();
    expect(chordUnder('Bbmaj7', 60).map(noteName)).toEqual(['D3', 'F3', 'A3', 'Bb3']);
  });
});

describe('the pedal and the words along a tune', () => {
  it('ft_1_39.AC14 holds what the pedal holds until it comes up, or the same key comes again', () => {
    const { sounds } = soundsOf(staffItem(staff('C4 E4 C4 G4 F4', { pedals: [[0, 3]] })));
    expect(sounds.map((s) => Math.round(s.to * 10) / 10)).toEqual([2, 4, 4, 4, 4.9]);
  });

  it('ft_1_39.AC15 asks for the notes a word is meant for, or those with the pedal down or up', () => {
    const words: [number, string][] = [[0, 'dolce'], [2, 'm.s.'], [4, 'maestoso'], [5, 'm.d.']];
    expect(placesAsked(6, 'dolce', { words })).toEqual([0, 1, 2, 3]);
    expect(placesAsked(6, 'leftHand', { words })).toEqual([2, 3, 4]);
    expect(placesAsked(6, 'pedalUp', { pedals: [[1, 3]] })).toEqual([0, 4, 5]);
    const of = [{ notes: 'C4 D4 E4 F4', beats: [1, 1, 1, 1], pedals: [[1, 2]], asks: 'pedalDown' }, { notes: 'E4 D4 C4 F4', beats: [1, 1, 1, 1], words: [[2, 'una corda']], asks: 'unaCorda' }];
    const items = lessonItems(itemsSchema.parse({ kind: 'find', of }), 'seed', 8);
    expect(new Set(items.map((i) => i.answer.join(' ')))).toEqual(new Set(['62 64', '60 65']));
    expect(() => itemsSchema.parse({ kind: 'find', of: [{ ...of[0], asks: 'dolce' }, of[1]] })).toThrow();
  });
});

describe('simile', () => {
  const item = (over: Partial<Staff>) => staffItem(staff('C4 E4 G4 E4 F4 D4 E4 C4', over));
  it('ft_1_39.AC14 goes on with the sign every note had, or with those of the same beats', () => {
    const dots = item({ signs: [[0, 'staccato'], [1, 'staccato'], [2, 'staccato'], [3, 'staccato']], words: [[4, 'sim.']] });
    expect(holdAsks(dots)).toEqual(Array.from({ length: 8 }, () => 'short'));
    const accents = item({ signs: [[0, 'accent']], words: [[4, 'sim.']] });
    expect(withSimile(accents, 8).signs).toEqual([[0, 'accent'], [4, 'accent']]);
    // the staff itself writes only the word
    expect(lessonChart({ ...accents, played: 0 }, false).notes.filter((n) => n.articulations)).toHaveLength(1);
  });
  it('is not judged with nothing before it to go on with', () => {
    const of = [{ notes: 'C4 D4 E4 F4', words: [[2, 'sim.']] }, { notes: 'E4 D4 C4 F4' }];
    expect(() => itemsSchema.parse({ kind: 'read', touch: true, of })).toThrow();
  });
});
