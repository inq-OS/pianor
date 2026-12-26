// Covers ft_1_39.AC21: a dance told by one bar of its tune.
import { describe, expect, it } from 'vitest';
import { danceAsked, danceRight, type Dance } from './dances';
import { itemsSchema } from './lesson';
import { spelledNotes } from './parts';

const right = (dance: Dance, names: string, beats: number[]) => { const written = spelledNotes(names); return danceRight(dance, 0, written.length - 1, { written, beats }); };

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
    expect(danceAsked('sarabandeBar', { written, beats }, [3, 5])).toEqual([3, 4]);
    expect(danceAsked('waltzBar', { written, beats }, [3, 5])).toBeNull();
    expect(danceAsked('mazurkaBar', { written, beats }, [3, 5])).toBeNull();
    const tune = { notes: 'C4 G4 E4 D4 F4', beats: [1, 1, 1, 1, 2], measure: 'three', parts: [3] };
    expect(() => itemsSchema.parse({ kind: 'find', of: [{ ...tune, asks: 'waltzBar' }, { ...tune, asks: 'sarabandeBar' }] })).not.toThrow();
    expect(() => itemsSchema.parse({ kind: 'find', of: [{ ...tune, asks: 'tangoBar' }, { ...tune, asks: 'sarabandeBar' }] })).toThrow();
  });
});
