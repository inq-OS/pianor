import { describe, expect, it } from 'vitest';
import { chartWith } from '../../../tests/helpers/charts';
import type { LearnRun } from '../learn/progress';
import { barDemo, demoBeat, lapLine, playChime, walkLine, type WalkSaid } from './walk';

const lines = { first: 'first', next: 'next', last: 'last', whole: 'whole', more: 'more', wrong: 'wrong' };
type Run = Pick<LearnRun, 'kind' | 'firstBar' | 'lastBar' | 'step'>;
const grow = (lastBar: number) => ({ kind: 'step', firstBar: 0, lastBar, step: { kind: 'grow' } }) as unknown as Run;
const whole = { kind: 'step', firstBar: 0, lastBar: 3, step: { kind: 'whole' } } as unknown as Run;
const none = { done: 0, of: 3 };

describe('Kiur walks the student through the lesson (ft_1_31.AC9)', () => {
  it('says which bar comes and how many there are, and plays each new bar first', () => {
    const said = [0, 1, 2, 3].map((bar) => walkLine(lines, grow(bar), 4, none, false, {})!);
    expect(said.map((w) => w.line)).toEqual(['first', 'next', 'next', 'last']);
    expect(said.map((w) => w.params.bar)).toEqual([1, 2, 3, 4]);
    expect(said.every((w) => w.params.bars === 4 && w.demo && w.spot === 'bar')).toBe(true);
  });

  it('counts down the plays of the whole lesson at its ticks', () => {
    let said: WalkSaid = {};
    const told = [0, 1, 2].map((done) => {
      const line = walkLine(lines, whole, 4, { done, of: 3 }, false, said)!;
      said = line.said;
      return [line.line, line.params.n, line.spot, line.demo];
    });
    expect(told).toEqual([['whole', 3, 'plays', false], ['more', 2, 'plays', false], ['more', 1, 'plays', false]]);
  });

  it('says a run of the same bars once, and explains the red note once in the lesson', () => {
    const first = walkLine(lines, grow(1), 4, none, false, {})!;
    expect(walkLine(lines, grow(1), 4, none, false, first.said)).toBeNull();
    const wrong = walkLine(lines, grow(1), 4, none, true, first.said)!;
    expect(wrong).toMatchObject({ line: 'wrong', spot: 'note', demo: false });
    expect(walkLine(lines, grow(1), 4, none, true, wrong.said)).toBeNull();
    // the next bar is announced all the same, and a wrong key in it is not explained again
    const next = walkLine(lines, grow(2), 4, none, true, wrong.said)!;
    expect(next.line).toBe('next');
    expect(walkLine(lines, grow(2), 4, none, true, next.said)).toBeNull();
  });

  it('says nothing before a run that is no step of the plan', () => {
    expect(walkLine(lines, { ...grow(1), kind: 'loop' } as unknown as Run, 4, none, false, {})).toBeNull();
  });

  it('says the laps left in the practising once for each', () => {
    const before = lapLine(lines, 4, { done: 0, of: 2 }, {})!;
    expect(before).toMatchObject({ line: 'more', params: { n: 2 }, spot: 'plays' });
    expect(lapLine(lines, 4, { done: 0, of: 2 }, before.said)).toBeNull();
    expect(lapLine(lines, 4, { done: 1, of: 2 }, before.said)!.params.n).toBe(1);
  });

  it('plays the last bar alone and counts its beats, 1 on its first and nothing before or after', () => {
    // two bars of 4/4 at 120 quarters a minute
    const chart = chartWith([0, 480, 960, 1440, 1920, 2400, 2880, 3360].map((tick) => ({ tick, dur: 480, midi: 60 })));
    const demo = barDemo(chart, 100);
    expect(demo).toMatchObject({ fromMs: 2000, beats: 4 });
    expect([null, -100, 0, 499, 500, 1999, 2000].map((ms) => demoBeat(demo, ms))).toEqual([null, null, 1, 1, 2, 4, null]);
    expect(barDemo(chart, 50)).toMatchObject({ fromMs: 4000, beats: 4 });
  });

  it('rings as many times as plays are done, each higher, and the prize for the last', () => {
    const second = playChime(2, 3);
    expect(second).toHaveLength(2);
    expect(second[1]!.midi).toBeGreaterThan(second[0]!.midi);
    expect(playChime(3, 3)).not.toHaveLength(3);
  });
});
