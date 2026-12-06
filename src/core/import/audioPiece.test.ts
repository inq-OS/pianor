import { describe, expect, it } from 'vitest';
import { toAbc } from '../editor/abc';
import { pieceProblem } from '../editor/model';
import type { LeadNote } from './melody';
import { beatsAt, draftFrom, guessGrid, guessKey, lengthsOf, secondsAt, studioDraft, type Grid } from './audioPiece';
import { checkOf } from './studio';

const lead = (start: number, end: number, midi: number, strength = 0.7): LeadNote => ({ start, end, midi, strength, others: [] });
const grid = (over: Partial<Grid> = {}): Grid => ({ bpm: 120, offset: 0, beats: 4, swing: false, ...over });
/** Half a second a beat at 120 beats a minute: beat n starts at n / 2 seconds. */
const beat = (n: number) => n / 2;
const own = { title: 'Test', fifths: 0, mode: 'major' as const };

describe('a lead line as a piece (ft_Y_23)', () => {
  it('ft_Y_23.AC4 snaps starts and ends to the sixteenth and writes the notes in the right hand', () => {
    const jitter = [0.012, -0.02, 0.015, -0.01];
    const leads = [60, 62, 64, 65].map((m, i) => lead(beat(i) + jitter[i]!, beat(i + 1) - 0.03, m));
    const { piece, dropped } = draftFrom(leads, grid(), own);
    expect(dropped).toEqual([]);
    expect(piece.hands).toBe('RH');
    expect(piece.bpm).toBe(120);
    expect(piece.bars).toBe(4);
    expect(piece.notes.map((n) => [n.bar, n.start, n.length, n.step])).toEqual([
      [0, 0, 'quarter', 'C'], [0, 480, 'quarter', 'D'], [0, 960, 'quarter', 'E'], [0, 1440, 'quarter', 'F'],
    ]);
    expect(pieceProblem(piece)).toBeNull();
    expect(toAbc(piece)).toContain('C');
  });

  it('ft_Y_23.AC4 splits a note across a bar line into tied notes of the lengths the piece maker has', () => {
    const { piece, dropped } = draftFrom([lead(beat(3), beat(7.25), 67), lead(beat(7.25), beat(8), 69)], grid(), own);
    expect(dropped).toEqual([]);
    expect(piece.notes.map((n) => [n.bar, n.start, n.length, n.tieNext === true])).toEqual([
      [0, 1440, 'quarter', true], [1, 0, 'dottedHalf', true], [1, 1440, 'sixteenth', false], [1, 1560, 'dottedEighth', false],
    ]);
    expect(pieceProblem(piece)).toBeNull();
    expect(lengthsOf(13)).toEqual(['dottedHalf', 'sixteenth']);
  });

  it('ft_Y_23.AC4 closes a gap of an eighth or less between notes and keeps a longer rest', () => {
    // the first note dies a sixteenth early (closed); the second is followed by a gap of a beat and a quarter (kept)
    const closed = draftFrom([lead(0, beat(0.75), 60), lead(beat(1), beat(1.75), 62), lead(beat(3), beat(4), 64)], grid(), own).piece;
    expect(closed.notes.map((n) => [n.start, n.length])).toEqual([[0, 'quarter'], [480, 'dottedEighth'], [1440, 'quarter']]);
  });

  it('ft_Y_23.AC4 keeps the stronger of two notes that snap to one sixteenth and lists the other', () => {
    const { piece, dropped } = draftFrom([lead(0, 0.2, 60, 0.4), lead(0.01, 0.4, 62, 0.8), lead(beat(1), beat(2), 64)], grid(), own);
    expect(piece.notes.map((n) => n.step)).toEqual(['D', 'E']);
    expect(dropped.map((d) => [d.midi, d.why])).toEqual([[60, 'two notes in one sixteenth']]);
  });

  it('ft_Y_24.AC2 gives the studio a draft whose problems are the bars where a note was left out', () => {
    const g = grid();
    const draft = draftFrom([lead(-1, -0.5, 60), lead(0, 0.2, 61, 0.3), lead(0.01, 0.4, 62, 0.8), lead(beat(5), beat(6), 20), lead(beat(4 * 32), beat(4 * 32 + 1), 64)], g, own);
    const made = studioDraft(draft, g);
    expect(made.kind).toBe('audio');
    expect(made.problems.map((p) => [p.bar, p.beat])).toEqual([[1, 1], [2, 2]]);
    expect(made.warnings).toHaveLength(4);
    expect(checkOf(made)).toEqual({ bars: 32, problemBars: [1, 2], readiness: 30 / 32 });
  });

  it('ft_Y_23.AC4 reads a swung pair as two straight eighths only when swing is on', () => {
    // long-short eighths: the second sounds two thirds of the way through its beat
    const leads = [lead(0, beat(2 / 3), 64), lead(beat(2 / 3), beat(1), 62), lead(beat(1), beat(1 + 2 / 3), 60), lead(beat(1 + 2 / 3), beat(2), 62)];
    const swung = draftFrom(leads, grid({ swing: true }), own).piece;
    expect(swung.notes.map((n) => [n.start, n.length])).toEqual([[0, 'eighth'], [240, 'eighth'], [480, 'eighth'], [720, 'eighth']]);
    const straight = draftFrom(leads, grid(), own).piece;
    expect(straight.notes.map((n) => n.length)).not.toEqual(['eighth', 'eighth', 'eighth', 'eighth']);
  });

  it('ft_Y_23.AC4 maps beats to seconds and back, swung or not', () => {
    for (const swing of [false, true]) {
      const g = grid({ swing, offset: 1.25, bpm: 93.5 });
      for (const b of [0, 0.5, 1, 2.25, 3.75, 7]) expect(beatsAt(secondsAt(b, g), g)).toBeCloseTo(b, 9);
    }
    expect(secondsAt(0.5, grid({ swing: true }))).toBeCloseTo(beat(2 / 3), 9);
  });

  it('ft_Y_23.AC4 lists the notes before the first bar and past the last, and keeps the rest', () => {
    const early = lead(-1, -0.5, 60);
    const fine = lead(0, 0.5, 62);
    const late = lead(beat(4 * 32), beat(4 * 32 + 1), 64);
    const { piece, dropped } = draftFrom([early, fine, late], grid(), own);
    expect(dropped.map((d) => [d.midi, d.why])).toEqual([[60, 'before the first bar'], [64, 'past the last bar']]);
    expect(piece.notes).toHaveLength(1);
    expect(piece.bars).toBe(32);
  });

  it('ft_Y_23.AC4 lists a note off the keyboard', () => {
    const { dropped, piece } = draftFrom([lead(0, 0.5, 20), lead(0.5, 1, 62)], grid(), own);
    expect(dropped.map((d) => [d.midi, d.why])).toEqual([[20, 'outside the keyboard']]);
    expect(piece.notes).toHaveLength(1);
  });

  it('ft_Y_23.AC4 spells black keys by the key and rounds the tempo into the piece maker', () => {
    const sharp = draftFrom([lead(0, 0.5, 66)], grid({ bpm: 92.6 }), { ...own, fifths: 2 }).piece;
    expect(sharp.bpm).toBe(93);
    expect([sharp.notes[0]!.step, sharp.notes[0]!.alter]).toEqual(['F', 1]);
    const flat = draftFrom([lead(0, 0.5, 70)], grid(), { ...own, fifths: -2 }).piece;
    expect([flat.notes[0]!.step, flat.notes[0]!.alter]).toEqual(['B', -1]);
  });
});

describe('guessing the grid and the key (ft_Y_23)', () => {
  it('ft_Y_23.AC5 finds the tempo and the first beat from where the notes start', () => {
    const bpm = 100;
    const leads = Array.from({ length: 24 }, (_, i) => {
      const t = 0.8 + (i * 60) / bpm + (i % 3 === 0 ? 0.015 : -0.01);
      return lead(t, t + 0.3, 60 + (i % 5));
    });
    const g = guessGrid(leads)!;
    expect(g.bpm).toBeGreaterThan(99);
    expect(g.bpm).toBeLessThan(101);
    expect(g.offset).toBeCloseTo(0.8, 1);
    expect(g.beats).toBe(4);
  });

  it('ft_Y_23.AC5 has no guess for a handful of notes', () => {
    expect(guessGrid([lead(0, 1, 60), lead(1, 2, 62)])).toBeNull();
  });

  it('ft_Y_23.AC5 guesses the key by the scale that holds most of the notes, minor too', () => {
    const line = (midis: number[]) => midis.map((m, i) => lead(i, i + 1, m));
    expect(guessKey(line([67, 69, 71, 72, 74, 72, 71, 69, 67]))).toEqual({ fifths: 0, mode: 'major' });
    expect(guessKey(line([69, 72, 71, 69, 68, 69, 71, 72, 74, 72, 71, 69, 69]))).toEqual({ fifths: 0, mode: 'minor' });
    expect(guessKey(line([66, 67, 69, 71, 73, 74, 73, 71, 69, 66, 62]))).toEqual({ fifths: 2, mode: 'major' });
    expect(guessKey(line([65, 69, 72, 69, 65, 67, 65]))).toEqual({ fifths: -1, mode: 'major' });
  });
});
