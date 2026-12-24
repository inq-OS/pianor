import { describe, expect, it } from 'vitest';
import type { Ladder } from '../../src/core/concepts';
import { GENERATOR_LADDERS } from '../../src/game/generatorContent';
import { tuneRequest } from '../../src/core/boatround';
import { leftHand } from '../../src/core/lastword';

const ladders = GENERATOR_LADDERS as readonly Ladder[];
/** Reads C4 to C5 on the treble staff. */
const TREBLE = { 'reading-c4': 4, 'reading-g4': 2, 'reading-c5': 1 };
const BOTH = { ...TREBLE, 'reading-c4': 7, 'reading-c3': 5, hands: 2 };

describe('the tune a student is given (ft_1_86.AC5, ft_1_87.AC8, ft_1_88.AC7, ft_1_86.AC11)', () => {
  it('goes as high as they read, C4 to A4 at least and E5 at most', () => {
    expect([{}, TREBLE, { ...TREBLE, 'reading-c5': 3 }, { ...TREBLE, 'reading-c5': 6 }].map((levels) => tuneRequest(ladders, levels).high)).toEqual([5, 7, 9, 9]);
  });

  it('asks the left hand only once it plays and reads C3 to A3', () => {
    expect([TREBLE, { ...BOTH, hands: 1 }, { ...BOTH, 'reading-c3': 4 }, { ...BOTH, 'reading-c4': 5 }, BOTH].map((levels) => leftHand(ladders, levels).alone)).toEqual([false, false, false, false, true]);
    expect([BOTH, { ...BOTH, hands: 3 }, { ...BOTH, 'reading-c4': 6, hands: 3 }].map((levels) => leftHand(ladders, levels).byTurns)).toEqual([false, true, false]);
    expect([{ ...BOTH, hands: 5 }, { ...BOTH, hands: 6 }].map((levels) => leftHand(ladders, levels).together)).toEqual([false, true]);
  });

  it('stays where it is read an octave lower too only where the left hand plays it', () => {
    const wide = { ...BOTH, 'reading-c5': 3 };
    expect([tuneRequest(ladders, wide).high, tuneRequest(ladders, wide, { lower: true }).high]).toEqual([9, 7]);
    expect(tuneRequest(ladders, { ...wide, 'reading-across': 2 }, { lower: true }).high).toBe(9);
    // both hands at once never want one key
    expect(tuneRequest(ladders, wide, { lower: true, apart: true }).high).toBe(6);
  });
});
