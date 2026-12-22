import { describe, expect, it } from 'vitest';
import { emptyPiece, MAX_BARS, placeNote, setPickup, type EditorPiece } from './model';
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

describe('runLengths', () => {
  it('splits a run into the longest lengths first', () => {
    expect(runLengths(Q * 4)).toEqual(['whole']);
    expect(runLengths(Q * 3.5)).toEqual(['dottedHalf', 'eighth']);
    expect(runLengths(Q * 1.75)).toEqual(['dottedQuarter', 'sixteenth']);
    expect(runLengths(Q * 2.25)).toEqual(['half', 'sixteenth']);
  });
});

describe('writeTake (ft_1_02f.AC3)', () => {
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
