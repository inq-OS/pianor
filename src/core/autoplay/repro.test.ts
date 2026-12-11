import { describe, expect, it } from 'vitest';
import { chartSchema, type Chart } from '../chart';
import { compilePiece } from '../piece/compile';
import { TempoMode, WaitMode, type JudgeEvent, type NoteEvent, type PlayMode } from '../judge';
import type { Transport } from '../transport';
import { reproTest, smallestRepro } from './repro';
import { sweep } from './sweep';

const piece = (abc: string) => {
  const { chart, diagnostics } = compilePiece({ abc, meta: JSON.stringify({ id: 'x', title: 'X', level: 3, status: 'draft', hands: ['RH'], phrases: [], styles: [], tags: [], source: 'synthetic', license: 'CC0-1.0', generator: { kind: 'manual' } }) });
  if (!chart) throw new Error(JSON.stringify(diagnostics));
  return chart;
};

/** A judge with a planted fault: it never hears F sharp (MIDI 66), which the test piece holds in its fifth bar only. */
const deafTo = (midi: number) => (chart: Chart, transport: Transport | null): PlayMode => {
  const inner: PlayMode = transport ? new TempoMode(chart, transport) : new WaitMode(chart);
  return {
    id: inner.id,
    getState: () => inner.getState(),
    advance: (now: number) => inner.advance?.(now) ?? [],
    handle: (event: NoteEvent): JudgeEvent[] => (event.midi === midi ? [] : inner.handle(event)),
  };
};

const eight = piece(['X:1', 'M:4/4', 'L:1/4', 'Q:1/4=90', 'K:C', 'C D E F | G A B c | c B A G | F E D C |', 'E ^F G A | G F E D | C E G c | c4 |]'].join('\n'));

describe('the smallest repro of a finding (ft_1_57 testing tool 3)', () => {
  it('ft_1_57.AC16 cuts a stall down to the one bar that holds it, the same kind and mode, on one run', () => {
    const options = { runs: 3, seed: 1, judge: deafTo(66) };
    const found = sweep([{ id: 'eight', chart: eight }], options).findings.find((f) => f.mode === 'wait' && f.kind === 'stall');
    expect(found?.bar).toBe(5);
    const repro = smallestRepro(found!, eight, options)!;
    expect(repro.bars).toEqual([5, 5]);
    expect(repro.runs).toBe(1);
    expect(repro.finding.kind).toBe('stall');
    expect(repro.finding.mode).toBe('wait');
    expect(repro.chart.notes.map((n) => n.midi)).toEqual([64, 66, 67, 69]);
  });

  it('ft_1_57.AC16 prints the repro as a ready unit test whose chart still holds the finding', () => {
    const options = { runs: 2, seed: 1, judge: deafTo(66) };
    const found = sweep([{ id: 'eight', chart: eight }], options).findings.find((f) => f.mode === 'tempo')!;
    const repro = smallestRepro(found, eight, options)!;
    const text = reproTest(repro);
    expect(text).toContain("from 'vitest'");
    expect(text).toContain('sweep(');
    expect(text).toContain('.toEqual([])');
    const json = /chartSchema\.parse\((.*)\);$/m.exec(text)![1]!;
    const chart = chartSchema.parse(JSON.parse(json));
    expect(sweep([{ id: repro.id, chart }], { runs: repro.runs, seed: repro.seed, modes: [repro.finding.mode as 'wait' | 'tempo'], judge: deafTo(66), order: false }).findings.length).toBeGreaterThan(0);
  });

  it('ft_1_57.AC16 leaves a finding over all pieces (the grades\' order) unshrunk', () => {
    const order = { piece: '*', mode: 'wait' as const, kind: 'order' as const, step: -1, bar: null, grades: [1, 2], detail: '' };
    expect(smallestRepro(order, eight, { runs: 1, seed: 1 })).toBeNull();
  });

  it('ft_1_57.AC16 calls the human and timing checks in their repros, and gives none for a finding that does not come back', () => {
    const at = (kind: 'human' | 'timing') => ({ piece: 'eight', mode: 'tempo' as const, kind, step: 4, bar: 2, grades: [], detail: "it's off" });
    // the real rules judge this piece right: neither finding comes back on any section, nor on the whole
    expect(smallestRepro(at('human'), eight, { runs: 1, seed: 1 })).toBeNull();
    expect(smallestRepro(at('timing'), eight, { runs: 1, seed: 1 })).toBeNull();
    for (const kind of ['human', 'timing'] as const) {
      const text = reproTest({ id: 'eight', chart: eight, bars: null, runs: 1, seed: 1, finding: at(kind), original: at(kind) });
      expect(text).toContain(kind === 'human' ? 'humanRuns("eight", chart)' : 'timingTruth("eight", chart)');
      expect(text).toContain("it's off\", () => {");
      expect(text).toContain('whole (tempo)');
    }
  });
});
