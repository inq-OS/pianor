// Covers ft_1_39.AC21: a dance told by one bar of its tune.
import { describe, expect, it } from 'vitest';
import { spellingToMidi } from '../chart/pitch';
import { danceAsked, danceRight, type Dance } from './dances';
import { itemsSchema, standingMarks } from './lesson';
import { spelledNotes } from './parts';

const right = (dance: Dance, names: string, beats: number[]) => { const written = spelledNotes(names); return danceRight(dance, 0, written.length - 1, { written, beats, inBar: beats.reduce((sum, n) => sum + n, 0) }); };

describe('a bar of a dance', () => {
  it('ft_1_39.AC21 is told by its lengths, and a waltz and a march by their low notes', () => {
    expect(right('waltzBar', 'C4 E4 G4', [1, 1, 1])).toBe(true);
    expect(right('waltzBar', 'G4 E4 A4', [1, 1, 1])).toBe(false);
    expect(right('marchBar', 'C4 G4 E4 A4', [1, 1, 1, 1])).toBe(true);
    // the second low note is no lower than a high one
    expect(right('marchBar', 'C4 G4 A4 B4', [1, 1, 1, 1])).toBe(false);
    expect(right('sarabandeBar', 'G4 C4', [1, 2])).toBe(true);
    expect(right('sarabandeBar', 'G4 C4', [2, 1])).toBe(false);
    expect(right('mazurkaBar', 'G4 A4 C5 C4', [0.5, 0.5, 1, 1])).toBe(true);
    expect(right('tangoBar', 'G4 A4 C5 C4', [1.5, 0.5, 1, 1])).toBe(true);
    expect(right('tangoBar', 'G4 A4 C5 C4', [1, 1, 1, 1])).toBe(false);
  });

  it('ft_1_39.AC21 is asked only of a tune that has it once', () => {
    const written = spelledNotes('C4 G4 E4 D4 F4 C4 A4 G4'), beats = [1, 1, 1, 1, 2, 1, 1, 1];
    expect(danceAsked('sarabandeBar', { written, beats, inBar: 3 })).toEqual([3, 4]);
    expect(danceAsked('waltzBar', { written, beats, inBar: 3 })).toBeNull();
    expect(danceAsked('mazurkaBar', { written, beats, inBar: 3 })).toBeNull();
    const tune = { notes: 'C4 G4 E4 D4 F4', beats: [1, 1, 1, 1, 2], measure: 'three', parts: [3] };
    expect(() => itemsSchema.parse({ kind: 'find', of: [{ ...tune, asks: 'waltzBar' }, { ...tune, asks: 'sarabandeBar' }] })).not.toThrow();
    expect(() => itemsSchema.parse({ kind: 'find', of: [{ ...tune, asks: 'tangoBar' }, { ...tune, asks: 'sarabandeBar' }] })).toThrow();
  });

  it('ft_1_39.AC21 a bar hidden in a longer part counts too', () => {
    const tune = (notes: string) => ({ notes, beats: notes.split(' ').map(() => 1), measure: 'three', parts: [3], asks: 'waltzBar' });
    const of = (notes: string) => () => itemsSchema.parse({ kind: 'find', of: [tune(notes), tune('C4 G4 E4 G4 E4 D4')] });
    expect(of('D4 G4 E4 A4 G4 E4 G4 F4 D4')).not.toThrow();
    expect(of('C4 G4 E4 D4 G4 E4 F4 G4 A4')).toThrow();
  });

  it('ft_1_39.AC21 a mark stands on one whole bar of its meter, of notes with their own lengths', () => {
    const left = (names: string, mark: [number, number, Dance], over: object = {}) => standingMarks({ notes: spelledNotes(names).map(spellingToMidi), names, marks: [{ from: mark[0], to: mark[1], kind: mark[2] }], ...over }).length;
    expect(left('C4 G4 E4 A4', [0, 3, 'marchBar'])).toBe(1);
    expect(left('C4 G4 E4 A4', [0, 2, 'waltzBar'])).toBe(0);
    expect(left('C4 G4 E4 A4 F4 G4', [0, 3, 'marchBar'], { measure: 'three' })).toBe(0);
    expect(left('A4 C4 G4 E4 F4 G4', [1, 3, 'waltzBar'], { measure: 'three' })).toBe(0);
    expect(left('C4 G4 E4 A4', [0, 3, 'marchBar'], { measure: 'whole' })).toBe(0);
    expect(left('C4 G4 E4 A4 C4', [0, 3, 'marchBar'], { rhythm: '8 8 4 4 4' })).toBe(0);
  });
});
