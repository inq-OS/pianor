// Covers ft_1_32.AC1.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { chartWith } from '../../../tests/helpers/charts';
import type { Chart } from '../chart';
import { buildSteps } from '../judge/steps';
import { handChart, handsOf, LEARN_RULES, learnPlan, learnUnits, oneHand, oneHandOnly, slipsAllowed, type LearnStep } from './plan';

/** A chart of `bars` 4/4 bars with one quarter note at the start of each bar listed in `played` (default every bar). */
function piece(bars: number, played?: readonly number[]): Chart {
  const with_ = played ?? Array.from({ length: bars }, (_, i) => i);
  const notes = with_.map((bar) => ({ tick: bar * 1920, dur: 480, midi: 60 + (bar % 7) }));
  // the last bar must exist even when it is empty: a long accompaniment note keeps it in the chart
  notes.push({ tick: (bars - 1) * 1920, dur: 1920, midi: 48, track: 'bk' } as (typeof notes)[number]);
  return chartWith(notes);
}

/** Steps as "first-last" in printed bars (1-based), whole steps with their runs. */
const show = (steps: readonly LearnStep[]) => steps.map((s) => `${s.kind}:${s.firstBar + 1}-${s.lastBar + 1}${s.runs > 1 ? `x${s.runs}` : ''}${s.hand ? ` ${s.hand}` : ''}`);

describe('learnUnits', () => {
  it('is one unit per bar', () => {
    expect(learnUnits(piece(3))).toEqual([{ first: 0, last: 0 }, { first: 1, last: 1 }, { first: 2, last: 2 }]);
  });

  it('puts a pick-up with the first full bar', () => {
    const chart = piece(3);
    const pickup: Chart = { ...chart, bars: [{ index: 0, startTick: 0, endTick: 480 }, { index: 1, startTick: 480, endTick: 2400 }, { index: 2, startTick: 2400, endTick: 4320 }] };
    expect(learnUnits(pickup)).toEqual([{ first: 0, last: 1 }, { first: 2, last: 2 }]);
  });
});

describe('learnPlan', () => {
  it('grows bar by bar inside chunks of four, confirms each chunk, then plays the whole piece', () => {
    expect(show(learnPlan(piece(8)))).toEqual([
      'grow:1-1', 'grow:1-2', 'grow:1-3', 'grow:1-4', 'confirm:1-4',
      'grow:5-5', 'grow:5-6', 'grow:5-7', 'grow:5-8', 'confirm:5-8',
      'whole:1-8x3',
    ]);
  });

  it('joins chunks by doubling on longer pieces, right after the confirmation play of each pair', () => {
    expect(show(learnPlan(piece(16))).filter((s) => !s.startsWith('grow'))).toEqual([
      'confirm:1-4', 'confirm:5-8', 'join:1-8', 'confirm:9-12', 'confirm:13-16', 'join:9-16', 'whole:1-16x3',
    ]);
    expect(show(learnPlan(piece(32))).filter((s) => s.startsWith('join'))).toEqual(['join:1-8', 'join:9-16', 'join:1-16', 'join:17-24', 'join:25-32', 'join:17-32']);
  });

  it('never joins a pair that is the whole piece', () => {
    expect(show(learnPlan(piece(8))).some((s) => s.startsWith('join'))).toBe(false);
    expect(show(learnPlan(piece(12))).filter((s) => !s.startsWith('grow'))).toEqual(['confirm:1-4', 'confirm:5-8', 'join:1-8', 'confirm:9-12', 'whole:1-12x3']);
  });

  it('ends on a shorter chunk', () => {
    expect(show(learnPlan(piece(6)))).toEqual(['grow:1-1', 'grow:1-2', 'grow:1-3', 'grow:1-4', 'confirm:1-4', 'grow:5-5', 'grow:5-6', 'confirm:5-6', 'whole:1-6x3']);
  });

  it('a piece of one chunk ends on its confirmation play, which is the whole piece and asked as often', () => {
    expect(show(learnPlan(piece(4)))).toEqual(['grow:1-1', 'grow:1-2', 'grow:1-3', 'grow:1-4', 'confirm:1-4x3']);
    expect(show(learnPlan(piece(1)))).toEqual(['grow:1-1', 'confirm:1-1x3']);
  });

  it('adds two bars a step when the step size is 2', () => {
    expect(show(learnPlan(piece(8), 2))).toEqual(['grow:1-2', 'grow:1-4', 'confirm:1-4', 'grow:5-6', 'grow:5-8', 'confirm:5-8', 'whole:1-8x3']);
    expect(show(learnPlan(piece(5), 2)).slice(3)).toEqual(['grow:5-5', 'confirm:5-5', 'whole:1-5x3']);
  });

  it('skips a step that adds only bars with nothing to play', () => {
    expect(show(learnPlan(piece(8, [0, 2, 3, 4, 5, 6, 7]))).slice(0, 4)).toEqual(['grow:1-1', 'grow:1-3', 'grow:1-4', 'confirm:1-4']);
    // an empty first bar is learned with the bar after it
    expect(show(learnPlan(piece(4, [1, 2, 3])))).toEqual(['grow:1-2', 'grow:1-3', 'grow:1-4', 'confirm:1-4x3']);
    // empty last bars come with the confirmation play
    expect(show(learnPlan(piece(4, [0, 1])))).toEqual(['grow:1-1', 'grow:1-2', 'confirm:1-4x3']);
  });

  it('never plays a chunk with nothing to play on its own (a run that could not end)', () => {
    const lateStart = show(learnPlan(piece(16, [8, 9, 10, 11, 12, 13, 14, 15])));
    expect(lateStart.filter((s) => !s.startsWith('grow'))).toEqual(['confirm:9-12', 'confirm:13-16', 'join:9-16', 'whole:1-16x3']);
  });

  it('has no step for a piece with nothing to play', () => {
    expect(learnPlan(piece(4, []))).toEqual([]);
  });

  it('counts printed bars from the full bar after a pick-up', () => {
    const chart = piece(5);
    const pickup: Chart = { ...chart, bars: [{ index: 0, startTick: 0, endTick: 480 }, ...chart.bars.slice(1)] };
    const steps = learnPlan(pickup);
    expect(steps[0]).toMatchObject({ kind: 'grow', firstBar: 0, lastBar: 1, firstUnit: 0, lastUnit: 0 });
    expect(steps.at(-1)).toMatchObject({ kind: 'confirm', firstBar: 0, lastBar: 4 });
  });

  it('ft_1_32.AC1 the whole piece is asked three times perfectly in a row; every other step once', () => {
    const steps = learnPlan(piece(8));
    expect(steps.at(-1)).toMatchObject({ kind: 'whole', runs: 3 });
    expect(steps.slice(0, -1).every((s) => s.runs === 1)).toBe(true);
    // a piece of one chunk ends on its confirmation play, which is the whole piece: asked three times too (AX-1)
    expect(learnPlan(piece(4)).at(-1)).toMatchObject({ kind: 'confirm', firstBar: 0, lastBar: 3, runs: 3 });
  });

  it('property: every plan ends on the whole piece, every chunk is confirmed, and every grow step starts its chunk and grows', () => {
    fc.assert(fc.property(fc.integer({ min: 1, max: 40 }), fc.constantFrom(1 as const, 2 as const), (bars, size) => {
      const steps = learnPlan(piece(bars), size);
      expect(steps.at(-1)).toMatchObject({ kind: bars > 4 ? 'whole' : 'confirm', firstBar: 0, lastBar: bars - 1 });
      expect(steps.filter((s) => s.kind === 'confirm')).toHaveLength(Math.ceil(bars / 4));
      for (const [i, s] of steps.entries()) {
        if (s.kind !== 'grow') continue;
        expect(s.firstUnit % 4).toBe(0);
        const before = steps[i - 1];
        if (before?.kind === 'grow' && before.firstUnit === s.firstUnit) expect(s.lastUnit).toBeGreaterThan(before.lastUnit);
      }
    }));
  });
});

describe('hands apart', () => {
  /** `bars` bars, each with a right-hand quarter note and a left-hand one, except the left hand's bars in `lhRests`. */
  function twoHands(bars: number, lhRests: readonly number[] = []): Chart {
    const notes = Array.from({ length: bars }, (_, bar) => [
      { tick: bar * 1920, dur: 480, midi: 64, track: 'rh' },
      ...(lhRests.includes(bar) ? [] : [{ tick: bar * 1920, dur: 480, midi: 48, track: 'lh' }]),
    ]).flat();
    notes.push({ tick: (bars - 1) * 1920, dur: 1920, midi: 52, track: 'bk' }); // the last bar runs to its end
    return chartWith(notes);
  }

  it('ft_1_32.AC12 in a two-hand piece each growing step is played by the right hand alone, the left hand alone, then both', () => {
    expect(show(learnPlan(twoHands(2), 1, true))).toEqual([
      'grow:1-1 RH', 'grow:1-1 LH', 'grow:1-1', 'grow:1-2 RH', 'grow:1-2 LH', 'grow:1-2', 'confirm:1-2x3',
    ]);
  });

  it('ft_1_32.AC12 plays a step once when only one hand has notes in it, and changes nothing without hands apart or for one hand', () => {
    expect(show(learnPlan(twoHands(2, [0]), 1, true)).slice(0, 2)).toEqual(['grow:1-1', 'grow:1-2 RH']); // bar 1 is the right hand's alone
    expect(show(learnPlan(twoHands(2), 1, false))).toEqual(['grow:1-1', 'grow:1-2', 'confirm:1-2x3']);
    expect(show(learnPlan(piece(2), 1, true))).toEqual(['grow:1-1', 'grow:1-2', 'confirm:1-2x3']);
  });

  it('ft_1_32.AC12 the chart of a hand step shows and waits for that hand only', () => {
    const chart = twoHands(2);
    const right = handChart(chart, 'RH');
    expect(right.tracks.filter((t) => t.role === 'play').map((t) => t.hand)).toEqual(['RH']);
    expect(buildSteps(right).flatMap((s) => s.noteIndices.map((i) => right.notes[i]!.midi))).toEqual([64, 64]);
    expect(handChart(chart, undefined)).toBe(chart);
  });
});

describe('when the other hand comes in (ft_1_32 rule 13)', () => {
  /** `bars` bars, each with a right-hand quarter and a left-hand one, except the left hand's bars in `lhRests`. */
  function twoHands(bars: number, lhRests: readonly number[] = []): Chart {
    return chartWith(Array.from({ length: bars }, (_, bar) => [
      { tick: bar * 1920, dur: 480, midi: 64, track: 'rh' },
      ...(lhRests.includes(bar) ? [] : [{ tick: bar * 1920, dur: 480, midi: 48, track: 'lh' }]),
    ]).flat());
  }

  it('ft_1_32.AC12 every bar: the old hands-apart setting (true) plans the same as bar', () => {
    expect(show(learnPlan(twoHands(2), 1, 'bar'))).toEqual(show(learnPlan(twoHands(2), 1, true)));
  });

  it('ft_1_32.AC26 every line: each chunk is grown and confirmed by the right hand, then the left, then both', () => {
    expect(show(learnPlan(twoHands(2), 1, 'line'))).toEqual([
      'grow:1-1 RH', 'grow:1-2 RH', 'confirm:1-2x3 RH',
      'grow:1-1 LH', 'grow:1-2 LH', 'confirm:1-2x3 LH',
      'grow:1-1', 'grow:1-2', 'confirm:1-2x3',
    ]);
    const long = show(learnPlan(twoHands(8), 1, 'line'));
    // the second chunk starts with the right hand after the first chunk is done with both
    expect(long.slice(long.indexOf('confirm:1-4') + 1, long.indexOf('confirm:1-4') + 2)).toEqual(['grow:5-5 RH']);
    expect(long.at(-1)).toBe('whole:1-8x3');
  });

  it('ft_1_32.AC26 every line: a join comes once, after the chunk is confirmed by both hands', () => {
    // the join of bars 1-8 was asked after the right hand alone confirmed bars 5-8, and again after each hand
    const plan = show(learnPlan(twoHands(16), 1, 'line')).filter((s) => !s.startsWith('grow'));
    expect(plan).toEqual([
      'confirm:1-4 RH', 'confirm:1-4 LH', 'confirm:1-4',
      'confirm:5-8 RH', 'confirm:5-8 LH', 'confirm:5-8', 'join:1-8',
      'confirm:9-12 RH', 'confirm:9-12 LH', 'confirm:9-12',
      'confirm:13-16 RH', 'confirm:13-16 LH', 'confirm:13-16', 'join:9-16',
      'whole:1-16x3',
    ]);
  });

  it('ft_1_32.AC26 whole piece: the whole plan by the right hand, by the left, then by both', () => {
    const together = show(learnPlan(twoHands(8), 1, 'together'));
    const plan = show(learnPlan(twoHands(8), 1, 'piece'));
    expect(plan).toEqual([...together.map((s) => `${s} RH`), ...together.map((s) => `${s} LH`), ...together]);
  });

  it('ft_1_32.AC26 hands apart plays a step alone only where its bars hold both hands', () => {
    // bar 1 has the right hand only: no hand steps of bar 1 alone in any mode
    for (const mode of ['bar', 'line', 'piece'] as const) {
      expect(show(learnPlan(twoHands(2, [0]), 1, mode)).filter((s) => s.startsWith('grow:1-1 '))).toEqual([]);
    }
  });

  it('ft_1_32.AC26 one hand only: every step with that hand\'s notes by that hand alone, so the plan has no both-hands step', () => {
    const right = learnPlan(twoHands(2), 1, 'RH');
    expect(show(right)).toEqual(['grow:1-1 RH', 'grow:1-2 RH', 'confirm:1-2x3 RH']);
    expect(oneHandOnly(right)).toBe(true);
    expect(oneHandOnly(learnPlan(twoHands(2), 1, 'line'))).toBe(false);
    // the left hand rests in bar 2: a step there still has the left hand's bar 1
    expect(show(learnPlan(twoHands(2, [1]), 1, 'LH'))).toEqual(['grow:1-1 LH', 'grow:1-2 LH', 'confirm:1-2x3 LH']);
  });

  it('ft_1_32.AC26 a piece for one hand is learned as written in every mode', () => {
    for (const mode of ['bar', 'line', 'piece', 'RH', 'LH'] as const) expect(show(learnPlan(piece(2), 1, mode))).toEqual(['grow:1-1', 'grow:1-2', 'confirm:1-2x3']);
  });
});

describe('one hand in practice', () => {
  /** `bars` bars of a right-hand quarter and a left-hand quarter each; the left hand rests in `lhRests`, the right in `rhRests`. */
  function twoHands(bars: number, lhRests: readonly number[] = [], rhRests: readonly number[] = []): Chart {
    return chartWith(Array.from({ length: bars }, (_, bar) => [
      ...(rhRests.includes(bar) ? [] : [{ tick: bar * 1920, dur: 480, midi: 64, track: 'rh' }]),
      ...(lhRests.includes(bar) ? [] : [{ tick: bar * 1920, dur: 480, midi: 48, track: 'lh' }]),
    ]).flat());
  }
  const awaited = (chart: Chart) => buildSteps(chart).flatMap((s) => s.noteIndices.map((i) => chart.notes[i]!.midi));

  it('ft_0_15.AC7 the right hand alone awaits only the right hand, and the left hand rests on its own staff', () => {
    const { chart, resting } = oneHand(twoHands(3), 'RH');
    expect(awaited(chart)).toEqual([64, 64, 64]);
    expect(resting).toEqual(['lh']);
  });

  it('ft_0_15.AC7 the left hand alone awaits only the left hand, and the right hand rests', () => {
    const { chart, resting } = oneHand(twoHands(3), 'LH');
    expect(awaited(chart)).toEqual([48, 48, 48]);
    expect(resting).toEqual(['rh']);
  });

  it('ft_0_15.AC7 a hand whose bars are rests still waits through them, and both hands play as written when no hand is picked', () => {
    const piece = twoHands(3, [1]);
    expect(awaited(oneHand(piece, 'LH').chart)).toEqual([48, 48]);
    expect(oneHand(piece, undefined)).toEqual({ chart: piece, resting: [] });
  });

  it('ft_0_15.AC7 bars with one hand only play as written, so there is always a note to play', () => {
    const rightOnly = twoHands(2, [0, 1]);
    expect(handsOf(rightOnly)).toEqual(['RH']);
    expect(oneHand(rightOnly, 'LH')).toEqual({ chart: rightOnly, resting: [] });
    expect(handsOf(twoHands(2))).toEqual(['RH', 'LH']);
  });
});

describe('slipsAllowed: the gates by error rate (outside review point 7)', () => {
  it('allows slipsPer100 wrong keys per hundred notes, rounded down', () => {
    expect(LEARN_RULES.slipsPer100).toBe(1);
    expect([0, 30, 99, 100, 199, 200, 350].map((n) => slipsAllowed(n))).toEqual([0, 0, 0, 1, 1, 2, 3]);
  });

  it('reads the rate it is given, and none at a rate of nothing', () => {
    expect(slipsAllowed(250, 2)).toBe(5);
    expect(slipsAllowed(1000, 0)).toBe(0);
  });

  it('asks the same accuracy of a short and a long piece', () => {
    fc.assert(fc.property(fc.integer({ min: 1, max: 20 }), fc.integer({ min: 0, max: 5 }), (hundreds, per100) => slipsAllowed(100 * hundreds, per100) === hundreds * per100));
  });

  it('reads the live rules, so the System config page moves it', () => {
    const rules = LEARN_RULES as { slipsPer100: number };
    rules.slipsPer100 = 3;
    try {
      expect(slipsAllowed(100)).toBe(3);
    } finally {
      rules.slipsPer100 = 1;
    }
  });
});
