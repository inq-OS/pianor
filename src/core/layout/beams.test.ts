// Covers core_09.AC40: which notes are beamed, the run's stem direction and the second beams of sixteenths.
import { describe, expect, it } from 'vitest';
import { beamTicks, eighthBeamTicks } from '../chart/time';
import { beamsApart, planBeams, type BeamInput } from './beams';

const E = 240;
const S = 120;
const DE = 360;
const Q = 480;
const DQ = 720;
/** Notes one after another from tick 0 in 4/4 bars of 1920 ticks, all on the middle-line position unless given. */
function seq(durs: number[], positions: number[] = []): BeamInput[] {
  let tick = 0;
  return durs.map((dur, i) => {
    const input = { tick, dur, positions: [positions[i] ?? 2] };
    tick += dur;
    return input;
  });
}
const bars = (tick: number) => ({ index: Math.floor(tick / 1920), beatOrigin: Math.floor(tick / 1920) * 1920, eighthTicks: eighthBeamTicks({ num: 4, den: 4 }) });
const members = (inputs: BeamInput[]) => planBeams(inputs, beamTicks({ num: 4, den: 4 }), bars).map((r) => r.members);

describe('beam groups of 2/2, 3/8 and compound meters (core_09.AC71, d332)', () => {
  /** Notes from tick 0 in bars of `bar` ticks, beamed by the beam group of `meter`. */
  const runs = (meter: { num: number; den: number }, bar: number, durs: number[]) =>
    planBeams(seq(durs), beamTicks(meter), (tick) => ({ index: Math.floor(tick / bar), beatOrigin: Math.floor(tick / bar) * bar, eighthTicks: eighthBeamTicks(meter) })).map((r) => r.members);

  it('core_09.AC71 six eighths in 6/8 are two runs of three, never one of six or three pairs', () => {
    expect(runs({ num: 6, den: 8 }, 1440, [E, E, E, E, E, E])).toEqual([[0, 1, 2], [3, 4, 5]]);
  });

  it('core_09.AC71 three eighths in 3/8 are one run, and a bar line still breaks it', () => {
    expect(runs({ num: 3, den: 8 }, 720, [E, E, E, E, E, E])).toEqual([[0, 1, 2], [3, 4, 5]]);
  });

  it('core_09.AC71 nine eighths in 9/8 are three runs, and a quarter and an eighth leave the eighth alone', () => {
    expect(runs({ num: 9, den: 8 }, 2160, [E, E, E, E, E, E, E, E, E])).toEqual([[0, 1, 2], [3, 4, 5], [6, 7, 8]]);
    expect(runs({ num: 6, den: 8 }, 1440, [Q, E, Q, E])).toEqual([]);
  });

  it('core_09.AC71 six sixteenths in a dotted quarter are one run with their second beam joined through', () => {
    const [run] = planBeams(seq([S, S, S, S, S, S, DQ]), beamTicks({ num: 6, den: 8 }), (tick) => ({ index: Math.floor(tick / 1440), beatOrigin: Math.floor(tick / 1440) * 1440 }));
    expect(run!.members).toEqual([0, 1, 2, 3, 4, 5]);
    expect(run!.secondary).toEqual([{ from: 0, to: 1 }, { from: 1, to: 2 }, { from: 2, to: 3 }, { from: 3, to: 4 }, { from: 4, to: 5 }]);
  });

  it('core_09.AC71 the siciliano rhythm (dotted eighth, sixteenth, eighth) is one run in 6/8', () => {
    expect(runs({ num: 6, den: 8 }, 1440, [DE, S, E, DE, S, E])).toEqual([[0, 1, 2], [3, 4, 5]]);
  });

  it('core_09.AC71 2/2 joins four eighths of a half bar as 4/4 does; 2/4, 3/4 and 5/4 keep pairs', () => {
    expect(runs({ num: 2, den: 2 }, 1920, [E, E, E, E, Q, Q])).toEqual([[0, 1, 2, 3]]);
    expect(runs({ num: 2, den: 4 }, 960, [E, E, E, E])).toEqual([[0, 1], [2, 3]]);
    expect(runs({ num: 3, den: 4 }, 1440, [E, E, E, E, E, E])).toEqual([[0, 1], [2, 3], [4, 5]]);
    expect(runs({ num: 5, den: 4 }, 2400, [E, E, E, E, Q, Q, Q])).toEqual([[0, 1], [2, 3]]);
  });
});

describe('beam runs (core_09.AC40)', () => {
  it('core_09.AC40 joins the four eighths of a half bar of 4/4, never across the middle of the bar', () => {
    expect(members(seq([E, E, E, E, Q, Q]))).toEqual([[0, 1, 2, 3]]);
    expect(members(seq([E, E, E, E, E, E, E, E]))).toEqual([[0, 1, 2, 3], [4, 5, 6, 7]]);
    expect(members(seq([Q, E, E, E, E, Q]))).toEqual([[1, 2], [3, 4]]); // beats 2 and 3: on either side of the middle
  });

  it('core_09.AC40 keeps a beat of its own where a half bar holds more than four plain eighths', () => {
    expect(members(seq([E, E, S, S, S, S, Q, Q]))).toEqual([[0, 1], [2, 3, 4, 5]]);
    expect(members(seq([E, E, DE, S, Q, Q]))).toEqual([[0, 1], [2, 3]]);
    const triplet = [0, 160, 320].map((at): BeamInput => ({ tick: Q + at, dur: 160, positions: [2], written: E, tuplet: 0 }));
    expect(members([...seq([E, E]), ...triplet])).toEqual([[0, 1], [2, 3, 4]]);
  });

  it('core_09.AC40 four joined eighths have one stem direction, from the mean of all four heads', () => {
    const [run] = planBeams(seq([E, E, E, E], [0, 1, 5, 6]), beamTicks({ num: 4, den: 4 }), bars);
    expect(run).toEqual({ members: [0, 1, 2, 3], up: true, secondary: [] });
  });

  it('core_09.AC40 beams four sixteenths, an eighth and two sixteenths, two sixteenths and an eighth, and a dotted eighth and a sixteenth', () => {
    expect(members(seq([S, S, S, S, E, S, S, S, S, E, DE, S]))).toEqual([[0, 1, 2, 3], [4, 5, 6], [7, 8, 9], [10, 11]]);
  });

  it('core_09.AC40 leaves an eighth alone after a dotted quarter, and an eighth off the beat after a quarter', () => {
    expect(members(seq([DQ, E, Q, Q]))).toEqual([]);
    // quarter, eighth, eighth: the second beat's two eighths are a pair
    expect(members(seq([Q, E, E, Q, Q]))).toEqual([[1, 2]]);
  });

  it('core_09.AC40 never beams across a rest, a bar line or a beat', () => {
    const withRest: BeamInput[] = [{ tick: 0, dur: E, positions: [2] }, { tick: 480 - S, dur: S, positions: [2] }]; // a sixteenth rest between
    expect(members(withRest)).toEqual([]);
    expect(members(seq([Q, Q, Q, E, E, E, E]))).toEqual([[3, 4], [5, 6]]); // last two eighths of bar 1 and first two of bar 2
    expect(members(seq([E, Q, E, Q, Q]))).toEqual([]); // syncopation: the eighths sit on either side of a quarter
  });

  it('core_09.AC40 counts the beats of a pick-up from the end of its bar', () => {
    // a one-and-a-half-beat pick-up in 4/4: eighth then quarter; the eighth is the "and" of beat 3, alone
    const pickup = (tick: number) => (tick < DQ ? { index: 0, beatOrigin: DQ - 1920 } : { index: 1 + Math.floor((tick - DQ) / 1920), beatOrigin: DQ + Math.floor((tick - DQ) / 1920) * 1920 });
    const inputs: BeamInput[] = [{ tick: 0, dur: E, positions: [2] }, { tick: E, dur: Q, positions: [2] }, { tick: DQ, dur: E, positions: [2] }, { tick: DQ + E, dur: E, positions: [2] }];
    expect(planBeams(inputs, beamTicks({ num: 4, den: 4 }), pickup).map((r) => r.members)).toEqual([[2, 3]]);
  });

  it('core_09.AC40 gives the whole run one stem direction from the mean of its heads', () => {
    const [low] = planBeams(seq([E, E], [0, 6]), beamTicks({ num: 4, den: 4 }), bars); // mean 3: below the middle line
    expect(low!.up).toBe(true);
    const [high] = planBeams(seq([S, S, S, S], [4, 4, 5, 3]), beamTicks({ num: 4, den: 4 }), bars); // mean 4: on it, down
    expect(high!.up).toBe(false);
  });
});

describe('second beams of sixteenths (core_09.AC40)', () => {
  const second = (durs: number[]) => planBeams(seq(durs), beamTicks({ num: 4, den: 4 }), bars)[0]!.secondary;

  it('core_09.AC40 joins neighbouring sixteenths with a second beam', () => {
    expect(second([S, S, S, S])).toEqual([{ from: 0, to: 1 }, { from: 1, to: 2 }, { from: 2, to: 3 }]);
    expect(second([E, S, S])).toEqual([{ from: 1, to: 2 }]);
    expect(second([S, S, E])).toEqual([{ from: 0, to: 1 }]);
  });

  it('core_09.AC40 gives a lone sixteenth a partial beam pointing into the beat', () => {
    expect(second([DE, S])).toEqual([{ at: 1, toward: 'left' }]);
    expect(second([S, DE])).toEqual([{ at: 0, toward: 'right' }]);
    expect(second([S, E, S])).toEqual([{ at: 0, toward: 'right' }, { at: 2, toward: 'left' }]);
  });
});

describe('triplets in the beam plan (core_09.AC50)', () => {
  const T = 160;
  /** An eighth triplet on beat 1 (written eighths, played 160 ticks), then what `rest` holds, from tick 480. */
  const triplet = (rest: { dur: number; written?: number; tuplet?: number }[]): BeamInput[] => {
    let tick = 0;
    return [{ dur: T, written: E, tuplet: 0 }, { dur: T, written: E, tuplet: 0 }, { dur: T, written: E, tuplet: 0 }, ...rest].map((n) => {
      const input = { tick, positions: [2], ...n };
      tick += n.dur;
      return input;
    });
  };

  it('core_09.AC50 an eighth triplet in one beat is one beamed run with no second beam', () => {
    const runs = planBeams(triplet([{ dur: Q }, { dur: Q }, { dur: Q }]), beamTicks({ num: 4, den: 4 }), bars);
    expect(runs.map((r) => r.members)).toEqual([[0, 1, 2]]);
    expect(runs[0]!.secondary).toEqual([]);
  });

  it('core_09.AC50 two triplets in a row are two runs, and a triplet never joins plain eighths', () => {
    expect(members(triplet([{ dur: T, written: E, tuplet: 1 }, { dur: T, written: E, tuplet: 1 }, { dur: T, written: E, tuplet: 1 }, { dur: E }, { dur: E }, { dur: Q }]))).toEqual([[0, 1, 2], [3, 4, 5], [6, 7]]);
    // played lengths alone would not beam: 160 ticks is no eighth
    expect(members(seq([T, T, T, Q, Q, Q]))).toEqual([]);
  });

  it('core_09.AC50 a quarter triplet is not beamed', () => {
    const quarters: BeamInput[] = [0, 320, 640].map((tick) => ({ tick, dur: 320, written: Q, tuplet: 0, positions: [2] }));
    expect(members(quarters)).toEqual([]);
  });
});

describe('third beams of thirty-seconds (core_09.AC76)', () => {
  const T = 60;
  const plan = (durs: number[]) => planBeams(seq(durs), beamTicks({ num: 4, den: 4 }), bars);

  it('core_09.AC76 a dotted sixteenth and its thirty-second: a full second beam, a partial third pointing back', () => {
    const [run] = plan([180, T, 1680]);
    expect(run!.members).toEqual([0, 1]);
    expect(run!.secondary).toEqual([{ from: 0, to: 1 }, { at: 1, toward: 'left', level: 3 }]);
  });

  it('core_09.AC76 a lone thirty-second inside a run points right on a sixteenth division and left after one', () => {
    // sixteenth, 32nd, 32nd... : the 32nds at 120 and 180 join; a lone 32nd between sixteenths points by its place
    const [on] = plan([S, T, 180, S, 1440]);
    expect(on!.secondary.filter((b) => b.level === 3)).toEqual([{ at: 1, toward: 'right', level: 3 }]);
    const [after] = plan([S, 180, T, S, 1440]);
    expect(after!.secondary.filter((b) => b.level === 3)).toEqual([{ at: 2, toward: 'left', level: 3 }]);
  });
});

describe('a beam with a note missing', () => {
  it('ft_1_68.AC7 a note whose beam is left out as another note of it is missing is named, to get flags of its own; whole beams and missing notes are not', () => {
    const beams = [{ notes: [0, 1, 2] }, { notes: [3, 4] }];
    expect([...beamsApart(beams, new Set([1]))]).toEqual([0, 2]);
    expect([...beamsApart(beams, new Set([3, 4]))]).toEqual([]);
    expect(beamsApart(beams, new Set()).size).toBe(0);
  });
});
