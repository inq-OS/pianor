import { describe, expect, it } from 'vitest';
import littleStepsJson from '../../../tests/fixtures/charts/little-steps.v2.json';
import { chartSchema } from '../chart';
import { compilePiece } from '../piece/compile';
import { WaitMode, TempoMode, type JudgeEvent, type NoteEvent, type PlayMode } from '../judge';
import type { Chart } from '../chart';
import type { Transport } from '../transport';
import { runSeeds, sectionsOf, sweep } from './sweep';

const abcs = import.meta.glob<string>('../../../content/pieces/*/piece.abc', { eager: true, query: '?raw', import: 'default' });
const metas = import.meta.glob<string>('../../../content/pieces/*/piece.meta.json', { eager: true, query: '?raw', import: 'default' });
const pieces = Object.entries(abcs).map(([path, abc]) => {
  const { chart } = compilePiece({ abc, meta: metas[path.replace('piece.abc', 'piece.meta.json')]! });
  return { id: path.split('/').at(-2)!, chart: chart! };
});

/** A judge with a planted fault: it never hears the keys of step `broken`, so that step never completes. */
function brokenAt(broken: number) {
  return (chart: Chart, transport: Transport | null): PlayMode => {
    const inner: PlayMode = transport ? new TempoMode(chart, transport) : new WaitMode(chart);
    return {
      id: inner.id,
      getState: () => inner.getState(),
      advance: (now: number) => inner.advance?.(now) ?? [],
      handle: (event: NoteEvent): JudgeEvent[] => (inner.getState().stepIndex === broken && event.kind === 'on' ? [] : inner.handle(event)),
    };
  };
}

describe('the sweep (ft_1_57 rule 9)', () => {
  const littleSteps = [{ id: 'little-steps', chart: chartSchema.parse(littleStepsJson) }];

  it('ft_1_57.AC8 finds a planted fault at the same step for every grade, the clean grade too, in Wait and Tempo mode', () => {
    const report = sweep(littleSteps, { runs: 4, seed: 1, judge: brokenAt(3) });
    for (const mode of ['wait', 'tempo'] as const) {
      const finding = report.findings.find((f) => f.piece === 'little-steps' && f.mode === mode && f.step === 3);
      expect(finding, mode).toBeDefined();
      expect(finding!.grades, mode).toEqual([1, 2, 3, 4, 5]);
    }
    // a stall in Wait mode, missed notes in Tempo mode
    expect(report.findings.find((f) => f.mode === 'wait' && f.step === 3)!.kind).toBe('stall');
    expect(report.findings.find((f) => f.mode === 'tempo' && f.step === 3)!.kind).toBe('fault');
  });

  it('ft_1_57.AC8 finds a Tempo run that never ends, and a key the judge let through without calling it wrong', () => {
    // the clock never closes step 2 and its keys go unheard: the run runs out of time there
    const frozen = (chart: Chart, transport: Transport | null): PlayMode => {
      const inner: PlayMode = transport ? new TempoMode(chart, transport) : new WaitMode(chart);
      const frozenAt = () => inner.getState().stepIndex === 2;
      return {
        id: inner.id, getState: () => inner.getState(),
        advance: (now: number) => (frozenAt() ? [] : inner.advance?.(now) ?? []),
        handle: (event: NoteEvent) => (frozenAt() ? [] : inner.handle(event)),
      };
    };
    const stalled = sweep(littleSteps, { runs: 1, seed: 1, modes: ['tempo'], maxMs: 60_000, judge: frozen });
    expect(stalled.findings.find((f) => f.kind === 'stall' && f.step === 2)?.grades).toEqual([1, 2, 3, 4, 5]);
    // a judge that drops every key it does not await: the weak grades' wrong keys vanish
    const deaf = (chart: Chart): PlayMode => {
      const inner = new WaitMode(chart);
      return { id: inner.id, getState: () => inner.getState(), handle: (e) => inner.handle(e).filter((j) => !(j.type === 'NoteJudged' && j.verdict === 'wrong')) };
    };
    const strays = sweep(littleSteps, { runs: 3, seed: 1, modes: ['wait'], judge: deaf });
    expect(strays.findings.some((f) => f.kind === 'stray' && f.grades.includes(1))).toBe(true);
  });

  it('ft_1_57.AC8 reports a crash of the rules as a finding, not a crash of the sweep', () => {
    const crashing = () => ({ id: 'crash', getState: () => { throw new Error('boom'); }, handle: () => [] }) as PlayMode;
    const report = sweep(littleSteps, { runs: 1, seed: 1, judge: crashing });
    expect(report.findings.some((f) => f.kind === 'crash' && f.detail.includes('boom'))).toBe(true);
  });

  it('ft_1_57.AC8 reports nothing on today\'s pieces: every grade completes, the clean grade without a fault, and accuracy rises with the grade', () => {
    const report = sweep(pieces, { runs: 2, seed: 7 });
    expect(report.findings).toEqual([]);
    expect(report.runs).toBe(pieces.length * 5 * 2 * 2);
    // every grade completes every piece, and the grades' accuracy falls from 5 down to 1
    for (const mode of ['wait', 'tempo'] as const) {
      const rows = report.grades.filter((g) => g.mode === mode).sort((a, b) => a.grade - b.grade);
      expect(rows.map((g) => g.completed), mode).toEqual([1, 1, 1, 1, 1]);
      for (let i = 1; i < rows.length; i++) expect(rows[i]!.accuracy, `${mode} grade ${rows[i]!.grade}`).toBeGreaterThan(rows[i - 1]!.accuracy);
    }
  }, 120_000);

  it('ft_1_57.AC8 sweeps every one- and two-bar A to B section of today\'s pieces as practice slices it, with nothing to report', () => {
    const { pieces: sections, refused } = sectionsOf(pieces);
    expect(refused).toEqual([]);
    const first = pieces[0]!;
    expect(sections.filter((p) => p.id.startsWith(`${first.id} bars `)).length).toBeGreaterThanOrEqual(first.chart.bars.length);
    // the preset and one drawn player each; the per-piece order check is off (a bar is too short), the order over all sections stays on
    const report = sweep(sections, { runs: 2, seed: 3, order: false });
    expect(report.findings).toEqual([]);
  }, 120_000);

  it('gives every piece, mode, grade and run its own seeds, so one player\'s slips never repeat across the pieces', () => {
    const seen = new Set<number>();
    for (const piece of ['a', 'b']) for (const mode of ['wait', 'tempo'] as const) for (const grade of [1, 2]) for (const run of [0, 1]) {
      const { player, play } = runSeeds(piece, mode, grade, run, 1);
      seen.add(player).add(play);
    }
    expect(seen.size).toBe(2 * 2 * 2 * 2 * 2);
    expect(runSeeds('a', 'wait', 1, 1, 1)).toEqual(runSeeds('a', 'wait', 1, 1, 1));
  });
});
