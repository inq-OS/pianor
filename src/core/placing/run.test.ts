import { describe, expect, it } from 'vitest';
import { shippedLadders } from '../../../tests/helpers/ladders';
import type { Chart } from '../chart';
import { WaitMode, type JudgeEvent } from '../judge';
import { compilePiece } from '../piece/compile';
import { PLACING_RULES, PlacingRun, type TuneRequest } from './index';

const ladders = shippedLadders('reading', 'values', 'intervals');
const meta = JSON.stringify({ id: 't', title: 'T', level: 1, status: 'draft', hands: ['RH'], phrases: [], source: 'test', license: 'CC0-1.0', generator: { kind: 'manual' } });
const chart: Chart = compilePiece({ abc: 'X:1\nT:t\nM:4/4\nL:1/4\nQ:1/4=100\nK:C\nC D E F|E F D E|C4|]\n', meta }).chart!;
const tunes = [{ chart }];

function play(wrong: boolean, notes = chart.notes.length, beatMs = 600): JudgeEvent[] {
  const mode = new WaitMode(chart);
  return chart.notes.slice(0, notes).flatMap((n) => [...(wrong ? [n.midi + 6] : []), n.midi].flatMap((midi) => mode.handle({ kind: 'on', midi, velocity: 80, timeMs: (n.tick / chart.ppq) * beatMs, source: 'virtual' })));
}
const now = (run: PlacingRun<{ chart: Chart }>) => {
  const tune = run.tune();
  if (tune === null || tune === 'making') throw new Error('no tune');
  return tune;
};

describe('a round as it is played (ft_1_74.AC8)', () => {
  it('ft_1_74.AC8 the next tune is asked for ahead, for a tune that comes out well and for one that does not', () => {
    const made = new Set<string>();
    const run = new PlacingRun(ladders, {}, 's', (r: TuneRequest) => (made.has(JSON.stringify(r)) ? tunes : undefined));
    expect(run.tune()).toBe('making');
    for (const request of run.requests()) made.add(JSON.stringify(request));
    expect(now(run).ask).toEqual(PLACING_RULES.first);
    expect(run.requests().length).toBeGreaterThan(1);
  });
  it('ft_1_74.AC8 it ends early for one who plays wrongly, with nothing found, and says so', () => {
    const run = new PlacingRun(ladders, {}, 's', () => tunes);
    for (let n = 0; n < 10 && run.tune() !== null; n++) run.finish(now(run), play(true), 20_000);
    const result = run.result('2000-01-01');
    expect(result).toEqual({ day: '2000-01-01', ms: expect.any(Number) as number, tunes: run.played, over: true, more: false, levels: {} });
    expect(result.tunes).toBeLessThanOrEqual(3);
  });
  it('ft_1_74.AC8 a page turned unplayed counts against what it asked, and can be turned back until a key is pressed', () => {
    const run = new PlacingRun(ladders, {}, 's', () => tunes);
    const first = now(run);
    run.skip(first, [], 3000);
    expect(run.played).toBe(0);
    expect(run.canTurnBack).toBe(true);
    run.turnBack();
    expect(now(run)).toEqual(first);
    run.skip(first, [], 3000);
    run.begun();
    expect(run.canTurnBack).toBe(false);
    for (let n = 0; n < 10 && run.tune() !== null; n++) run.skip(now(run), [], 3000);
    expect(run.tune()).toBeNull();
    expect(run.result('2000-01-01').levels).toEqual({});
  });
  it('ft_1_74.AC8 a few quick keys before a page is turned do not make every later tune slow', () => {
    const steady = (quickKeys: number) => {
      const run = new PlacingRun(ladders, {}, 's', () => tunes);
      run.skip(now(run), quickKeys > 0 ? play(false, quickKeys, 250) : [], 3000);
      for (let n = 0; n < 10 && run.tune() !== null; n++) run.finish(now(run), play(false, undefined, 1000), 10_000);
      return run.result('2000-01-01');
    };
    const untouched = steady(0).levels;
    expect(untouched['reading-c4']).toBeGreaterThan(0);
    for (const quickKeys of [2, 5]) expect(steady(quickKeys).levels).toEqual(untouched);
  });
  it('ft_1_74.AC8 a page turned unplayed shows no level as read', () => {
    const run = new PlacingRun(ladders, {}, 's', () => tunes);
    run.skip(now(run), [], 3000);
    const { state } = (run as unknown as { now: { state: { shown: Record<string, number> } } }).now;
    expect(state.shown).toEqual({});
  });
  it('ft_1_74.AC8 left early it keeps what was found, and a page left open does not end the round', () => {
    const run = new PlacingRun(ladders, {}, 's', () => tunes);
    run.finish(now(run), play(false), 3_600_000);
    const result = run.result('2000-01-01');
    expect(result.over).toBe(false);
    expect(result.levels['reading-c4']).toBeGreaterThan(0);
  });
  it('ft_1_74.AC8 only levels above those held are found', () => {
    const run = new PlacingRun(ladders, { 'reading-c4': 10, values: 4 }, 's', () => tunes);
    run.finish(now(run), play(false), 10_000);
    expect(run.result('2000-01-01').levels).not.toHaveProperty('reading-c4');
    expect(run.result('2000-01-01').levels).not.toHaveProperty('values');
  });
});
