// Covers core_22.AC24: what Learn's steps passed, against the first plays of its bars on later days.
import { describe, expect, it } from 'vitest';
import { chartWith } from '../../../tests/helpers/charts';
import type { ColdBar } from '../progression/practiceLog';
import { gateRows, gateSums, type GateRow } from './gateCheck';
import { learnPlan } from './plan';
import { START_PROGRESS, type LearnProgress } from './progress';

const dayOf = (iso: string) => iso.slice(0, 10);
const chart = chartWith([0, 1, 2, 3].map((bar) => ({ tick: bar * 1920, dur: 480, midi: 60 })));
const plan = learnPlan(chart);
const day = (n: number) => `1998-10-0${n}`;
const cold = (bar: number, on: number, right = true, extra: Partial<ColdBar> = {}): ColdBar => ({ at: `${day(on)}T10:00:00Z`, pieceId: 'a', bar, notes: 1, firstTry: right ? 1 : 0, ...extra });
/** The first `days.length` steps won, each on its day. */
const wonOn = (days: readonly number[]): LearnProgress => ({ ...START_PROGRESS, step: days.length, lastDay: day(1), medals: days.map(() => 'gold'), medalDays: days.map(day) });

describe('what Learn passed, played cold later (core_22.AC24)', () => {
  it('core_22.AC24 a cold play checks the last step that passed its bar before that day', () => {
    expect(plan.slice(0, 2).map((s) => [s.firstBar, s.lastBar])).toEqual([[0, 0], [0, 1]]);
    const rows = gateRows(chart, plan, wonOn([1, 3]), [cold(0, 1), cold(0, 2, false), cold(0, 3), cold(0, 4), cold(1, 4, false), cold(3, 4)], dayOf);
    expect(rows).toEqual([
      { step: 0, kind: 'grow', medal: 'gold', day: day(1), asked: 2, right: 1 },
      { step: 1, kind: 'grow', medal: 'gold', day: day(3), asked: 2, right: 1 },
    ]);
  });

  it('core_22.AC24 one hand of a two-hand bar does not check a step of both; a step won on an unknown day is left out', () => {
    const two = chartWith([{ tick: 0, dur: 480, midi: 60 }, { tick: 0, dur: 480, midi: 48, track: 'lh' }]);
    const both = learnPlan(two);
    expect(gateRows(two, both, wonOn([1]), [cold(0, 2, true, { hand: 'RH' })], dayOf)).toEqual([]);
    expect(gateRows(two, both, wonOn([1]), [cold(0, 2)], dayOf)).toHaveLength(1);
    expect(gateRows(chart, plan, wonOn([1]), [cold(0, 2, true, { hand: 'RH' })], dayOf)).toHaveLength(1);
    expect(gateRows(chart, plan, { ...wonOn([1]), medalDays: [null] }, [cold(0, 2)], dayOf)).toEqual([]);
  });

  it('core_22.AC24 in a piece for two hands, a bar written for one is checked by a step of that hand', () => {
    const mixed = chartWith([{ tick: 0, dur: 480, midi: 60 }, { tick: 1920, dur: 480, midi: 62 }, { tick: 1920, dur: 480, midi: 48, track: 'lh' }]);
    const right = learnPlan(mixed, 1, 'RH');
    expect(right.every((s) => s.hand === 'RH')).toBe(true);
    const won = wonOn(right.map(() => 1));
    expect(gateRows(mixed, right, won, [cold(0, 2, true, { hand: 'RH' }), cold(1, 2, true, { hand: 'RH' })], dayOf).reduce((n, r) => n + r.asked, 0)).toBe(2);
    expect(gateRows(mixed, right, won, [cold(1, 2)], dayOf)).toEqual([]);
  });

  it('core_22.AC24 steps of one kind and medal are judged together: nine in ten right hold, fewer slip, a few say nothing', () => {
    const row = (medal: GateRow['medal'], asked: number, right: number): GateRow => ({ step: 0, kind: 'grow', medal, day: day(1), asked, right });
    expect(gateSums([row('gold', 5, 5), row('gold', 5, 4), row('silver', 10, 8), row('bronze', 6, 0)]).map((s) => [s.medal, s.steps, s.asked, s.right, s.verdict])).toEqual([
      ['gold', 2, 10, 9, 'holds'], ['silver', 1, 10, 8, 'slips'], ['bronze', 1, 6, 0, 'few'],
    ]);
  });
});
