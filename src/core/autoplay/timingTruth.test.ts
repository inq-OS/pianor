import { describe, expect, it } from 'vitest';
import { chartFromAbc, chartWith } from '../../../tests/helpers/charts';
import { compilePiece } from '../piece/compile';
import { TempoMode } from '../judge';
import { Transport } from '../transport';
import { timingTruth, timingTruthRun } from './timingTruth';

const abcs = import.meta.glob<string>('../../../content/pieces/*/piece.abc', { eager: true, query: '?raw', import: 'default' });
const metas = import.meta.glob<string>('../../../content/pieces/*/piece.meta.json', { eager: true, query: '?raw', import: 'default' });
const pieces = Object.entries(abcs).map(([path, abc]) => ({ id: path.split('/').at(-2)!, chart: compilePiece({ abc, meta: metas[path.replace('piece.abc', 'piece.meta.json')]! }).chart! }));

describe('timing truth: the Tempo judge says what was played (ft_1_57 testing tool 1)', () => {
  it('ft_1_57.AC8 finds nothing on today\'s pieces: every press is judged at the error played, with the verdict and hold its window gives', () => {
    const runs = pieces.map((p) => timingTruthRun(p.id, p.chart));
    expect(runs.flatMap((r) => r.findings)).toEqual([]);
    // and it looked: most notes are held against a verdict, not left out
    const checked = runs.reduce((n, r) => n + r.checked, 0);
    const skipped = runs.reduce((n, r) => n + r.skipped, 0);
    expect(checked / (checked + skipped)).toBeGreaterThan(0.8);
  });

  it('ft_1_57.AC8 finds a judge whose windows are cut too narrow, and one that measures from the wrong time', () => {
    const chart = pieces[0]!.chart;
    const narrow = timingTruth('narrow', chart, undefined, (c, t) => new TempoMode(c, t, { windows: { perfectMs: 20, goodMs: 50, windowMs: 80 } }));
    expect(narrow.some((f) => f.kind === 'timing' && f.detail.includes('inside its window counts as missed'))).toBe(true);
    const offClock = timingTruth('off clock', chart, [{ offsetMs: 0, holdShare: 1 }], (c, t) => {
      const inner = new TempoMode(c, t);
      return { id: inner.id, getState: () => inner.getState(), advance: (now: number) => inner.advance(now), handle: (e) => inner.handle({ ...e, timeMs: e.timeMs + 40 }) };
    });
    expect(offClock.some((f) => f.detail.includes('measured 40.0 ms off'))).toBe(true);
  });

  it('ft_1_57.AC8 holds a note the other hand strikes again as full when held until then (core_01 slice f)', () => {
    const restruck = chartWith([{ tick: 0, dur: 960, midi: 60, track: 'lh' }, { tick: 480, dur: 480, midi: 60 }, { tick: 960, dur: 480, midi: 62 }, { tick: 1440, dur: 480, midi: 64 }]);
    expect(timingTruth('restruck', restruck)).toEqual([]);
  });

  it('ft_1_57.AC8 finds a judge that ends a held note at another voice\'s tie on the same key', () => {
    const tiedOther = chartWith([{ tick: 0, dur: 1920, midi: 60 }, { tick: 0, dur: 960, midi: 60, track: 'lh', tieNext: true }, { tick: 960, dur: 960, midi: 60, track: 'lh' }, { tick: 1920, dur: 480, midi: 62 }, { tick: 2400, dur: 480, midi: 64 }]);
    expect(timingTruth('tied other', tiedOther)).toEqual([]);
  });

  it('ft_1_57.AC8 knows staccato: a staccato note is held in full once held for the length it sounds (core_09.AC79)', () => {
    const plain = chartWith([0, 1, 2, 3].map((k) => ({ tick: k * 480, dur: 480, midi: 60 + 2 * k })));
    const dotted = { ...plain, notes: plain.notes.map((n) => ({ ...n, articulations: ['staccato' as const] })) };
    const run = timingTruthRun('staccato', dotted);
    expect(run.findings).toEqual([]);
    expect(run.checked).toBeGreaterThan(0);
  });

  it('ft_1_57.AC8 knows swing: a press between an eighth\'s even and swung place is on time, and its hold is the shorter value (core_09.AC80)', () => {
    const eighths = [60, 62, 64, 65, 67, 65, 64, 62].map((midi, i) => ({ tick: i * 240, dur: 240, midi }));
    const swung = chartWith([...eighths, { tick: 1920, dur: 1920, midi: 60 }], { swing: true });
    const run = timingTruthRun('swung', swung);
    expect(run.findings).toEqual([]);
    expect(run.checked).toBeGreaterThan(0);
  });

  it('ft_1_57.AC8 scores an early swing eighth against the window from its even place, as the judge does (core_09.AC80)', () => {
    // a lone offbeat eighth after a long gap: a press 170 ms early is inside its window and past its even place
    const lone = chartFromAbc('z3 c c2 z c | z3 A F4 |', { length: '1/8' });
    const swung = { ...lone, swing: true as const, tempoMap: [{ tick: 0, bpm: 130 }] };
    expect(timingTruth('lone swing eighth', swung)).toEqual([]);
  });

  it('ft_1_57.AC8 knows a fermata: who plays on late is on time from there, and a judge whose beat runs on under it is found (core_09.AC113)', () => {
    const plain = chartWith([0, 1, 2, 3, 4, 5, 6, 7].map((k) => ({ tick: k * 480, dur: 480, midi: 60 + k })));
    const held = { ...plain, notes: plain.notes.map((n, i) => (i === 3 ? { ...n, articulations: ['fermata' as const] } : n)) };
    const run = timingTruthRun('fermata', held);
    expect(run.findings).toEqual([]);
    expect(run.skipped).toBe(timingTruthRun('plain', plain).skipped);
    const runsOn = timingTruth('runs on', held, [{ offsetMs: 100, holdShare: 1 }], () => {
      const transport = new Transport(plain, { countInBars: 0 });
      transport.start(0);
      return new TempoMode(plain, transport);
    });
    expect(runsOn.map((f) => f.step)).toEqual([4, 5, 6, 7]);
  });

  it('ft_1_57.AC8 follows a fermata note played too late to count into a next note on the same key, and finds a judge that takes the one for the other', () => {
    const chart = chartWith([[0, 72], [240, 76], [480, 76], [720, 77], [960, 76], [1200, 75], [1440, 72]].map(([tick, midi]) => ({ tick: tick!, dur: 240, midi: midi! })), { tempoMap: [{ tick: 0, bpm: 100 }] });
    const held = { ...chart, notes: chart.notes.map((n, i) => (i === 1 ? { ...n, articulations: ['fermata' as const] } : n)) };
    const run = timingTruthRun('same key', held, [{ offsetMs: 170, holdShare: 1 }]);
    expect(run.findings).toEqual([]);
    // all but the two presses of one key in the next note's window
    expect(run.skipped).toBeLessThanOrEqual(2);
  });
});
