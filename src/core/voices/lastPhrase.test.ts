import { describe, expect, it } from 'vitest';
import { lastPhrase, type Press } from './lastPhrase';

/** Keys pressed after these waits, in milliseconds. */
const played = (keys: readonly (readonly [number, number])[], from = 0): Press[] => {
  let at = from;
  return keys.map(([midi, wait]) => ({ midi, atMs: (at += wait) }));
};

describe('the phrase the student has just played (ft_1_82.AC19)', () => {
  it('ft_1_82.AC19 is read in beats of the length played most, an uneven hand made even', () => {
    const phrase = lastPhrase(played([[60, 0], [60, 480], [67, 520], [67, 470], [69, 530], [69, 500], [67, 510]]))!;
    expect(phrase.map((n) => n.midi)).toEqual([60, 60, 67, 67, 69, 69, 67]);
    expect(phrase.map((n) => n.at)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(phrase.map((n) => n.len)).toEqual([1, 1, 1, 1, 1, 1, 2]);
  });

  it('ft_1_82.AC19 the same tune played slowly is the same phrase', () => {
    const keys = [[64, 0], [62, 1.5], [60, 0.5], [62, 1], [64, 1]] as const;
    const at = (beat: number) => lastPhrase(played(keys.map(([midi, wait]) => [midi, wait * beat])));
    expect(at(900)).toEqual(at(400));
    expect(at(400)!.map((n) => n.len)).toEqual([1.5, 0.5, 1, 1, 2]);
  });

  it('ft_1_82.AC19 begins after the last pause, and hears the top of a chord', () => {
    const phrase = lastPhrase(played([[72, 0], [71, 500], [72, 500], [60, 3000], [48, 10], [62, 490], [64, 500], [55, 5], [65, 500]]))!;
    expect(phrase.map((n) => n.midi)).toEqual([60, 62, 64, 65]);
  });

  it('ft_1_82.AC19 of playing that never stops it is no more than nine notes, from after the longest of them', () => {
    const run = Array.from({ length: 30 }, (_, i) => [60 + (i % 7), i === 24 ? 1000 : 400] as const);
    const phrase = lastPhrase(played(run))!;
    expect(phrase).toHaveLength(6);
    expect(phrase[0]!.midi).toBe(60 + (24 % 7));
    expect(lastPhrase(played(run.map(([midi]) => [midi, 400] as const)))).toHaveLength(9);
  });

  it('ft_1_82.AC19 a few single keys are no phrase', () => {
    expect(lastPhrase([])).toBeNull();
    expect(lastPhrase(played([[60, 0], [62, 400], [64, 400]]))).toBeNull();
    expect(lastPhrase(played([[60, 0], [62, 4000], [64, 5000], [65, 4500], [67, 300]]))).toBeNull();
  });
});
