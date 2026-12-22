// Covers ft_1_39.AC8.
import { describe, expect, it } from 'vitest';
import { knownMarks } from './knownMarks';

const LESSONS = [{ id: 'half-step', topic: 'D1' }, { id: 'whole-step', topic: 'D2' }, { id: 'major-scale', topic: 'E1' }];

describe('the marks a student knows from the lessons with a medal', () => {
  it('ft_1_39.AC8 knows none before a medal, then each step from the lesson that teaches it', () => {
    expect([...knownMarks(LESSONS, {})]).toEqual([]);
    expect([...knownMarks(LESSONS, { 'half-step': 'bronze' })]).toEqual(['half']);
    expect([...knownMarks(LESSONS, { 'whole-step': 'gold', 'half-step': 'gold' })]).toEqual(['half', 'whole']);
  });

  it('ft_1_39.AC8 learns no term from a lesson on another topic', () => {
    expect([...knownMarks(LESSONS, { 'major-scale': 'gold' })]).toEqual([]);
  });
});
