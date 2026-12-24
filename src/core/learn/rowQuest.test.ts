// Covers ft_1_77.AC2, ft_1_83.AC1: which step of a quest is tried for a round, and which of them leave the student's row alone.
import { describe, expect, it } from 'vitest';
import { stepsToTry } from './rowQuest';

const STEPS = ['a', 'b', 'c', 'd'] as const;
const told = (...args: Parameters<typeof stepsToTry<(typeof STEPS)[number]>>) => stepsToTry(...args).map(({ step, again }) => step + (again ? '!' : '')).join(' ');

describe('the steps to try for a round', () => {
  it('the step now comes first, then the others in their order, and all of them count', () => {
    expect(told(STEPS, 'c')).toBe('c a b d');
  });

  it('a step cleared on an earlier day comes back before the step now and leaves the row alone', () => {
    expect(told(STEPS, 'c', { due: 'a' })).toBe('a! c b d');
    expect(told(STEPS, 'd', { due: 'd' })).toBe('d! a b c');
  });

  it("a character's need that the step now does not fit falls back to the hardest step before it, asked again; a harder one counts", () => {
    expect(told(STEPS, 'c', { asked: true })).toBe('c b! a! d');
    expect(told(STEPS, 'a', { asked: true })).toBe('a b c d');
  });
});
