import { describe, expect, it } from 'vitest';
import cellsJson from '../../../content/solo/jazz-cells.json';
import { Random } from '../random.ts';
import { loadCells } from '../solo/cells.ts';
import { colourOver, jazzLine } from './jazz.ts';

const cells = loadCells(cellsJson);
const C = [60, 62, 64, 65, 67, 69, 71];
const line = (seed: string, beats = 12) => jazzLine(cells, { root: 0, colour: 'maj' }, beats, { low: 55, high: 76 }, 0.6, new Random(seed));

describe('what a jazz player makes up over one chord (ft_1_82 slice 4)', () => {
  it('ft_1_82.AC22 hears what kind of chord sounds from its notes, and from the place\'s scale where it has no third', () => {
    expect(colourOver(38, [62, 65, 69, 72], C)).toBe('m');
    expect(colourOver(43, [67, 71, 74, 77], C)).toBe('dom');
    expect(colourOver(43, [67, 71, 74, 78], C)).toBe('maj');
    expect(colourOver(36, [64, 67, 72, 74], C)).toBe('maj');
    expect(colourOver(47, [62, 65, 69], C)).toBe('hd');
    expect(colourOver(33, [60, 64, 67], C)).toBe('m');
    // no third: D minor's F stands in the scale, F sharp does not
    expect(colourOver(38, [62, 67, 69], C)).toBe('m');
    expect(colourOver(38, [62, 67, 69], [62, 64, 66, 67, 69, 71, 73])).toBe('maj');
  });

  it('ft_1_82.AC22 its line starts at once, fits the time and the instrument, and its eighths swing', () => {
    for (let i = 0; i < 40; i++) {
      const notes = line(`${i}`)!;
      expect(notes[0]!.at).toBe(0);
      expect(notes.at(-1)!.at).toBeLessThanOrEqual(12);
      notes.forEach((n, k) => {
        expect(n.len).toBeGreaterThan(0);
        expect(n.midi).toBeGreaterThanOrEqual(55);
        expect(n.midi).toBeLessThanOrEqual(76);
        if (k > 0) expect(n.at).toBeGreaterThan(notes[k - 1]!.at);
      });
    }
    const lengths = Array.from({ length: 40 }, (_, i) => line(`${i}`)!).flat().map((n) => n.len);
    const many = (from: number, to: number) => lengths.filter((l) => l > from && l < to).length;
    // even only where a beat is told in smaller notes
    expect(many(0.57, 0.68)).toBeGreaterThan(10 * many(0.45, 0.55));
    expect(many(0.32, 0.43)).toBeGreaterThan(10 * many(0.45, 0.55));
  });

  it('ft_1_82.AC22 every other line takes up how its last one began, over the chord now, and goes on after a breath', () => {
    const before = [{ at: 0, len: 0.67, midi: 64 }, { at: 0.67, len: 0.33, midi: 67 }, { at: 1, len: 1, midi: 72 }, { at: 3, len: 2, midi: 67 }];
    const over = { root: 9, colour: 'm' } as const, range = { low: 55, high: 76 };
    const lines = Array.from({ length: 60 }, (_, i) => jazzLine(cells, over, 9, range, 0.6, new Random(`${i}`), before)!);
    const known = lines.filter((n) => Math.abs(n[1]!.at - 0.67) < 0.01 && n[2]!.at === 1 && n[2]!.len === 1 && n[1]!.midi > n[0]!.midi && n[2]!.midi > n[1]!.midi);
    expect(known.length).toBeGreaterThan(15);
    expect(known.length).toBeLessThan(45);
    for (const n of known) expect(n[3]!.at).toBeGreaterThanOrEqual(3);
  });

  it('ft_1_82.AC22 one seed gives one line, another another; with no room for a phrase there is none', () => {
    expect(line('a')).toEqual(line('a'));
    expect(new Set(Array.from({ length: 20 }, (_, i) => JSON.stringify(line(`${i}`)))).size).toBeGreaterThan(17);
    expect(line('a', 5)).toBeNull();
  });
});
