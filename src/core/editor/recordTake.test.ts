import { describe, expect, it } from 'vitest';
import { emptyPiece, LENGTH_TICKS, MAX_BARS, placeNote, setMeter, setPickup, type EditorPiece } from './model';
import { runLengths, silenceLeft, takeStartBar, takeTick, writeTake, type TakeKey, type TakeOptions } from './recordTake';

const Q = 480;
const piece = (beats: 2 | 3 | 4 = 4, bars = 4): EditorPiece => emptyPiece({ title: 'T', hands: 'both', beats, bars });
const opts = (o: Partial<TakeOptions> = {}): TakeOptions => ({ staff: 'auto', grid: 'eighth', now: 0, ...o });
const key = (midi: number, down: number, up: number | null): TakeKey => ({ midi, down, up });
const shape = (p: EditorPiece) => p.notes.map((n) => `${n.hand} ${n.bar}:${n.start} ${n.step}${n.octave} ${n.length}${n.tieNext ? ' ~' : ''}`);

describe('takeTick', () => {
  it('turns song milliseconds after the first bar line into ticks at the tempo', () => {
    expect(takeTick(1500, 1000, 60)).toBe(Q / 2);
    expect(takeTick(1000 + 500, 1000, 120)).toBe(Q);
    expect(takeTick(900, 1000, 60)).toBeLessThan(0);
  });
});

describe('takeStartBar', () => {
  it('starts an empty piece at bar 0 and a written one after its last written bar', () => {
    expect(takeStartBar(piece())).toBe(0);
    const written = placeNote(piece(), { hand: 'LH', bar: 2, start: 0, length: 'quarter', step: 'C', octave: 3 });
    if (!written.ok) throw new Error(written.reason);
    expect(takeStartBar(written.piece)).toBe(3);
  });
});

describe('runLengths (ft_1_02f.AC10)', () => {
  const four = { pulse: Q, bar: 4 * Q };
  it('writes a run that starts on a beat as one length, or its whole beats and then the rest', () => {
    expect(runLengths(0, Q * 4, four)).toEqual(['whole']);
    expect(runLengths(0, Q * 1.5, four)).toEqual(['dottedQuarter']);
    expect(runLengths(Q, Q * 2, four)).toEqual(['half']);
    expect(runLengths(0, Q * 3.5, four)).toEqual(['dottedHalf', 'eighth']);
    expect(runLengths(0, Q * 1.75, four)).toEqual(['quarter', 'dottedEighth']);
    expect(runLengths(0, Q * 2.25, four)).toEqual(['half', 'sixteenth']);
  });

  it('fills an off-beat start up to the next beat first, so the beat can be seen', () => {
    expect(runLengths(Q / 2, Q * 1.5, four)).toEqual(['eighth', 'quarter']);
    expect(runLengths(Q / 4, Q, four)).toEqual(['dottedEighth', 'sixteenth']);
    expect(runLengths(Q * 1.5, Q * 2.5, four)).toEqual(['eighth', 'half']);
    expect(runLengths(Q / 2, Q / 2, four)).toEqual(['eighth']);
  });

  it('keeps a quarter between two eighths whole, but not over the middle of a bar of four', () => {
    expect(runLengths(Q / 2, Q, four)).toEqual(['quarter']);
    expect(runLengths(Q * 1.5, Q, four)).toEqual(['eighth', 'eighth']);
    expect(runLengths(Q * 1.5, Q, { pulse: Q, bar: 3 * Q })).toEqual(['quarter']);
  });

  it('counts dotted quarters in 6/8 and halves in 2/2', () => {
    const six = { pulse: 1.5 * Q, bar: 3 * Q };
    expect(runLengths(0, Q * 2, six)).toEqual(['dottedQuarter', 'eighth']);
    expect(runLengths(0, Q * 3, six)).toEqual(['dottedHalf']);
    expect(runLengths(Q / 2, Q * 1.5, six)).toEqual(['quarter', 'eighth']);
    expect(runLengths(Q, Q * 2, { pulse: 2 * Q, bar: 4 * Q })).toEqual(['half']);
  });

  it('always adds up to the run', () => {
    for (const at of [four, { pulse: Q, bar: 3 * Q }, { pulse: 1.5 * Q, bar: 3 * Q }, { pulse: 2 * Q, bar: 4 * Q }]) {
      for (let from = 0; from < at.bar; from += Q / 4) {
        for (let run = Q / 4; from + run <= at.bar; run += Q / 4) {
          expect(runLengths(from, run, at).reduce((sum, l) => sum + LENGTH_TICKS[l], 0), `${from} ${run} of ${at.bar}`).toBe(run);
        }
      }
    }
  });
});

describe('writeTake (ft_1_02f.AC3)', () => {
  it('ft_1_02f.AC10 writes an off-beat start by the beats, in a pick-up bar too', () => {
    expect(shape(writeTake(piece(), 0, [key(60, 0, Q / 2), key(62, Q / 2, 2 * Q)], opts()).piece)).toEqual(['RH 0:0 C4 eighth', 'RH 0:240 D4 eighth ~', 'RH 0:480 D4 quarter']);
    // a pick-up of one eighth and a quarter in 6/8 stands at the end of its beat
    const made = setMeter(piece(), { beats: 6, unit: 8 });
    if (!made.ok) throw new Error('no 6/8');
    const up = setPickup(made.piece, 4);
    if (!up.ok) throw new Error('no pick-up');
    expect(shape(writeTake(up.piece, 0, [key(60, 0, 2 * Q)], opts()).piece)).toEqual(['RH 0:0 C4 eighth ~', 'RH 0:240 C4 dottedQuarter']);
  });

  it('writes a played tune on the grid, a slightly early or late key snapped to the nearest step', () => {
    const keys = [key(60, -30, 470), key(62, 500, 950), key(64, 940, 1900)];
    expect(shape(writeTake(piece(), 0, keys, opts()).piece)).toEqual(['RH 0:0 C4 quarter', 'RH 0:480 D4 quarter', 'RH 0:960 E4 half']);
  });

  it('puts keys from middle C up on the right hand and below it on the left, or all on a fixed staff', () => {
    const keys = [key(48, 0, Q), key(60, 0, Q)];
    expect(shape(writeTake(piece(), 0, keys, opts()).piece)).toEqual(['RH 0:0 C4 quarter', 'LH 0:0 C3 quarter']);
    expect(shape(writeTake(piece(), 0, keys, opts({ staff: 'RH' })).piece)).toEqual(['RH 0:0 C3 quarter', 'RH 0:0 C4 quarter']);
  });

  it('makes keys of one hand that start on one step a chord as long as its longest key', () => {
    const keys = [key(60, 0, 400), key(64, 40, Q * 2 - 10), key(67, 20, Q)];
    expect(shape(writeTake(piece(), 0, keys, opts()).piece)).toEqual(['RH 0:0 C4 half', 'RH 0:0 E4 half', 'RH 0:0 G4 half']);
  });

  it('cuts a held note where the next note of its hand starts (legato overlap) and leaves a gap as a rest', () => {
    const keys = [key(60, 0, Q + 100), key(62, Q, Q * 2), key(64, Q * 3, Q * 4)];
    expect(shape(writeTake(piece(), 0, keys, opts()).piece)).toEqual(['RH 0:0 C4 quarter', 'RH 0:480 D4 quarter', 'RH 0:1440 E4 quarter']);
  });

  it('gives a very short tap one grid step', () => {
    expect(shape(writeTake(piece(), 0, [key(60, 0, 20)], opts()).piece)).toEqual(['RH 0:0 C4 eighth']);
    expect(shape(writeTake(piece(), 0, [key(60, 0, 20)], opts({ grid: 'quarter' })).piece)).toEqual(['RH 0:0 C4 quarter']);
    expect(shape(writeTake(piece(), 0, [key(60, 0, 20)], opts({ grid: 'sixteenth' })).piece)).toEqual(['RH 0:0 C4 sixteenth']);
  });

  it('ties a note held over a bar line', () => {
    const keys = [key(60, Q * 3, Q * 6)];
    expect(shape(writeTake(piece(), 0, keys, opts()).piece)).toEqual(['RH 0:1440 C4 quarter ~', 'RH 1:0 C4 half']);
  });

  it('ft_1_02f.AC4 writes a held key up to now, so the bar being played shows it', () => {
    expect(shape(writeTake(piece(), 0, [key(60, 0, null)], opts({ now: Q * 2 })).piece)).toEqual(['RH 0:0 C4 half']);
  });

  it('ft_1_02f.AC5 starts at the bar given and keeps what was written before it', () => {
    const first = writeTake(piece(), 0, [key(60, 0, Q)], opts()).piece;
    const next = writeTake(first, 1, [key(62, 0, Q)], opts()).piece;
    expect(shape(next)).toEqual(['RH 0:0 C4 quarter', 'RH 1:0 D4 quarter']);
  });

  it('ft_1_02f.AC7 adds bars four at a time as the take goes on, never past the limit', () => {
    const grown = writeTake(piece(4, 4), 0, [key(60, Q * 4 * 5, Q * 4 * 5 + Q)], opts()).piece;
    expect(grown.bars).toBe(8);
    expect(shape(grown)).toEqual(['RH 5:0 C4 quarter']);
    const full = writeTake(piece(4, MAX_BARS), 0, [key(60, Q * 4 * MAX_BARS, Q * 4 * MAX_BARS + Q)], opts());
    expect(full.piece.notes).toEqual([]);
    expect(full.dropped).toEqual([{ midi: 60, down: Q * 4 * MAX_BARS, why: 'past the last bar' }]);
  });

  it('leaves out a key played in the count-in and a key outside the keyboard, and says so', () => {
    const result = writeTake(piece(), 0, [key(60, -Q, -Q / 2), key(20, 0, Q), key(62, 0, Q)], opts());
    expect(shape(result.piece)).toEqual(['RH 0:0 D4 quarter']);
    expect(result.dropped.map((d) => d.why)).toEqual(['before the start', 'outside the keyboard']);
  });

  it('fills a pick-up bar first, then whole bars', () => {
    const picked = setPickup(piece(3, 4), 1);
    if (!picked.ok) throw new Error(picked.reason);
    const keys = [key(67, 0, Q), key(72, Q, Q * 4)];
    expect(shape(writeTake(picked.piece, 0, keys, opts()).piece)).toEqual(['RH 0:0 G4 quarter', 'RH 1:0 C5 dottedHalf']);
  });

  it('is the same piece for the same keys, whatever their order', () => {
    const keys = [key(64, Q, Q * 2), key(60, 0, Q), key(48, 0, Q * 2)];
    const a = writeTake(piece(), 0, keys, opts()).piece;
    const b = writeTake(piece(), 0, [...keys].reverse(), opts()).piece;
    expect(a).toEqual(b);
  });
});

describe('silenceLeft (ft_1_02f.AC6)', () => {
  it('counts the beats of silence left before the take ends by itself, all of them while a key is held', () => {
    const left = (keys: TakeKey[], now: number) => silenceLeft(keys, now, Q, 8);
    expect(left([key(60, 0, Q)], Q)).toBe(8);
    // a rest shorter than a beat takes nothing off, so the mark stands still while the student plays
    expect(left([key(60, 0, Q)], Q * 1.9)).toBe(8);
    expect(left([key(60, 0, Q)], Q * 2)).toBe(7);
    expect(left([key(60, 0, Q)], Q * 8.9)).toBe(1);
    expect(left([key(60, 0, Q)], Q * 9)).toBe(0);
    expect(left([key(60, 0, Q)], Q * 20)).toBe(0);
    expect(left([key(60, 0, null)], Q * 9)).toBe(8);
    expect(left([], Q * 4)).toBe(4);
  });
});
