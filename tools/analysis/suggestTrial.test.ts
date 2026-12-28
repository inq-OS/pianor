import { describe, expect, it } from 'vitest';
import { shippedLadders } from '../../tests/helpers/ladders';
import { NUMBERS_HOME, readNumbers } from './learnerFiles';
import { offeredPieces, openOn, suggestJourney, suggestStudents, type SuggestRow, type TrialPiece } from './suggestTrial';

const ladders = shippedLadders('reading', 'values', 'intervals', 'hands', 'ear');
const offered = offeredPieces(ladders);
const journey = (name: string, exercises = true, days = 45) => suggestJourney(offered, ladders, suggestStudents(ladders).find((s) => s.name === name)!, { days, seed: 1, theory: 'fading', numbers: readNumbers(NUMBERS_HOME), exercises });

describe('the suggestion on simulated students (core_26 rule 8)', () => {
  it('core_26.AC1 a beginner always has something to play and meets the left hand within the first weeks', () => {
    const row = journey('new, never wins the later stages');
    expect(row.empty).toBe(0);
    expect(row.learned.length).toBeGreaterThan(4);
    expect(row.leftHand).toBeLessThan(21);
  });

  it('core_26.AC1 a slow beginner is given a piece with both hands together within two months', () => {
    expect(journey('new, never wins the later stages', true, 60).twoHands).toBeLessThan(60);
  });

  it('core_26.AC3 who takes one suggestion in five is shown other pieces, none for more than three days running', () => {
    const row = journey('new, takes one in five');
    expect(row.sameInARow).toBeLessThanOrEqual(3);
    expect(row.named).toBeGreaterThan(row.learned.length);
  });

  it('core_26.AC7 the exercises bring the reading up to the pieces, and cost no day of playing', () => {
    const [trained, without] = [true, false].map((on) => journey('new, never wins the later stages', on)) as [SuggestRow, SuggestRow];
    expect(trained.noteLag).toBeLessThan(without.noteLag / 2);
    expect(trained.empty).toBe(0);
  });

  it('core_26.AC9 who reads everything is asked only the scales and chords of their pieces', () => {
    const row = journey('reads everything');
    expect(row.exerciseDays).toBeGreaterThan(0);
    expect(row.pieceDays).toBe(row.exerciseDays);
  });

  it('ft_1_59.AC13 of an old book only the next number is offered, a tune of it counts towards that and stays offered', () => {
    const at = (number: number, shelved: boolean) => ({ id: `n${number}`, demand: {}, points: 5, place: { book: 'b', number }, shelved }) as unknown as TrialPiece;
    const pieces = [at(1, false), at(2, true), at(3, true)], open = (...known: string[]) => openOn(pieces, new Set(known), {}).map((p) => p.id);
    expect(open()).toEqual(['n1']);
    expect(open('n1')).toEqual(['n1', 'n2']);
    expect(open('n1', 'n2')).toEqual(['n1', 'n3']);
  });
});
