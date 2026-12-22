import { describe, expect, it } from 'vitest';
import { EXCHANGE_RULES } from './answer';
import { SHOWN_FLAG, SHOW_GUARD_MS, showEndable, showSteps, showWanted } from './show';

const RULES_FOR_TEST = { ...EXCHANGE_RULES };
const onsets = [
  { midis: [60], noteIndexes: [0] },
  { midis: [62], noteIndexes: [1] },
  { midis: [64], noteIndexes: [2] },
  { midis: [65], noteIndexes: [3] },
];

describe('Kiur shows the exchange once (ft_1_21.AC27)', () => {
  it('ft_1_21.AC27 plays the answer with as many wrong keys as lose a token, one before each of the notes after the first', () => {
    const steps = showSteps(onsets, RULES_FOR_TEST);
    expect(steps.map((s) => s.kind)).toEqual(['key', 'wrong', 'key', 'wrong', 'key', 'key']);
    const wrongs = steps.filter((s) => s.kind === 'wrong');
    // each wrong key is a neighbour of the note awaited, never the note itself
    expect(wrongs.map((s) => Math.abs(s.midis[0] - (s.awaiting[0] ?? 0)))).toEqual([1, 1]);
    expect(wrongs.map((s) => s.wrong)).toEqual([1, 2]);
  });

  it('ft_1_21.AC27 a short answer shows as many wrong keys as it has notes after the first', () => {
    const steps = showSteps(onsets.slice(0, 2), RULES_FOR_TEST);
    expect(steps.map((s) => s.kind)).toEqual(['key', 'wrong', 'key']);
  });

  it('ft_1_21.AC27 a stray key in its first second does not end the showing', () => {
    expect(showEndable(0)).toBe(false);
    expect(showEndable(SHOW_GUARD_MS - 1)).toBe(false);
    expect(showEndable(SHOW_GUARD_MS)).toBe(true);
  });

  it('ft_1_21.AC27 is shown until the world holds its flag', () => {
    expect(showWanted({ flags: [] })).toBe(true);
    expect(showWanted({ flags: [SHOWN_FLAG] })).toBe(false);
  });
});
