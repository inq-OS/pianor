// Covers ft_1_59.AC17: the number a lesson's end offers.
import { describe, expect, it } from 'vitest';
import { numberToPractise } from './practise';

const offer = (id: string, reading: number, learned = false) => ({ id, demand: { reading }, learned });
const picked = (offers: ReturnType<typeof offer>[], reading = 3) => numberToPractise(offers, { reading })?.id ?? null;

describe('the number to practise after a lesson (ft_1_59.AC17)', () => {
  it('ft_1_59.AC17 takes the first in order that is not learned and near the student', () => {
    expect(picked([offer('far', 7), offer('done', 2, true), offer('near', 4), offer('easy', 1)])).toBe('near');
  });
  it('ft_1_59.AC17 takes the nearest where every one left is far, and a learned one only when all are', () => {
    expect(picked([offer('far', 9), offer('less far', 6), offer('done', 3, true)])).toBe('less far');
    expect(picked([offer('far', 9, true), offer('near', 3, true)])).toBe('near');
  });
  it('ft_1_59.AC17 offers none for a lesson no number practises', () => {
    expect(picked([])).toBeNull();
  });
});
