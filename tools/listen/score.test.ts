// Covers how the listener is scored against recordings with known keys (ft_Y_25 plan, slice 0).
import { describe, expect, it } from 'vitest';
import { awaitedAt, parseKeyList, scoreHeard, stepsOf, sumScores, type TrueNote } from './score';

const on = (midi: number, timeMs: number) => ({ kind: 'on' as const, midi, velocity: 80, timeMs });
const note = (midi: number, onMs: number): TrueNote => ({ midi, onMs, offMs: onMs + 400 });

describe('scoring what the listener heard against the keys really struck', () => {
  it('reads a list of keys in seconds, and leaves its header out', () => {
    expect(parseKeyList('OnsetTime\tOffsetTime\tMidiPitch\r\n0.5\t2.25\t60\r\n0.1\t0.3\t64\n')).toEqual([
      { midi: 64, onMs: 100, offMs: 300 }, { midi: 60, onMs: 500, offMs: 2250 },
    ]);
  });

  it('takes keys struck together as one step, by the first of them', () => {
    expect(stepsOf([note(60, 0), note(64, 30), note(67, 45), note(60, 100)]).map((s) => s.keys)).toEqual([[60, 64, 67], [60]]);
  });

  it('counts each true note once: found, missed, and what was never played', () => {
    const score = scoreHeard([note(60, 1000), note(64, 2000)], [on(60, 1010), on(60, 1100), on(72, 1010), on(65, 3000)]);
    expect(score).toMatchObject({ notes: 2, found: 1, missed: 1, steps: 2, cleanSteps: 0 });
    expect(score.invented).toEqual({ again: 1, octave: 1, noStrike: 1 });
    expect(score.errorsMs).toEqual([10]);
  });

  it('a step is clean when all its keys and no other were heard', () => {
    expect(scoreHeard([note(60, 1000), note(64, 1000), note(62, 2000)], [on(60, 1005), on(64, 1005), on(62, 1990)])).toMatchObject({ cleanSteps: 2, missed: 0, invented: {} });
  });

  it('names an invented key by its distance from the nearest key struck then', () => {
    expect(scoreHeard([note(60, 1000)], [on(61, 1000), on(79, 1000), on(65, 1000)]).invented).toEqual({ neighbour: 1, overtone: 1, other: 1 });
  });

  it('gives the listener the keys of the step under way, or keys two half steps off them', () => {
    const steps = stepsOf([note(60, 1000), note(62, 2000)]);
    expect(awaitedAt(steps, 1100, 'right')).toEqual([60]);
    expect(awaitedAt(steps, 1600, 'right')).toEqual([62]);
    expect(awaitedAt(steps, 0, 'off')).toEqual([62]);
    expect(awaitedAt(steps, 0, 'none')).toEqual([]);
  });

  it('adds scores up', () => {
    const one = scoreHeard([note(60, 1000)], [on(61, 1000)]);
    expect(sumScores([one, one])).toMatchObject({ notes: 2, missed: 2, invented: { neighbour: 2 } });
  });
});
