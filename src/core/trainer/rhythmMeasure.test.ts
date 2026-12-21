// Spike B.1 (docs/architect/program-concepts.md section 7), the result held as numbers. Covers core_22.AC16.
// The plays are `synthetic`: a modelled student (tests/helpers/rhythmPlay.ts), never recorded from a keyboard.
import { describe, expect, it } from 'vitest';
import { CAREFUL, CASES, measureCell, UNEVEN } from '../../../tests/helpers/rhythmPlay';

const PLAYS = 300;
const PASS = 0.9;
const cell = (c: keyof typeof CASES, player = CAREFUL) => measureCell(CASES[c], player, PLAYS, 7);

describe('rhythm told apart at the student\'s own pace, on synthetic plays (spike B.1)', () => {
  it('core_22.AC16 the gap rule tells a careful player\'s dotted pair from an even pair and two eighths from a swung pair', () => {
    for (const c of ['dotted', 'even', 'eighths'] as const) {
      const { gap } = cell(c);
      expect(gap.rightAccepted, `${c} right`).toBeGreaterThanOrEqual(PASS);
      expect(gap.wrongRejected, `${c} wrong`).toBeGreaterThanOrEqual(PASS);
    }
  });

  it('core_22.AC16 a careful player\'s triplet is refused wrongly more than one play in ten (fails the spike)', () => {
    const { gap } = cell('triplet');
    expect(gap.rightAccepted).toBeLessThan(PASS);
    expect(gap.wrongRejected).toBeGreaterThanOrEqual(PASS);
  });

  it('core_22.AC16 the uneven beginner fails the spike: wrong rhythm is refused, but right playing is refused too', () => {
    for (const c of ['dotted', 'even', 'triplet', 'eighths'] as const) {
      const { gap } = cell(c, UNEVEN);
      expect(gap.rightAccepted, `${c} right`).toBeLessThan(PASS);
    }
    expect(cell('dotted', UNEVEN).gap.wrongRejected).toBeGreaterThanOrEqual(PASS);
  });

  it('ft_1_64.AC1 Pulse tells a careful dotted pair from even, not two eighths from a swung pair, and fails the beginner', () => {
    expect(cell('dotted').pulse.wrongRejected).toBeGreaterThanOrEqual(PASS);
    expect(cell('eighths').pulse.wrongRejected).toBeLessThan(PASS);
    expect(cell('dotted', UNEVEN).pulse.rightAccepted).toBeLessThan(PASS);
  });
});
