import { describe, expect, it } from 'vitest';
import { chartSchema } from '../chart/schema';
import { lessonChart } from './chart';
import { lessonItems, type LessonItem } from './lesson';
import { doneHeads, motifAgain, playedPath, wrongPhrase } from './phrase';
import { staffItem } from './run';
import { soundsOf } from './sounds';

const three = { measure: 'three' as const };
const item = (rest: Partial<LessonItem>): LessonItem => ({ shown: [60, 62, 64, 65], answer: [60, 62, 64, 65], ...rest });

describe('the lengths, signs and repeats of a lesson staff', () => {
  it('ft_1_39.AC15 plays repeated bars twice, and the second ending in place of the first', () => {
    // A |: B | C :| D
    expect(playedPath(8, { beats: [2, 1, 2, 1, 2, 1, 2, 1], ...three, repeats: [{ from: 1, to: 2 }] })).toEqual([0, 1, 2, 3, 4, 5, 2, 3, 4, 5, 6, 7]);
    // A | 1. B :| 2. C
    expect(playedPath(3, { beats: [3, 3, 3], ...three, repeats: [{ from: 0, to: 1, endings: true }] })).toEqual([0, 1, 0, 2]);
    expect(playedPath(4, {})).toBeUndefined();
  });

  it('refuses lengths, signs and repeats that are not over the notes', () => {
    expect(wrongPhrase(4, { beats: [1, 1, 1, 1] })).toBeNull();
    expect(wrongPhrase(4, { beats: [1, 1, 2] })).toMatch(/length for each/);
    expect(wrongPhrase(3, { beats: [1, 2, 2] })).toMatch(/bar line/);
    expect(wrongPhrase(3, { beats: [1, 1, 1] })).toMatch(/not full/);
    expect(wrongPhrase(2, { beats: [2, 2], ties: [0] })).toMatch(/plain notes/);
    expect(wrongPhrase(2, { signs: [[2, 'accent']] })).toMatch(/past its notes/);
    expect(wrongPhrase(2, { signs: [[0, 'p'], [0, 'f']] })).toMatch(/twice/);
    expect(wrongPhrase(2, { signs: [[1, 'p'], [0, 'f']] })).toMatch(/order/);
    expect(wrongPhrase(2, { beats: [4, 4], repeats: [{ from: 0, to: 1, endings: true }] })).toMatch(/repeat/);
    expect(wrongPhrase(3, { beats: [4, 4, 4], repeats: [{ from: 0, to: 1, endings: true }] })).toBeNull();
  });

  it('ft_1_39.AC15 turns the notes of a second time back to be played once it has begun', () => {
    const path = [0, 1, 2, 0, 1, 2];
    expect([...doneHeads({ path }, 3)]).toEqual([0, 1, 2]);
    expect([...doneHeads({ path }, 4)]).toEqual([0]);
    expect([...doneHeads({ path: [0, 1, 0, 2] }, 3)].sort()).toEqual([0, 1]);
    // an order that jumps but comes back to nothing leaves every note played done
    expect([...doneHeads({ path: [2, 0, 3, 1] }, 3)].sort()).toEqual([0, 2, 3]);
  });

  it('finds the one bar that says the first again', () => {
    expect(motifAgain({ notes: 'C4 D4 E4 C4 D4 C4 E4 E4 D4 C4 D4 E4', beats: [1, 1, 2, 1, 1, 2, 1, 1, 2, 1, 1, 2] })).toEqual([9, 10, 11]);
    expect(motifAgain({ notes: 'C4 D4 E4 C4 D4 E4', beats: [1, 1, 2, 2, 1, 1] })).toBeNull();
  });

  it('writes them as a chart the staff can read', () => {
    const chart = lessonChart({ ...staffItem({ notes: [60, 62, 64, 65, 67], marks: [], beats: [1, 2, 1.5, 0.5, 1], measure: 'three', signs: [[0, 'p'], [0, 'accent'], [4, 'fermata']], repeats: [{ from: 0, to: 0 }] }), played: 0 }, false);
    expect(chartSchema.safeParse(chart).error).toBeUndefined();
    expect(chart.notes.map((n) => [n.tick, n.dur, n.bar])).toEqual([[0, 480, 0], [480, 960, 0], [1440, 720, 1], [2160, 240, 1], [2400, 480, 1]]);
    expect(chart.notes[0]).toMatchObject({ dynamic: 'p', articulations: ['accent'] });
    expect(chart.repeats).toEqual([{ startBar: 0, endBar: 0 }]);
  });
});

describe('how Kiur plays a phrase', () => {
  it('joins the notes under a slur, lets go early under a dot and late under a fermata', () => {
    const { sounds, beats } = soundsOf(item({ slurs: [[0, 1]], signs: [[2, 'staccato'], [3, 'fermata']] }));
    expect(sounds.map((s) => s.from)).toEqual([0, 1, 2, 3]);
    expect(sounds[0]!.to).toBe(1);
    expect(sounds[1]!.to).toBeLessThan(2);
    expect(sounds[2]!.to).toBeCloseTo(2.5);
    expect(sounds[3]!.to).toBeGreaterThan(4.5);
    expect(beats).toBe(5);
  });

  it('strikes an accent harder than the notes beside it, and each loudness harder than the one before', () => {
    const accents = soundsOf(item({ signs: [[1, 'accent']] })).sounds.map((s) => s.velocity);
    expect(accents[1]! - accents[0]!).toBeGreaterThan(15);
    const loud = soundsOf(item({ signs: [[0, 'pp'], [1, 'mp'], [2, 'ff']] })).sounds.map((s) => s.velocity);
    expect(loud[0]! < loud[1]! && loud[1]! < loud[2]!).toBe(true);
    // a loudness holds until the next one
    expect(loud[3]).toBe(loud[2]);
  });

  it('plays a repeated bar both times, each note as long as it is written', () => {
    const { sounds, beats } = soundsOf(item({ answer: [60, 62, 60, 62, 64], path: [0, 1, 0, 1, 2], beats: [2, 1, 3] }));
    expect(sounds.map((s) => s.from)).toEqual([0, 2, 3, 5, 6]);
    expect(beats).toBe(9);
  });
});

describe('questions answered in an order of their own', () => {
  it('ft_1_39.AC15 four notes by their loudness, from the softest up or the loudest down, never as they stand', () => {
    for (const q of lessonItems({ kind: 'dynamics' }, 'a', 40)) {
      const at = ['pp', 'p', 'mp', 'mf', 'f', 'ff'], loud = q.path!.map((head) => at.indexOf(q.signs![head]![1]));
      expect(loud).toEqual([...loud].sort((a, b) => (q.named === 'softToLoud' ? a - b : b - a)));
      expect(new Set(q.shown).size).toBe(4);
      expect(q.path).not.toEqual([0, 1, 2, 3]);
      expect(q.answer).toEqual(q.path!.map((head) => q.shown[head]));
    }
  });

  it('ft_1_39.AC15 the bar where a motif comes back, and the second phrase to its end', () => {
    const [motif, phrase] = ['motifAgain', 'secondPhrase'].map((named) => lessonItems({ kind: 'find', of: [
      { notes: 'C4 D4 E4 D4 C4 C4 D4 E4', beats: [1, 1, 2, 2, 2, 1, 1, 2] }, { notes: 'C4 D4 E4 F4 E4 D4 C4', beats: [1, 1, 2, 1, 1, 1, 1], second: 3 },
    ] }, 'a', 2).find((q) => q.named === named)!);
    expect(motif!.path).toEqual([5, 6, 7]);
    expect(phrase!.answer).toEqual([65, 64, 62, 60]);
  });
});
