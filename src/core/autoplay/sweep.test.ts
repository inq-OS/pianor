import { describe, expect, it } from 'vitest';
import littleStepsJson from '../../../tests/fixtures/charts/little-steps.v2.json';
import { chartSchema } from '../chart';
import { compilePiece } from '../piece/compile';
import { WaitMode, TempoMode, type JudgeEvent, type NoteEvent, type PlayMode } from '../judge';
import type { Chart } from '../chart';
import type { Transport } from '../transport';
import { abilityGrade } from './grades';
import { playPiece } from './run';
import { mergeSweeps, runSeeds, runXp, sectionsOf, sweep } from './sweep';

const zeroed = (events: JudgeEvent[]): JudgeEvent[] => events.map((e) => (e.type === 'PieceCompleted' ? { ...e, result: { ...e.result, accuracy: 0, firstTryCorrect: 0 } } : e));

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

  it('ft_1_57.AC8 gives the slowest player the time a long piece takes (Kuhlau, Op. 59 No. 2)', () => {
    const abc = `X:1\nT:Long\nM:4/4\nL:1/4\nQ:1/4=40\nK:C\nV:RH clef=treble\nV:RH\n${'C E G E | '.repeat(300)}C4 |]`;
    const { chart } = compilePiece({ abc, meta: JSON.stringify({ id: 'long', title: 'Long', level: 1, status: 'draft', hands: ['RH'], phrases: [], styles: ['original'], tags: [], source: 'synthetic', license: 'CC0', generator: { kind: 'manual' } }) });
    expect(playPiece(chart!, abilityGrade(1), { seed: 1, mode: 'wait' }).stuckAt).toBeNull();
  });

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

  it('ft_1_57.AC8 plays on after a fermata when the player let its next note slip, as the clock waits there for a key (core_09.AC113)', () => {
    const held = littleSteps.map(({ id, chart }) => ({ id, chart: { ...chart, notes: chart.notes.map((n, i) => (i % 4 === 1 ? { ...n, articulations: ['fermata' as const] } : n)) } }));
    expect(sweep(held, { runs: 20, seed: 1, modes: ['tempo'] }).findings.filter((f) => f.kind === 'stall')).toEqual([]);
  });

  it('ft_1_57.AC8 flags XP that does not rise with the grade; a pass graded 0 earns none and one graded above 0 earns some', () => {
    // rules that grade every finished pass as if no note was right: every grade earns the same nothing
    const graceless = (chart: Chart, transport: Transport | null): PlayMode => {
      const inner: PlayMode = transport ? new TempoMode(chart, transport) : new WaitMode(chart);
      const zero = (events: JudgeEvent[]): JudgeEvent[] => events.map((e) => (e.type === 'PieceCompleted' ? { ...e, result: { ...e.result, accuracy: 0, firstTryCorrect: 0 } } : e));
      return { id: inner.id, getState: () => inner.getState(), advance: (now: number) => zero(inner.advance?.(now) ?? []), handle: (e: NoteEvent) => zero(inner.handle(e)) };
    };
    const report = sweep(littleSteps, { runs: 2, seed: 1, modes: ['wait'], judge: graceless });
    expect(report.findings.filter((f) => f.kind === 'xp').map((f) => f.grades)).toEqual([[1, 2], [2, 3], [3, 4], [4, 5]]);
    expect(report.grades.every((g) => g.xp === 0)).toBe(true);
    const clean = playPiece(littleSteps[0]!.chart, abilityGrade(5), { seed: 1, mode: 'wait' });
    expect(runXp(littleSteps[0]!.chart, clean.events)!.xp).toBeGreaterThan(0);
    expect(runXp(littleSteps[0]!.chart, zeroed(clean.events))).toEqual({ xp: 0, grade: 0 });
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
      // and the player XP of a first pass rises with the grade too (ft_0_10): the better player earns more
      for (let i = 1; i < rows.length; i++) expect(rows[i]!.xp, `${mode} grade ${rows[i]!.grade} XP`).toBeGreaterThan(rows[i - 1]!.xp);
      expect(rows[0]!.xp).toBeGreaterThan(0);
    }
  }, 120_000);

  // every section of the catalogue is work that grows with each piece, so it is swept in parts, each with its own time
  // limit, and merged: the same runs as one sweep (AC15 below)
  describe('ft_1_57.AC8 every one- and two-bar A to B section of today\'s pieces, as practice slices it', () => {
    const PARTS = 6;
    const { pieces: sections, refused } = sectionsOf(pieces);
    const reports: ReturnType<typeof sweep>[] = [];

    it('has every bar of a piece and refuses none', () => {
      expect(refused).toEqual([]);
      const first = pieces[0]!;
      expect(sections.filter((p) => p.id.startsWith(`${first.id} bars `)).length).toBeGreaterThanOrEqual(first.chart.bars.length);
    });

    it.each(Array.from({ length: PARTS }, (_, part) => part))('part %i of the sections has nothing to report', (part) => {
      // the preset and one drawn player each; the per-piece order check is off (a bar is too short), the order over all sections is judged below
      const report = sweep(sections.filter((_, i) => i % PARTS === part), { runs: 2, seed: 3, order: false });
      reports.push(report);
      expect(report.findings.filter((f) => f.piece !== '*')).toEqual([]);
    }, 120_000);

    it('keeps the order of the grades over all sections', () => {
      expect(reports).toHaveLength(PARTS);
      const whole = mergeSweeps(reports);
      expect(whole.findings).toEqual([]);
      expect(whole.runs).toBe(sections.length * 5 * 2 * 2);
    });
  });

  it('gives every piece, mode, grade and run its own seeds, so one player\'s slips never repeat across the pieces', () => {
    const seen = new Set<number>();
    for (const piece of ['a', 'b']) for (const mode of ['wait', 'tempo'] as const) for (const grade of [1, 2]) for (const run of [0, 1]) {
      const { player, play } = runSeeds(piece, mode, grade, run, 1);
      seen.add(player).add(play);
    }
    expect(seen.size).toBe(2 * 2 * 2 * 2 * 2);
    expect(runSeeds('a', 'wait', 1, 1, 1)).toEqual(runSeeds('a', 'wait', 1, 1, 1));
  });

  it('ft_1_57.AC15 sweeps split over workers and merged give the one sweep: the same findings, runs and grade means', () => {
    const some = pieces.slice(0, 6);
    const whole = sweep(some, { runs: 1, seed: 1 });
    const merged = mergeSweeps([sweep(some.slice(0, 2), { runs: 1, seed: 1 }), sweep(some.slice(2), { runs: 1, seed: 1 })]);
    expect(merged.runs).toBe(whole.runs);
    expect(merged.findings).toEqual(whole.findings);
    const byKey = (r: typeof whole) => new Map(r.grades.map((g) => [`${g.mode}:${g.grade}`, g]));
    const [a, b] = [byKey(whole), byKey(merged)];
    expect([...b.keys()].sort()).toEqual([...a.keys()].sort());
    for (const [key, g] of a) {
      const m = b.get(key)!;
      expect(m.runs, key).toBe(g.runs);
      for (const field of ['accuracy', 'completed', 'xp'] as const) expect(m[field], `${key} ${field}`).toBeCloseTo(g[field], 9);
    }
  });

  it('ft_1_57.AC15 merged sweeps judge the grades\' order over all pieces, not each worker\'s share', () => {
    const row = (grade: number, accuracy: number, runs: number) => ({ mode: 'wait' as const, grade, accuracy, completed: 1, xp: grade, runs });
    // each share alone has grade 2 below grade 1; together grade 2 is above
    const one = { runs: 2, findings: [{ piece: '*', mode: 'wait' as const, kind: 'order' as const, step: -1, bar: null, grades: [1, 2], detail: 'share' }], grades: [row(1, 0.5, 1), row(2, 0.9, 1)] };
    const two = { runs: 10, findings: [], grades: [row(1, 0.6, 5), row(2, 0.7, 5)] };
    const merged = mergeSweeps([one, two]);
    expect(merged.findings.filter((f) => f.kind === 'order')).toEqual([]);
    expect(merged.grades.find((g) => g.grade === 2)!.accuracy).toBeCloseTo((0.9 + 0.7 * 5) / 6, 9);
  });
});
