import { describe, expect, it } from 'vitest';
import raw from '../../../content/solo/jazz-cells.json';
import { Random } from '../random';
import { type Colour, loadCells } from './cells';
import { makeSolo, type SoloChord } from './solo';

const cells = loadCells(raw);
const BAR = 1920;
const over = (...bars: [number, Colour][][]): SoloChord[] =>
  bars.flatMap((bar, b) => bar.map(([root, colour], i) => ({ tick: b * BAR + (i * BAR) / bar.length, ticks: BAR / bar.length, root, colour })));
const minor = over([[9, 'm6']], [[9, 'm6']], [[2, 'm6']], [[2, 'm6']], [[4, 'dark']], [[4, 'dark']], [[9, 'm6']], [[9, 'm6']], [[2, 'm6']], [[2, 'm6']], [[9, 'm6']], [[9, 'm6']], [[5, 'dom']], [[4, 'dark']], [[9, 'm6']], [[4, 'dark']]);
const quick = over(...Array.from({ length: 4 }, (): [number, Colour][][] => [[[10, 'maj'], [11, 'dim']], [[0, 'm'], [5, 'dom']], [[2, 'hd'], [7, 'dark']], [[0, 'm'], [5, 'dom']]]).flat());
const solo = (chords: SoloChord[], seed: string, more = {}) => makeSolo({ chords, cells, range: { low: 50, high: 76 }, talk: 0.5, develop: 0.6, ...more }, new Random(seed));
const every = [minor, quick].flatMap((chords) => Array.from({ length: 100 }, (_, i) => ({ chords, i, phrases: solo(chords, `s${i}`) })));

describe('a solo joined from phrases', () => {
  it('sounds one note at a time, inside the instrument and the form', () => {
    for (const { chords, i, phrases } of every) {
      const notes = phrases.flatMap((p) => p.notes);
      const end = chords.at(-1)!.tick + BAR;
      notes.forEach((n, k) => {
        expect(n.midi >= 50 && n.midi <= 76, `solo ${i}, note ${k} is ${n.midi}`).toBe(true);
        expect(n.tick + n.dur <= (notes[k + 1]?.tick ?? end) + 1, `solo ${i}, note ${k} at ${n.tick} for ${n.dur}, next ${notes[k + 1]?.tick}`).toBe(true);
      });
    }
  });
  it('breathes between its phrases', () => {
    for (const { phrases } of every) phrases.slice(1).forEach((p, k) => { const tail = phrases[k]!.notes.at(-1)!; expect(p.notes[0]!.tick).toBeGreaterThan(tail.tick + 1); });
    const counts = every.map((e) => e.phrases.length);
    expect(Math.min(...counts)).toBeGreaterThanOrEqual(3);
  });
  it('is the same solo for the same seed and another for another', () => {
    expect(solo(minor, 'a')).toEqual(solo(minor, 'a'));
    expect(solo(minor, 'a')).not.toEqual(solo(minor, 'b'));
  });
  it('takes ideas up again only when told to develop', () => {
    const again = (develop: number) => Array.from({ length: 40 }, (_, i) => solo(minor, `d${i}`, { develop })).flat().filter((p) => p.idea !== 'new').length;
    expect(again(0)).toBe(0);
    expect(again(1)).toBeGreaterThan(again(0.3));
  });
});
