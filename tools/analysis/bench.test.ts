// Covers core_08.AC16, core_08.AC17, core_08.AC34.
import { describe, expect, it } from 'vitest';
import { chartWith } from '../../tests/helpers/charts';
import { PPQ } from '../../src/core/chart/time';
import { difficultyOf } from '../../src/core/difficulty';
import { manifestSchema, type Manifest, type ReadResult } from './labelledSet';
import { fitFeaturesOf } from './fitFeatures';
import { DEFAULT_BPM } from '../../src/core/import/musicxml';
import { ASSUMED_BPM, benchItems, benchReport, benchRows, measuresOf, outliers, pairwiseAccuracy, setNotes, type BenchItem } from './bench';

const Q = PPQ;
/** synthetic: `n` quarter notes climbing a C major scale from C4 by `leap` steps, accidentals on every `sharpEvery`th. */
function climb(n: number, leap = 1, sharpEvery = 0) {
  const steps = [0, 2, 4, 5, 7, 9, 11];
  return chartWith(
    Array.from({ length: n }, (_, i) => {
      const k = (i * leap) % 14;
      const midi = 60 + 12 * Math.floor(k / 7) + steps[k % 7]! + (sharpEvery > 0 && i % sharpEvery === 0 && steps[k % 7] !== 4 && steps[k % 7] !== 11 ? 1 : 0);
      return { tick: i * Q, dur: Q, midi };
    }),
  );
}

const item = (id: string, book: string, label: number, chart = climb(4 * label)): BenchItem => {
  const d = difficultyOf(chart);
  return { id, book, label, measures: measuresOf(d), fit: fitFeaturesOf(d), parts: d.parts, warnings: 0, bpm: 120, tempoAssumed: false };
};

describe('pairwise accuracy against an order (core_08.AC16)', () => {
  it('core_08.AC16 is 1 for the order itself, 0 reversed, and a tie in the value counts half', () => {
    expect(pairwiseAccuracy([1, 2, 3, 4], [1, 2, 3, 4])).toEqual({ accuracy: 1, pairs: 6 });
    expect(pairwiseAccuracy([1, 2, 3, 4], [4, 3, 2, 1]).accuracy).toBe(0);
    expect(pairwiseAccuracy([1, 2], [5, 5]).accuracy).toBe(0.5);
  });

  it('core_08.AC16 leaves out pairs with one label and pairs closer than the gap asked', () => {
    expect(pairwiseAccuracy([1, 1, 2], [1, 2, 3]).pairs).toBe(2);
    expect(pairwiseAccuracy([1, 2, 3, 4], [1, 2, 3, 4], 3).pairs).toBe(1);
    expect(pairwiseAccuracy([1], [1])).toEqual({ accuracy: Number.NaN, pairs: 0 });
  });
});

describe('the measures of a piece (core_08.AC16)', () => {
  it('core_08.AC16 gives the score, the notes, the bars, every dimension and every bar feature', () => {
    const m = measuresOf(difficultyOf(climb(8, 2, 3)));
    expect(m.notes).toBe(8);
    expect(m.bars).toBe(2);
    expect(m.score).toBeGreaterThan(0);
    expect(m['part.reading']).toBeGreaterThan(0);
    expect(m['bar.accidentals']).toBeGreaterThan(0);
    expect(m['bar.leapPoints']).toBeGreaterThan(0);
    expect(Object.keys(m)).toContain('bar.handsTwoRhythms');
  });
});

describe('the bench over books (core_08.AC16)', () => {
  const twoBooks = [1, 2, 3, 4].map((k) => item(`a${k}`, 'A', k)).concat([5, 6, 7, 8].map((k) => item(`b${k}`, 'B', k)));

  it('core_08.AC16 gives each book, each half of a book, and when the order runs across books every stretch from the first', () => {
    const rows = benchRows(twoBooks, { acrossBooks: true });
    expect(rows.map((r) => r.name)).toEqual(['A', 'A, first half', 'A, second half', 'B', 'B, first half', 'B, second half', 'A to B']);
    const all = rows.at(-1)!;
    expect(all.items).toBe(8);
    expect(all.measures.notes!.accuracy).toBe(1); // longer is later in this synthetic set
    expect(all.measures.notes!.rho).toBeCloseTo(1);
  });

  it('core_08.AC34 a piece graded by three boards is read once, is an item of each and is not called a double', () => {
    const graded = (book: string, label: number) => ({ id: `tune @ ${book}`, group: 'x', book, piece: 'tune', label, files: ['tune.xml'] });
    const manifest: Manifest = { schemaVersion: 1, name: 'synthetic', licence: 'none', publishable: false, label: { name: 'level', min: 1, max: 10 }, items: [graded('First', 2), graded('Second', 3), graded('Third', 2)] };
    let reads = 0;
    const { items } = benchItems(manifest, '.', (): ReadResult => ({ ok: true, chart: climb(8 + reads++) }));
    expect(reads).toBe(1);
    expect(items.map((i) => [i.book, i.piece, i.label, i.measures.notes])).toEqual([['First', 'tune', 2, 8], ['Second', 'tune', 3, 8], ['Third', 'tune', 2, 8]]);
    expect(setNotes(items)).toHaveLength(1);
    expect(items.map((i) => [i.bpm, i.tempoAssumed])).toEqual(Array(3).fill([ASSUMED_BPM, true])); // only the order counts, so as in a book
    expect(setNotes([...items, { ...items[0]!, id: 'other @ First', piece: 'other' }])[1]).toContain('Double? other @ First');
  });

  it('core_08.AC16 pools only pairs inside one book when each book has its own scale', () => {
    const rows = benchRows(twoBooks, { acrossBooks: false });
    const pooled = rows.at(-1)!;
    expect(pooled.name).toBe('every book');
    expect(pooled.pairs).toBe(12); // 6 in each book, none across
    expect(pooled.measures.score!.rho).toBeNaN();
  });

  it('core_08.AC16 reads each item, a work in movements by its hardest movement, and lists what it cannot read', () => {
    const manifest: Manifest = {
      schemaVersion: 1, name: 'synthetic', licence: 'ours', publishable: false, label: { name: 'position', min: 1, max: 3 },
      items: [
        { id: 'one', group: 'g', book: 'A', label: 1, files: ['short'] },
        { id: 'two', group: 'g', book: 'A', label: 2, files: ['short', 'long'] },
        { id: 'bad', group: 'g', book: 'A', label: 3, files: ['missing'] },
        { id: 'nobook', group: 'g', label: 3, files: ['short'] },
      ],
    };
    const charts: Record<string, ReadResult> = {
      short: { ok: true, chart: climb(4) },
      long: { ok: true, chart: climb(16, 3), warnings: ['a tie was simplified'] },
      missing: { ok: false, reason: 'no such file' },
    };
    const read = benchItems(manifest, '.', (path) => charts[path.replace(/^\.\//, '').replace(/^\.\\/, '')] ?? charts[path]!);
    expect(read.items.map((i) => [i.id, i.book])).toEqual([['one', 'A'], ['two', 'A'], ['nobook', 'synthetic']]);
    expect(read.items[1]!.measures.notes).toBe(16);
    expect(read.items[1]!.warnings).toBe(1);
    expect(read.items[0]!.measures['piece.pitchEntropy']).toBeCloseTo(2); // core_08.AC25: four different pitches, once each
    expect(read.skipped).toEqual([{ id: 'bad', reason: 'no such file' }]);
  });
});

describe('a tempo nobody wrote (core_08.AC31)', () => {
  const at = (bpm: number): ReadResult => ({ ok: true, chart: { ...climb(8), tempoMap: [{ tick: 0, bpm }] } });
  const charts: Record<string, ReadResult> = { 'none.chart.json': at(DEFAULT_BPM), 'named.chart.json': at(132), typed: at(DEFAULT_BPM), 'same.chart.json': at(ASSUMED_BPM) };
  const read = (book?: string) =>
    benchItems(
      { schemaVersion: 1, name: 'synthetic', licence: 'ours', publishable: false, label: { name: 'place', min: 1, max: 4 }, items: Object.keys(charts).map((id, i) => ({ id, group: 'g', ...(book ? { book } : {}), label: i + 1, files: [id] })) },
      '.', (path) => charts[path]!,
    ).items;

  it('core_08.AC31 a file of a book that names no tempo is scored at the assumed one, and said so; a typed or named one keeps its own', () => {
    const items = read('A');
    expect(items.map((i) => [i.id, i.bpm, i.tempoAssumed])).toEqual([['none.chart.json', ASSUMED_BPM, true], ['named.chart.json', 132, false], ['typed', DEFAULT_BPM, false], ['same.chart.json', ASSUMED_BPM, false]]);
    expect(items[0]!.measures.score).toBe(items[3]!.measures.score);
    expect(setNotes(items)[0]).toBe('Tempo: 1 of 4 pieces name none and ran at 80; speed is trusted only on the others.');
  });

  it('core_08.AC31 a set of grades is scored as the game scores it, the piece still named', () => {
    expect(read().map((i) => [i.bpm, i.tempoAssumed])[0]).toEqual([DEFAULT_BPM, true]);
  });
});

describe('a tempo the print gives (core_08.AC39)', () => {
  const at = (...bpms: number[]): ReadResult => ({ ok: true, chart: { ...climb(16), tempoMap: bpms.map((bpm, i) => ({ tick: i * 4 * Q, bpm })) } });
  const manifest = (item: object) => ({ schemaVersion: 1 as const, name: 'synthetic', licence: 'ours', publishable: false, label: { name: 'place', min: 1, max: 4 }, items: [{ id: 'study', group: 'g', book: 'A', label: 1, files: ['study.chart.json'], ...item }] });
  const read = (chart: ReadResult, bpm?: number) => benchItems(manifestSchema.parse(manifest(bpm === undefined ? {} : { bpm })), '.', () => chart).items[0]!;

  it('core_08.AC39 the printed tempo of an item stands in for a practice tempo or a missing one, and it is not called assumed', () => {
    const printed = read(at(184));
    for (const file of [at(84), at(DEFAULT_BPM)]) {
      const item = read(file, 184);
      expect([item.bpm, item.tempoAssumed, item.measures.score]).toEqual([184, false, printed.measures.score]);
    }
    expect(setNotes([read(at(84), 184)])[0]).toBe('Tempo: 0 of 1 pieces name none.');
  });

  it('core_08.AC39 the tempo most of the piece runs at is brought to the printed one, its slower and faster places keep their share', () => {
    const item = read(at(30, 60, 60, 90), 120); // the file opens at half its own tempo
    expect(item.measures.score).toBe(read(at(60, 120, 120, 180)).measures.score);
    expect(item.bpm).toBe(120);
  });

  it('core_08.AC39 a work in several files has no one printed tempo', () => {
    expect(manifestSchema.safeParse(manifest({ files: ['a.xml', 'b.xml'], bpm: 100 })).success).toBe(false);
  });

  it('core_08.AC39 one file listed with and without a printed tempo is scored each way', () => {
    const items = manifestSchema.parse({ ...manifest({}), items: [...manifest({}).items, ...manifest({ id: 'as printed', bpm: 160 }).items] });
    expect(benchItems(items, '.', () => at(80)).items.map((i) => i.bpm)).toEqual([80, 160]);
  });
});

/** synthetic: two bars in five-finger position at a tempo that rises with `k` (a little uneven), sharps on C and F if asked. */
function paced(k: number, sharps = false) {
  const tune = [60, 62, 64, 65, 67, 65, 64, 62].map((m) => (sharps && (m === 60 || m === 65) ? m + 1 : m));
  return chartWith(tune.map((midi, i) => ({ tick: i * Q, dur: Q, midi })), { tempoMap: [{ tick: 0, bpm: 60 + 12 * k + (k % 2 ? 3 : -3) }] });
}

describe('outliers (core_08.AC17)', () => {
  const book = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((k) => item(`p${k}`, 'A', k, paced(k)));
  // one piece placed early whose accidentals make it score far above its neighbours
  const odd = item('odd', 'A', 2.5, paced(2.5, true));

  it('core_08.AC17 finds a piece far from where its label puts it and names the dimension that differs from its neighbours', () => {
    const found = outliers([...book, odd], { acrossBooks: false, cutoff: 2.5 });
    expect(found[0]).toMatchObject({ id: 'odd', dimension: 'reading' });
    expect(found[0]!.deviations).toBeGreaterThan(2.5);
    expect(found.map((o) => o.id)).not.toContain('p5');
  });

  it('core_08.AC17 still finds the odd one when more than half the pieces lie exactly on the line', () => {
    const even = [1, 2, 3, 4, 5, 6, 7, 8].map((k) => item(`e${k}`, 'A', k, chartWith([60, 62, 64, 65].map((midi, i) => ({ tick: i * Q, dur: Q, midi })), { tempoMap: [{ tick: 0, bpm: 90 }] })));
    const off = item('off', 'A', 4.5, paced(4.5, true));
    expect(outliers([...even, off], { acrossBooks: false, cutoff: 2.5 }).map((o) => o.id)).toEqual(['off']);
  });

  it('core_08.AC17 finds none in a set that follows its order', () => {
    expect(outliers(book, { acrossBooks: false, cutoff: 2.5 })).toEqual([]);
  });

  it('core_08.AC17 the report prints both tables, every outlier with its three questions, and says it wrote nothing', () => {
    const items = [...book, odd];
    const lines = benchReport('synthetic', benchRows(items, { acrossBooks: false }), outliers(items, { acrossBooks: false, cutoff: 2.5 }), [{ id: 'bad', reason: 'no such file' }]);
    const text = lines.join('\n');
    expect(text).toContain('pairwise accuracy');
    expect(text).toContain('rank correlation');
    expect(text).toMatch(/odd .*reading/);
    expect(text).toContain('a feature the scorer lacks, a wrong or disputed label, or a misread score');
    expect(text).toContain('bad: no such file');
    expect(text).toContain('nothing written');
  });
});
