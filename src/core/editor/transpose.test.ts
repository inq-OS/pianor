import { describe, expect, it } from 'vitest';
import { emptyPiece, soundingMidi, type EditorNote, type EditorPiece } from './model.ts';
import { keyAlters } from '../chart/key.ts';
import { transposePiece } from './transpose.ts';

type Pitch = [EditorNote['step'], number, EditorNote['alter']];
const tune = (pitches: readonly Pitch[], key: Partial<EditorPiece> = {}): EditorPiece => ({
  ...emptyPiece({ title: 'Tune', hands: 'RH', beats: 4, bars: 4 }), ...key,
  notes: pitches.map(([step, octave, alter], i) => ({ hand: 'RH', bar: Math.floor(i / 4), start: (i % 4) * 480, length: 'quarter', step, octave, alter })),
});
const names = (piece: EditorPiece) => piece.notes.map((n) => `${n.step}${n.alter > 0 ? '#' : n.alter < 0 ? 'b' : ''}${n.octave}`);
const inKey = (piece: EditorPiece, fifths: number, mode: 'major' | 'minor' = 'major'): EditorPiece => {
  const moved = transposePiece(piece, fifths, mode);
  if (!moved.ok) throw new Error(`refused in bar ${moved.bar}`);
  return moved.piece;
};

describe('a piece moved to another key', () => {
  const doReMi = tune([['C', 4, 0], ['D', 4, 0], ['E', 4, 0], ['F', 4, 1], ['G', 4, 0], ['B', 4, -1]]);

  it('ft_1_36.AC16 every note moves by one interval, spelled in the new key', () => {
    expect(names(inKey(doReMi, 2))).toEqual(['D4', 'E4', 'F#4', 'G#4', 'A4', 'C5']);
    expect(names(inKey(doReMi, -3))).toEqual(['Eb4', 'F4', 'G4', 'A4', 'Bb4', 'Db5']);
    expect(inKey(doReMi, 2)).toMatchObject({ fifths: 2, mode: 'major' });
  });

  it('ft_1_36.AC16 to any key and back the piece is as it was, and the interval is the same for every note', () => {
    const scale = tune(['C', 'D', 'E', 'F', 'G', 'A', 'B'].map((step): Pitch => [step as Pitch[0], 4, 0]));
    for (let a = -7; a <= 7; a++) {
      const there = inKey(scale, a);
      // the notes of the key stay notes of the key
      expect(there.notes.every((n) => n.alter === keyAlters(a)[n.step])).toBe(true);
      expect(new Set(there.notes.map((n, i) => soundingMidi(n) - soundingMidi(scale.notes[i]!))).size).toBe(1);
      for (let b = -7; b <= 7; b++) {
        const on = inKey(there, b);
        expect(Math.abs(soundingMidi(on.notes[0]!) - soundingMidi(there.notes[0]!))).toBeLessThanOrEqual(7);
        expect(names(inKey(on, a))).toEqual(names(there));
      }
    }
  });

  it('ft_1_36.AC16 to the relative minor nothing moves; a double sharp is written as the next letter', () => {
    expect(names(inKey(doReMi, 0, 'minor'))).toEqual(names(doReMi));
    expect(names(inKey(tune([['F', 4, 1], ['G', 4, 1]]), 6))).toEqual(['B#4', 'D5']);
  });

  it('ft_1_36.AC16 from every key to every key no note stays behind, whatever its sign, nor does a pre-note', () => {
    const signs = [-1, 0, 1] as const;
    const wrong: string[] = [];
    for (let from = -7; from <= 7; from++) for (let to = -7; to <= 7; to++) {
      const interval = soundingMidi(inKey(tune([['D', 4, 0]], { fifths: from }), to).notes[0]!) - soundingMidi({ step: 'D', octave: 4, alter: 0 });
      for (const step of ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const) for (const alter of signs) {
        const one = tune([[step, 4, alter]], { fifths: from });
        one.notes[0]!.grace = { step, octave: 4, alter, slash: true };
        const note = inKey(one, to).notes[0]!;
        for (const pitch of [note, note.grace!]) if (soundingMidi(pitch) - soundingMidi({ step, octave: 4, alter }) !== interval) wrong.push(`${step} ${alter} from ${from} to ${to}`);
      }
    }
    expect(wrong).toEqual([]);
  });

  it('ft_1_36.AC16 a pre-note moves with its note', () => {
    const graced = tune([['C', 4, 0]]);
    graced.notes[0]!.grace = { step: 'D', octave: 4, alter: 0, slash: true };
    expect(inKey(graced, 1).notes[0]!.grace).toEqual({ step: 'A', octave: 3, alter: 0, slash: true });
  });

  it('ft_1_36.AC16 goes the near way round the octave, and the other way when a note would leave the keyboard', () => {
    expect(names(inKey(tune([['F', 2, 0]], { fifths: -1 }), 1))).toEqual(['G2']);
    expect(names(inKey(tune([['G', 4, 0]], { fifths: 1 }), -1))).toEqual(['F4']);
    const low = inKey(tune([['C', 2, 0]]), 1);
    expect(names(low)).toEqual(['G2']);
    // the way back is the near one again, so what changed octave to fit comes back an octave away
    expect(names(inKey(low, 0))).toEqual(['C3']);
  });

  it('ft_1_36.AC16 a note that would leave the keyboard refuses the move and names its bar', () => {
    expect(transposePiece(tune([['C', 4, 0], ['C', 4, 0], ['C', 2, 0], ['C', 4, 0], ['C', 7, 0]]), 2, 'major')).toEqual({ ok: false, bar: 1 });
    expect(transposePiece(tune([['C', 2, 0], ['C', 7, 0]]), 1, 'major')).toEqual({ ok: false, bar: 0 });
  });
});
