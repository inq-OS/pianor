import { describe, expect, it } from 'vitest';
import { shippedLadders } from '../../tests/helpers/ladders';
import { NUMBERS_HOME, readNumbers } from './learnerFiles';
import { offeredPieces, suggestJourney, suggestStudents, type SuggestRow } from './suggestTrial';

const ladders = shippedLadders('reading', 'values', 'intervals', 'hands', 'ear');
const offered = offeredPieces(ladders);
const journey = (name: string, exercises = true) => suggestJourney(offered, ladders, suggestStudents(ladders).find((s) => s.name === name)!, { days: 45, seed: 1, theory: 'fading', numbers: readNumbers(NUMBERS_HOME), exercises });

describe('the suggestion on simulated students (core_26 rule 8)', () => {
  it('core_26.AC1 a beginner always has something to play and meets the left hand within the first weeks', () => {
    const row = journey('new, never wins the later stages');
    expect(row.empty).toBe(0);
    expect(row.learned.length).toBeGreaterThan(4);
    expect(row.leftHand).toBeLessThan(21);
  });

  it('core_26.AC3 who takes one suggestion in five is shown other pieces, none for more than three days running', () => {
    const row = journey('new, takes one in five');
    expect(row.sameInARow).toBeLessThanOrEqual(3);
    expect(row.named).toBeGreaterThan(row.learned.length);
  });

  it('core_26.AC7 the exercises bring the reading up to the pieces, cost no day of playing and end for who reads everything', () => {
    const [trained, without] = [true, false].map((on) => journey('new, never wins the later stages', on)) as [SuggestRow, SuggestRow];
    expect(trained.noteLag).toBeLessThan(without.noteLag / 2);
    expect(trained.empty).toBe(0);
    expect(journey('reads everything').exerciseDays).toBe(0);
  });
});
