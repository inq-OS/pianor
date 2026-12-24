import { describe, expect, it } from 'vitest';
import raw from '../../../content/solo/jazz-cells.json';
import { Random } from '../random';
import { type Colour, colourOf, loadCells } from './cells';
import { makeSolo, rhythmOf, type SoloChord } from './solo';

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
  it('ft_1_81.AC20 opens with a riff of another rhythm than those it is told were heard', () => {
    for (let i = 0; i < 60; i++) {
      const heard: string[] = [];
      for (let k = 0; k < 4; k++) {
        const riff = solo(minor, `h${i}-${k}`, { develop: 1, heard }).find((p) => p.idea === 'riff');
        if (!riff) continue;
        expect(heard).not.toContain(rhythmOf(riff.notes));
        heard.push(rhythmOf(riff.notes));
      }
    }
  });
  it('has riffs of many rhythms: none is on more than four of them, nor on more than two over one chord', () => {
    const riffs = cells.filter((c) => c.role === 'riff' || c.role === 'easy').map((c) => ({ over: c.over, rhythm: c.notes.map((n) => `${n.at}:${n.len}`).join(' ') }));
    for (const { over: colour, rhythm } of riffs) {
      const same = riffs.filter((r) => r.rhythm === rhythm);
      expect(same.length, rhythm).toBeLessThanOrEqual(4);
      expect(same.filter((r) => r.over === colour).length, `${colour} ${rhythm}`).toBeLessThanOrEqual(2);
    }
  });
  it('hears a plain major chord a fifth over a minor one as its dominant, the home chord never', () => {
    expect(colourOf('', true, false)).toBe('dark');
    expect(colourOf('', true, true)).toBe('maj');
    expect(colourOf('', false, false)).toBe('maj');
  });
  it('takes ideas up again only when told to develop', () => {
    const again = (develop: number) => Array.from({ length: 40 }, (_, i) => solo(minor, `d${i}`, { develop })).flat().filter((p) => p.idea !== 'new').length;
    expect(again(0)).toBe(0);
    expect(again(1)).toBeGreaterThan(again(0.3));
  });
});
