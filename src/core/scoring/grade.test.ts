// Covers ft_0_10 reward signals: a Tempo pass is graded by core_12's play score, a Wait pass by pitch only.
import { describe, expect, it } from 'vitest';
import type { PlayStats } from '../judge/types';
import { passGrade } from './grade';
import { passStarsFor } from './stars';

function stats(overrides: Partial<PlayStats> = {}): PlayStats {
  return {
    notes: 10, firstTryCorrect: 10, mistakes: 0, accuracy: 1, rhythmErrorMs: null,
    hints: { noteNames: 0, fingers: 0 }, bothHands: { notes: 0, together: 0 }, ...overrides,
  };
}
const timing = (onTime: number) => ({ played: 10, onTime, early: 0, late: 10 - onTime, missed: 0, meanAbsErrorMs: null, score: onTime * 10 });

describe('passGrade', () => {
  it('a Wait pass is graded by the notes right the first time only', () => {
    expect(passGrade(stats({ firstTryCorrect: 8, accuracy: 0.8 }), 100)).toBe(0.8);
  });

  it('a Tempo pass with every note right but none on time is graded 0.7, not 1: rhythm counts', () => {
    expect(passGrade(stats({ timing: timing(0) }), 100)).toBe(0.7);
  });

  it('a Tempo pass all right and on time at full speed is graded 1, at half speed 0.95', () => {
    expect(passGrade(stats({ timing: timing(10) }), 100)).toBe(1);
    expect(passGrade(stats({ timing: timing(10) }), 50)).toBe(0.95);
  });

  it('a Tempo pass with 1 of 200 notes missed is not graded 1 and gets no five stars: five means every note', () => {
    const one = stats({ notes: 200, firstTryCorrect: 199, accuracy: 0.995, timing: { ...timing(199), played: 199, missed: 1 } });
    expect(passGrade(one, 100)).toBeLessThan(1);
    expect(passStarsFor(passGrade(one, 100))).toBe(4);
  });

  it('the other edges read the whole percent as before: a perfect pass at 95 percent tempo keeps five stars, 94.6 keeps four', () => {
    expect(passStarsFor(passGrade(stats({ timing: timing(10) }), 95))).toBe(5);
    expect(passGrade(stats({ notes: 50, firstTryCorrect: 47, accuracy: 0.94, timing: { ...timing(47), played: 47, missed: 3 } }), 100)).toBe(0.95);
  });
});
