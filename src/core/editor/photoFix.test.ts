// Covers ft_Y_04.AC18 (the photo tool: a key signature or a clef the reading got wrong).
import { describe, expect, it } from 'vitest';
import { keyAlters } from '../chart/key';
import { emptyPiece, soundingMidi, type EditorNote, type EditorPiece } from './model';
import { handRanges, withFixes } from './photoFix';

const note = (over: Partial<EditorNote>): EditorNote => ({ hand: 'RH', bar: 0, start: 0, length: 'quarter', step: 'C', octave: 4, alter: 0, ...over });

function piece(notes: EditorNote[], fifths = 0): EditorPiece {
  return { ...emptyPiece({ title: 'Read', hands: 'both', beats: 4, bars: 4 }), fifths, notes };
}

const rekey = (read: EditorPiece, fifths: number) => withFixes(read, { fifths, clefs: { RH: 0, LH: 0 } }).piece;
const reclef = (read: EditorPiece, hand: 'RH' | 'LH', moves: 1 | -1) => withFixes(read, { fifths: null, clefs: { RH: 0, LH: 0, [hand]: moves } });
const names = (p: EditorPiece) => p.notes.map((n) => `${n.step}${n.octave}:${n.alter}`);

describe('the photo tool\'s fixes (ft_Y_04.AC18)', () => {
  it('ft_Y_04.AC18 a missed key signature: the notes that took the key take the new key, an accidental of its own stays', () => {
    const read = piece([note({ step: 'F' }), note({ step: 'F', alter: 1, start: 480 }), note({ step: 'C', alter: 1, start: 960 }), note({ step: 'G', grace: { step: 'F', octave: 4, alter: 0, slash: true }, start: 1440 })]);
    const g = rekey(read, 1);
    expect(g).toMatchObject({ fifths: 1, mode: 'major' });
    expect(g.notes.map((n) => n.alter)).toEqual([1, 1, 1, 0]);
    expect(g.notes[3]?.grace?.alter).toBe(1);
  });

  it('ft_Y_04.AC18 an accidental of its own is the same sign in the other clef, whatever the key does to the new line', () => {
    // G major, a natural before an F: moved twelve letters it is a natural before a D, not a flat; the key's F sharp a plain D
    const up = reclef(piece([note({ step: 'F', octave: 3 }), note({ step: 'F', octave: 3, alter: 1, bar: 1 })], 1), 'RH', 1);
    expect(names(up.piece)).toEqual(['D5:0', 'D5:0']);
    // two flats: a natural before a B becomes a natural before a G, not a sharp
    expect(reclef(piece([note({ step: 'B', octave: 2 })], -2), 'RH', 1).piece.notes[0]).toMatchObject({ step: 'G', octave: 4, alter: 0 });
  });

  it('ft_Y_04.AC18 the fixes are made from the reading each time: a key passed on the way leaves no trace', () => {
    const read = piece([note({ step: 'F' }), note({ step: 'F', alter: 1, bar: 1 }), note({ step: 'B', alter: -1, bar: 2 })]);
    const none = { RH: 0, LH: 0 };
    expect(withFixes(read, { fifths: null, clefs: none })).toEqual({ piece: read, offKeys: false });
    const there = withFixes(read, { fifths: 1, clefs: none }).piece;
    expect(there.notes.map((n) => n.alter)).toEqual([1, 1, -1]);
    expect(withFixes(read, { fifths: 0, clefs: none }).piece.notes.map((n) => n.alter)).toEqual([0, 1, -1]);
    const both = withFixes(read, { fifths: 1, clefs: { RH: -1, LH: 0 } });
    expect(names(both.piece)).toEqual(['A2:0', 'A2:1', 'D3:-1']);
    expect(withFixes(read, { fifths: null, clefs: { RH: -4, LH: 0 } }).offKeys).toBe(true);
  });

  it('ft_Y_04.AC18 a clef and a key put right together: a flat of its own stays one where the read key has a flat on the new line', () => {
    const read = piece([note({ step: 'D', octave: 3, alter: -1 }), note({ step: 'D', octave: 3, bar: 1, grace: { step: 'D', octave: 3, alter: -1, slash: true } })], -1);
    const right = withFixes(read, { fifths: 0, clefs: { RH: 1, LH: 0 } }).piece;
    expect(names(right)).toEqual(['B4:-1', 'B4:0']);
    expect(right.notes[1]?.grace).toMatchObject({ step: 'B', octave: 4, alter: -1 });
    // a sheet in any key, read in the bass clef and in any other key, is the sheet again; but for a sign that says what the misread key says
    const letters = ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const;
    for (let sheet = -4; sheet <= 4; sheet++) for (let read = -4; read <= 4; read++) for (const [i, step] of letters.entries()) for (const sign of [null, -1, 0, 1] as const) {
      // twelve letters under step 5 is an octave and five letters down: C5 is read as E3
      const low = letters[(i + 2) % 7]!;
      const bass = { step: low, octave: i + 2 >= 7 ? 4 : 3 };
      if (sign !== null && sign === keyAlters(read)[low]) continue;
      const misread = piece([note({ ...bass, alter: sign ?? keyAlters(read)[low] })], read);
      const put = withFixes(misread, { fifths: sheet, clefs: { RH: 1, LH: 0 } }).piece;
      expect(names(put), `${step} ${sign} in ${sheet} read in ${read}`).toEqual([`${step}5:${sign ?? keyAlters(sheet)[step]}`]);
    }
  });

  it('ft_Y_04.AC18 a staff read in the wrong clef: one hand moves twelve letters, its accidentals with it', () => {
    // a treble staff read as bass: E4 on the bottom line came out G2
    const read = piece([note({ step: 'G', octave: 2 }), note({ step: 'B', octave: 2, alter: -1, start: 480 }), note({ hand: 'LH', step: 'C', octave: 3 })], 1);
    const up = reclef(read, 'RH', 1);
    expect(names(up.piece)).toEqual(['E4:0', 'G4:-1', 'C3:0']);
    // in G major an F takes the sharp: a D moved down to an F gets it, the flat sign on a line stays with the line
    const down = reclef(piece([note({ hand: 'LH', step: 'D', octave: 5 })], 1), 'LH', -1);
    expect(down.piece.notes[0]).toMatchObject({ step: 'F', octave: 3, alter: 1 });
    expect(reclef(piece([note({ step: 'G', octave: 2, grace: { step: 'F', octave: 2, alter: 0, slash: false } })]), 'RH', 1).piece.notes[0]?.grace).toMatchObject({ step: 'D', octave: 4 });
    // off the keyboard: no move
    const high = piece([note({ step: 'C', octave: 6 })]);
    expect(reclef(high, 'RH', 1)).toEqual({ piece: high, offKeys: true });
    expect(soundingMidi(up.piece.notes[0]!)).toBe(64);
  });

  it('ft_Y_04.AC18 shows each hand\'s lowest and highest note, so a hand read in the wrong clef stands out', () => {
    const read = piece([note({ step: 'G', octave: 5 }), note({ step: 'C', octave: 4, start: 480 }), note({ hand: 'LH', step: 'B', octave: 2, alter: -1 })]);
    expect(handRanges(read)).toEqual([
      { hand: 'RH', low: { step: 'C', octave: 4, alter: 0 }, high: { step: 'G', octave: 5, alter: 0 } },
      { hand: 'LH', low: { step: 'B', octave: 2, alter: -1 }, high: { step: 'B', octave: 2, alter: -1 } },
    ]);
    expect(handRanges(piece([]))).toEqual([]);
  });
});
