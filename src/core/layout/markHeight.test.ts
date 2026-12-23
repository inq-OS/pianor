import { describe, expect, it } from 'vitest';
import { markHeight } from './markHeight';

/** Heights in staff spaces down the sheet: the mark's usual place `base`, the lane's dots and the mistake rings by it. */
describe('markHeight', () => {
  it('stays at its usual place with nothing by it', () => {
    expect(markHeight({ base: 5, dots: [], rings: [] })).toBe(5);
    // a dot or a ring well below it is not by it
    expect(markHeight({ base: 5, dots: [7], rings: [7] })).toBe(5);
  });

  it('stands over the dots, and further over a mistake ring', () => {
    expect(markHeight({ base: 5, dots: [5], rings: [] })).toBeCloseTo(3.9);
    expect(markHeight({ base: 5, dots: [], rings: [5.4] })).toBeCloseTo(3);
    expect(markHeight({ base: 5, dots: [5], rings: [5.4] })).toBeCloseTo(3);
  });

  it('stands over a ring it would meet only once the dots have lifted it', () => {
    expect(markHeight({ base: 4.6, dots: [4.55], rings: [3.15] })).toBeCloseTo(0.75);
  });

  it('on a first line with little room goes up to the top of the sheet, and never falls back onto the ring', () => {
    // the ring's centre at 2.7: 2.4 over it is off the sheet, the top is still 2.1 clear of it
    expect(markHeight({ base: 2.25, dots: [], rings: [2.7] })).toBeCloseTo(0.6);
    expect(markHeight({ base: 2.25, dots: [2.25], rings: [2.7] })).toBeCloseTo(0.6);
  });

  it('with no room over the ring at all still stands over the dots', () => {
    expect(markHeight({ base: 2.2, dots: [2.2], rings: [1.5] })).toBeCloseTo(1.1);
  });

  it('with no room over the dots either stays where it was', () => {
    expect(markHeight({ base: 1.2, dots: [1.2], rings: [] })).toBe(1.2);
    expect(markHeight({ base: 1.2, dots: [], rings: [1.5] })).toBe(1.2);
  });
});
