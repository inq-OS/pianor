import { describe, expect, it } from 'vitest';
import { chartWith } from '../../../tests/helpers/charts';
import { semitoneAway } from './semitone';

describe('a number of an old book a semitone away (ft_1_59.AC19)', () => {
  const chart = (midis: number[], fifths: number) => {
    const c = chartWith(midis.map((midi, i) => ({ tick: i * 480, dur: 480, midi })));
    return { ...c, notes: c.notes.map((n) => ({ ...n, finger: 1 as const })), keyMap: [{ tick: 0, fifths, mode: 'major' as const }] };
  };
  const names = (c: ReturnType<typeof semitoneAway>) => c!.notes.map((n) => `${n.spelling.step}${['bb', 'b', '', '#', '##'][n.spelling.alter + 2]}`);

  it('ft_1_59.AC19 moves every note, written with the fewest signs: C to D flat and to B', () => {
    const c = chart([60, 64, 67], 0), up = semitoneAway(c, 1, true)!, down = semitoneAway(c, -1, true)!;
    expect([up.keyMap[0]!.fifths, down.keyMap[0]!.fifths]).toEqual([-5, 5]);
    expect(up.notes.map((n) => n.midi)).toEqual([61, 65, 68]);
    expect(down.notes.map((n) => n.midi)).toEqual([59, 63, 66]);
    expect([names(up), names(down)]).toEqual([['Db', 'F', 'Ab'], ['B', 'D#', 'F#']]);
  });

  it('ft_1_59.AC19 six signs take the old key\'s letter, F to F sharp and G to G flat, and no note a double sharp', () => {
    expect(semitoneAway(chart([65, 69], -1), 1, true)!.keyMap[0]!.fifths).toBe(6);
    expect(semitoneAway(chart([67, 71], 1), -1, true)!.keyMap[0]!.fifths).toBe(-6);
    const raised = semitoneAway(chart([65, 71, 72], -1), 1, true)!;
    expect(raised.notes.map((n) => n.midi)).toEqual([66, 72, 73]);
    expect(raised.notes.every((n) => Math.abs(n.spelling.alter) < 2)).toBe(true);
  });

  it('ft_1_59.AC19 keeps the fingers only where the book says so, and stays on the 61 keys', () => {
    const c = chart([36, 40, 43], 0);
    expect(semitoneAway(c, 1, true)!.notes.map((n) => n.finger)).toEqual([1, 1, 1]);
    expect(semitoneAway(c, 1, false)!.notes.every((n) => n.finger === undefined)).toBe(true);
    expect(Math.min(...semitoneAway(c, -1, true)!.notes.map((n) => n.midi))).toBeGreaterThanOrEqual(36);
  });
});
