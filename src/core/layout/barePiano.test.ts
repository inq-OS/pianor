// Covers ft_1_07.AC11.
import { describe, expect, it } from 'vitest';
import { BARE_PIANO, bareLayout, pressBare, type PlayedColumn } from './barePiano';

const OPTIONS = { viewport: { width: 1920, height: 900 } };
const RANGE = { low: 36, high: 96 };
const play = (keys: readonly number[], gapMs = 500): readonly PlayedColumn[] =>
  keys.reduce<readonly PlayedColumn[]>((played, midi, i) => pressBare(played, midi, i * gapMs), []);

describe('the bare piano writes what is played (ft_1_07.AC11)', () => {
  it('ft_1_07.AC11 a key after a key stands in the next column, keys struck together in one', () => {
    let played = play([60, 62]);
    expect(played.map((c) => c.keys)).toEqual([[60], [62]]);
    const at = 5000;
    played = pressBare(played, 67, at);
    played = pressBare(played, 60, at + BARE_PIANO.togetherMs);
    // the clock may read a key of the same moment a little early
    played = pressBare(played, 64, at - 5);
    expect(played.map((c) => c.keys)).toEqual([[60], [62], [60, 64, 67]]);
    expect(pressBare(played, 64, at + 10)).toBe(played);
    expect(pressBare(played, 69, at + BARE_PIANO.togetherMs + 1)).toHaveLength(4);
  });

  it('ft_1_07.AC11 a full staff is cleared by the next key, not by a key of its last chord', () => {
    const full = play(Array.from({ length: BARE_PIANO.columns }, () => 60));
    expect(full).toHaveLength(BARE_PIANO.columns);
    const last = full.at(-1)!.atMs;
    expect(pressBare(full, 64, last + 10)).toHaveLength(BARE_PIANO.columns);
    expect(pressBare(full, 64, last + 500).map((c) => c.keys)).toEqual([[64]]);
  });

  it('ft_1_07.AC11 the keys go on the treble staff from middle C up and on the bass under it, named, with their sharps', () => {
    const { notes } = bareLayout(play([60, 59, 61, 60]), OPTIONS, RANGE);
    const byTime = [...notes].sort((a, b) => a.x - b.x);
    expect(byTime.map((n) => [n.staff, n.position, n.label, n.accidental?.alter ?? null])).toEqual([
      [0, -2, 'C', null], [1, 9, 'B', null], [0, -2, 'C#', 1], [0, -2, 'C', 0],
    ]);
    expect(notes.every((n) => n.stem === null && n.filled)).toBe(true);
  });

  it('ft_1_07.AC11 an empty staff shows both staves and nothing that tells of time', () => {
    const layout = bareLayout([], OPTIONS, RANGE);
    expect(layout.systems[0]!.staves).toHaveLength(2);
    expect(layout.barlines).toHaveLength(1);
    expect([layout.notes, layout.rests, layout.timeSignatures]).toEqual([[], [], []]);
  });

  it('ft_1_07.AC11 no key of the piano moves or shrinks the staff, and the laptop holds it whole', () => {
    const frame = (played: readonly PlayedColumn[]) => { const l = bareLayout(played, OPTIONS, RANGE); return { S: l.staffSpace, lines: l.staffLines.map((s) => s.y), fits: l.fits }; };
    const empty = frame([]);
    expect(empty.fits).toBe(true);
    for (const keys of [[36], [96], [60, 61, 59, 58], Array.from({ length: BARE_PIANO.columns }, (_, i) => 61 + i), Array.from({ length: BARE_PIANO.columns }, () => 61)]) expect(frame(play(keys))).toEqual(empty);
    // a chord with sharps of both hands in every column: still on the paper, column after column
    const chords = Array.from({ length: BARE_PIANO.columns }).reduce<readonly PlayedColumn[]>((p, _, i) => [54, 58, 61, 66, 70].reduce((q, midi) => pressBare(q, midi, i * 500), p), []);
    expect(frame(chords)).toMatchObject({ S: empty.S, lines: empty.lines });
    const xs = bareLayout(chords, OPTIONS, RANGE).notes.map((n) => n.x);
    expect(Math.max(...xs)).toBeLessThan(OPTIONS.viewport.width);
  });

  it('ft_1_07.AC11 every key of a full piano and a whole arm on the keys can be written', () => {
    for (let midi = 0; midi <= 127; midi++) expect(bareLayout(play([midi]), OPTIONS, RANGE).notes).toHaveLength(1);
    const arm = Array.from({ length: 24 }, (_, i) => 48 + i);
    expect(bareLayout(play(arm, 1), OPTIONS, { low: 21, high: 108 }).notes).toHaveLength(24);
  });
});
