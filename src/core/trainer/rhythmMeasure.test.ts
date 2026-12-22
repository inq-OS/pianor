// Spike B.1 (docs/architect/program-concepts.md section 7), the result held as numbers. Covers core_22.AC23.
// The plays are `synthetic`: a modelled student (tests/helpers/rhythmPlay.ts), never recorded from a keyboard.
import { describe, expect, it } from 'vitest';
import { CAREFUL, CAREFUL_BY_GAP, CASES, measureCell, UNEVEN, UNEVEN_BY_GAP } from '../../../tests/helpers/rhythmPlay';

const PLAYS = 300;
const PASS = 0.9;
const ALL = ['dotted', 'even', 'triplet', 'eighths'] as const;
const cell = (c: keyof typeof CASES, player = CAREFUL, places = 1) => measureCell(CASES[c], player, PLAYS, 7, places);

describe('rhythm told apart at the student\'s own pace, on synthetic plays (spike B.1)', () => {
  it('core_22.AC23 a careful player\'s rhythm is told from its rival at a single place, the triplet too', () => {
    for (const player of [CAREFUL, CAREFUL_BY_GAP]) for (const c of ALL) {
      const { gap } = cell(c, player);
      expect(gap.rightAccepted, `${player.name}, ${c} right`).toBeGreaterThanOrEqual(PASS);
      expect(gap.wrongRejected, `${player.name}, ${c} wrong`).toBeGreaterThanOrEqual(PASS);
    }
  });

  it('core_22.AC23 an uneven beginner whose wobble grows with the gap is told right over three places of a run', () => {
    for (const c of ALL) {
      const { gap } = cell(c, UNEVEN_BY_GAP, 3);
      expect(gap.rightAccepted, `${c} right`).toBeGreaterThanOrEqual(PASS);
      expect(gap.wrongRejected, `${c} wrong`).toBeGreaterThanOrEqual(PASS);
    }
  });

  it('core_22.AC23 an uneven beginner\'s dotted and even pairs are sorted wrong at most one time in ten over three places, whichever way they wobble', () => {
    for (const player of [UNEVEN, UNEVEN_BY_GAP]) for (const c of ['dotted', 'even'] as const) {
      const { gap } = cell(c, player, 3);
      expect(gap.rightRefused, `${player.name}, ${c} right`).toBeLessThanOrEqual(0.1);
      expect(gap.wrongAccepted, `${player.name}, ${c} wrong`).toBeLessThanOrEqual(0.1);
    }
  });

  it('core_22.AC23 a dot left out is told by a careful player at one place, and seldom called right for an uneven beginner over three', () => {
    expect(cell('dotLeftOut').gap.wrongRejected).toBeGreaterThanOrEqual(PASS);
    const { gap } = cell('dotLeftOut', UNEVEN_BY_GAP, 3);
    expect(gap.wrongRejected).toBeGreaterThanOrEqual(0.7);
    expect(gap.wrongAccepted).toBeLessThanOrEqual(0.1);
  });

  it('core_22.AC23 a wobble of an eighth of a beat on every onset hides two eighths from a swung pair (a known limit)', () => {
    expect(cell('eighths', UNEVEN, 3).gap.rightAccepted).toBeLessThan(PASS);
  });

  it('ft_1_64.AC1 Pulse tells a careful dotted pair from even, not two eighths from a swung pair, and fails the beginner', () => {
    expect(cell('dotted').pulse.wrongRejected).toBeGreaterThanOrEqual(PASS);
    expect(cell('eighths').pulse.wrongRejected).toBeLessThan(PASS);
    expect(cell('dotted', UNEVEN).pulse.rightAccepted).toBeLessThan(PASS);
  });
});
