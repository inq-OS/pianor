import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { chartSchema, type Chart } from '../chart/schema.ts';
import { sliceChart } from '../chart/section.ts';
import { heardMs } from '../chart/swing.ts';
import { compilePiece } from '../piece/compile.ts';
import { pieceFactsOf, resolveSong, type PieceFacts } from './resolve.ts';
import { piecesInTwoSongs, songSchema, type Song, type SongNode } from './schema.ts';
import { songChart, songChartId, songIdOfChart, songStaffMarks } from './songChart.ts';

import exampleSong from '../../../tests/fixtures/e2e/songs/morning-song/song.json';
import introMeta from '../../../tests/fixtures/e2e/pieces/morning-song-intro/piece.meta.json';
import outroMeta from '../../../tests/fixtures/e2e/pieces/morning-song-outro/piece.meta.json';
import introAbc from '../../../tests/fixtures/e2e/pieces/morning-song-intro/piece.abc?raw';
import outroAbc from '../../../tests/fixtures/e2e/pieces/morning-song-outro/piece.abc?raw';

/** A right-hand piece of `bars` bars, compiled. */
function piece(id: string, bars: number, opts: { bpm?: number; key?: string; meter?: string; phrases?: [number, number][] } = {}): Chart {
  const [num] = (opts.meter ?? '4/4').split('/').map(Number);
  const bar = `${'C '.repeat(num!).trim()} |`;
  const abc = `X:1\nT:${id}\nM:${opts.meter ?? '4/4'}\nL:1/4\nQ:1/4=${opts.bpm ?? 80}\nK:${opts.key ?? 'C'}\n${Array.from({ length: bars }, () => bar).join(' ')}]\n`;
  const meta = {
    id, title: id, level: 1, status: 'draft', hands: ['RH'], styles: [], source: 'original', license: 'CC0-1.0', generator: { kind: 'manual' },
    phrases: (opts.phrases ?? []).map(([a, b], i) => ({ name: `${id} part ${i + 1}`, bars: [a, b] })),
  };
  const compiled = compilePiece({ abc, meta: JSON.stringify(meta) });
  if (!compiled.chart) throw new Error(compiled.diagnostics.map((d) => d.message).join('\n'));
  return compiled.chart;
}

const BASE = { schemaVersion: 1, id: 'test-song', title: 'Test Song', status: 'draft', source: 'original', license: 'CC0-1.0', bpm: 80, key: { fifths: 0, mode: 'major' }, meter: { num: 4, den: 4 } };
const song = (nodes: unknown[], extra: Record<string, unknown> = {}): Song => songSchema.parse({ ...BASE, ...extra, nodes });
const problems = (nodes: unknown[]) => {
  const r = songSchema.safeParse({ ...BASE, nodes });
  return r.success ? [] : r.error.issues.map((i) => i.message);
};
const lookup = (charts: Chart[]) => (id: string) => charts.find((c) => c.id === id);
const factsOf = (charts: Chart[]) => (id: string): PieceFacts | undefined => {
  const c = lookup(charts)(id);
  return c ? pieceFactsOf(c) : undefined;
};

describe('the written chords of a joined song (ft_1_81 rule 7)', () => {
  const a = { ...piece('p1', 2), chords: 'C | %' }, b = { ...piece('p2', 1), chords: 'F G7' };
  const s = song([{ kind: 'piece', id: 'a', piece: 'p1' }, { kind: 'piece', id: 'b', piece: 'p2' }, { kind: 'link', id: 'l', to: 'a' }]);

  it('ft_1_81.AC12 joins the chords of its parts in the order they play, a part left out leaving its own out', () => {
    expect(songChart(s, lookup([a, b]))!.chart.chords).toBe('C | % | F G7 | C | %');
    expect(songChart(s, lookup([a, b]), new Set(['b']))!.chart.chords).toBe('C | % | C | %');
  });

  it('ft_1_81.AC12 has none where a part has none, begins with a pick-up inside the song or is in another meter', () => {
    expect(songChart(s, lookup([a, piece('p2', 1)]))!.chart).not.toHaveProperty('chords');
    const upbeat = { ...b, bars: [{ ...b.bars[0]!, endTick: 480 }, { index: 1, startTick: 480, endTick: 2400 }] };
    expect(songChart(s, lookup([a, upbeat]))!.chart).not.toHaveProperty('chords');
    expect(songChart(s, lookup([a, { ...piece('p2', 1, { meter: '3/4' }), chords: 'F' }]))!.chart).not.toHaveProperty('chords');
  });
});

describe('song schema', () => {
  it('ft_1_36.AC1 takes groups, pieces, links and blanks with unique ids', () => {
    const s = song([
      { kind: 'piece', id: 'a', piece: 'p1', labels: ['intro'] },
      { kind: 'group', id: 'g', name: 'Verse', bpm: 70, nodes: [{ kind: 'blank', id: 'b', name: 'Verse 1', bars: 8 }, { kind: 'link', id: 'l', to: 'a' }] },
    ]);
    expect(s.nodes.map((n) => n.kind)).toEqual(['piece', 'group']);
    expect(s.contentVersion).toBe(1);
  });

  it('ft_1_36.AC1 refuses a link to a later node or to a group, a piece twice and more than four levels of groups, naming the node', () => {
    expect(problems([{ kind: 'link', id: 'l', to: 'a' }, { kind: 'piece', id: 'a', piece: 'p1' }])).toEqual([expect.stringMatching(/node "l": a link must point at a piece node before it/)]);
    expect(problems([{ kind: 'group', id: 'g', name: 'G', nodes: [] }, { kind: 'link', id: 'l', to: 'g' }])).toEqual(['node "l": a link must point at a piece, and "g" is a group']);
    expect(problems([{ kind: 'piece', id: 'a', piece: 'p1' }, { kind: 'piece', id: 'b', piece: 'p1' }])).toEqual(['node "b": piece "p1" is already node "a"; repeat it with a link']);
    expect(problems([{ kind: 'piece', id: 'a', piece: 'p1' }, { kind: 'blank', id: 'a', name: 'A', bars: 2 }])).toEqual(['node "a": the id is used twice']);
    const nest = (depth: number): unknown => ({ kind: 'group', id: `g${depth}`, name: `G${depth}`, nodes: depth > 1 ? [nest(depth - 1)] : [{ kind: 'blank', id: 'b', name: 'B', bars: 1 }] });
    expect(problems([nest(4)])).toEqual([]);
    expect(problems([nest(5)])).toEqual(['node "g1": more than 4 levels of groups']);
  });

  it('ft_1_36.AC1 finds a piece in two songs, naming each song and node', () => {
    const one = song([{ kind: 'piece', id: 'a', piece: 'p1' }], { id: 'one' });
    const two = song([{ kind: 'piece', id: 'x', piece: 'p1' }, { kind: 'piece', id: 'y', piece: 'p2' }], { id: 'two' });
    expect(piecesInTwoSongs([one, two])).toEqual([{ piece: 'p1', places: [{ song: 'one', node: 'a' }, { song: 'two', node: 'x' }] }]);
  });
});

describe('resolved song', () => {
  it('ft_1_36.AC2 gives every node its own value or its parent\'s and says which', () => {
    const charts = [piece('p1', 2), piece('p2', 2, { bpm: 60, key: 'G', meter: '3/4' })];
    const s = song([
      { kind: 'group', id: 'g', name: 'G', bpm: 70, key: { fifths: 1, mode: 'major' }, nodes: [
        { kind: 'blank', id: 'b', name: 'B', bars: 4 },
        { kind: 'piece', id: 'q', piece: 'p2', bpm: 60 },
      ] },
      { kind: 'piece', id: 'a', piece: 'p1' },
      { kind: 'link', id: 'l', to: 'q' },
    ]);
    const rows = new Map(resolveSong(s, factsOf(charts)).rows.map((r) => [r.id, r]));
    expect(rows.get('g')!.bpm).toEqual({ value: 70, own: true, parent: 80 });
    expect(rows.get('b')!.bpm).toEqual({ value: 70, own: false, parent: 70 });
    expect(rows.get('b')!.key).toEqual({ value: { fifths: 1, mode: 'major' }, own: false, parent: { fifths: 1, mode: 'major' } });
    expect(rows.get('q')!.bpm).toEqual({ value: 60, own: true, parent: 70 });
    // A piece written in another meter shows its own as set (rule 4).
    expect(rows.get('q')!.meter).toEqual({ value: { num: 3, den: 4 }, own: true, parent: { num: 4, den: 4 } });
    expect(rows.get('a')!.bpm).toEqual({ value: 80, own: false, parent: 80 });
    // A link plays its piece, so it shows the piece's values against those around it.
    expect(rows.get('l')!.bpm).toEqual({ value: 60, own: true, parent: 80 });
  });

  it('ft_1_36.AC2 over random trees, a value is own exactly where a node sets it, else its parent\'s', async () => {
    const bpm = fc.option(fc.integer({ min: 40, max: 200 }), { nil: undefined });
    let next = 0;
    const tree: fc.Arbitrary<unknown[]> = fc.letrec((tie) => ({
      node: fc.oneof(
        { depthSize: 'small', withCrossShrink: true },
        fc.record({ bars: fc.integer({ min: 1, max: 9 }), bpm }).map((r) => ({ kind: 'blank', name: 'B', ...r })),
        fc.record({ bpm, nodes: fc.array(tie('node'), { maxLength: 3 }) }).map((r) => ({ kind: 'group', name: 'G', ...r })),
      ),
      nodes: fc.array(tie('node'), { minLength: 1, maxLength: 4 }),
    })).nodes;
    const withIds = (nodes: unknown[], depth = 0): unknown[] => nodes.map((n) => {
      const node: Record<string, unknown> = { ...(n as Record<string, unknown>), id: `n${next++}` };
      if (node.bpm === undefined) delete node.bpm;
      if (node.kind === 'group') node.nodes = depth >= 3 ? [] : withIds(node.nodes as unknown[], depth + 1);
      return node;
    });
    await fc.assert(fc.property(tree, fc.integer({ min: 40, max: 200 }), (raw, songBpm) => {
      next = 0;
      const s = song(withIds(raw), { bpm: songBpm });
      const rows = resolveSong(s, () => undefined).rows;
      const byId = new Map(rows.map((r) => [r.id, r]));
      const nodes = new Map<string, SongNode>();
      const collect = (list: SongNode[]) => list.forEach((n) => { nodes.set(n.id, n); if (n.kind === 'group') collect(n.nodes); });
      collect(s.nodes);
      for (const row of rows) {
        const node = nodes.get(row.id)!;
        const parentValue = row.parent ? byId.get(row.parent)!.bpm.value : songBpm;
        const set = node.kind === 'link' ? undefined : node.bpm;
        expect(row.bpm.parent).toBe(parentValue);
        expect(row.bpm.own).toBe(set !== undefined);
        expect(row.bpm.value).toBe(set ?? parentValue);
      }
    }));
  });

  it('ft_1_36.AC3 counts blanks at their planned bars and parts that are off; the example song puts the outro at bars 71 to 82', () => {
    const example = songSchema.parse(exampleSong);
    const compile = (abc: string, meta: unknown) => compilePiece({ abc, meta: JSON.stringify(meta) }).chart!;
    const charts = [compile(introAbc, introMeta), compile(outroAbc, outroMeta)];
    for (const off of [new Set<string>(), new Set(['intro', 'middle'])]) {
      const resolved = resolveSong(example, factsOf(charts), off);
      const at = (id: string) => resolved.rows.find((r) => r.id === id)!;
      expect([at('intro').startBar, at('intro').endBar]).toEqual([1, 12]);
      expect([at('middle').startBar, at('middle').endBar]).toEqual([13, 70]);
      expect([at('outro').startBar, at('outro').endBar]).toEqual([71, 82]);
      expect(resolved.bars).toBe(82);
      expect(resolved.barsWritten).toBe(24);
    }
    const resolved = resolveSong(example, factsOf(charts), new Set(['middle']));
    expect(resolved.rows.find((r) => r.id === 'verse-1')).toMatchObject({ on: false, switchOn: true, written: false });
    expect(resolved.rows.find((r) => r.id === 'middle')).toMatchObject({ on: false, written: false, number: '2' });
    expect(resolved.rows.find((r) => r.id === 'chorus')!.number).toBe('2.2');
    // The intro unfolds into its phrases as one more level.
    expect(resolved.rows.filter((r) => r.parent === 'intro').map((r) => [r.number, r.name, r.startBar, r.endBar])).toEqual([['1.1', 'First half', 1, 6], ['1.2', 'Second half', 7, 12]]);
  });

  it('nests a piece\'s phrases as they nest, and marks a piece that is not found', () => {
    const charts = [piece('p1', 4, { phrases: [[1, 4], [1, 2], [3, 4]] })];
    const rows = resolveSong(song([{ kind: 'piece', id: 'a', piece: 'p1' }, { kind: 'piece', id: 'z', piece: 'gone' }, { kind: 'link', id: 'l', to: 'z' }]), factsOf(charts)).rows;
    expect(rows.map((r) => [r.number, r.kind, r.depth])).toEqual([
      ['1', 'piece', 0], ['1.1', 'phrase', 1], ['1.1.1', 'phrase', 2], ['1.1.2', 'phrase', 2], ['2', 'piece', 0], ['3', 'link', 0],
    ]);
    expect(rows[4]).toMatchObject({ missing: true, written: false, bars: 0, name: 'gone' });
    expect(rows[5]).toMatchObject({ missing: true, written: false, bars: 0 });
  });
});

describe('songChart', () => {
  const charts = [piece('p1', 2, { phrases: [[1, 1]] }), piece('p2', 3, { bpm: 60, key: 'G', meter: '3/4' }), piece('p3', 1)];
  const s = song([
    { kind: 'piece', id: 'a', piece: 'p1', name: 'Intro' },
    { kind: 'blank', id: 'b', name: 'Verse 1', bars: 4 },
    { kind: 'group', id: 'g', name: 'Middle', nodes: [{ kind: 'piece', id: 'q', piece: 'p2', bpm: 60, key: { fifths: 1, mode: 'major' } }, { kind: 'piece', id: 'r', piece: 'p3' }] },
    { kind: 'link', id: 'l', to: 'a', name: 'Intro again' },
  ]);

  it('ft_1_36.AC4 joins the written parts that are on in order, a link repeating its piece, with the maps changing at a part\'s first bar', () => {
    const joined = songChart(s, lookup(charts))!;
    expect(chartSchema.safeParse(joined.chart).success).toBe(true);
    const order = [charts[0]!, charts[1]!, charts[2]!, charts[0]!];
    let offset = 0;
    const expected = order.flatMap((c) => {
      const shifted = c.notes.map((n) => ({ midi: n.midi, tick: n.tick + offset }));
      offset += c.bars[c.bars.length - 1]!.endTick;
      return shifted;
    });
    expect(joined.chart.notes.map((n) => ({ midi: n.midi, tick: n.tick }))).toEqual(expected);
    const p2Start = charts[0]!.bars[1]!.endTick;
    const p3Start = p2Start + charts[1]!.bars[2]!.endTick;
    expect(joined.chart.tempoMap).toEqual([{ tick: 0, bpm: 80 }, { tick: p2Start, bpm: 60 }, { tick: p3Start, bpm: 80 }]);
    expect(joined.chart.keyMap.map((k) => [k.tick, k.fifths])).toEqual([[0, 0], [p2Start, 1], [p3Start, 0]]);
    expect(joined.chart.meterMap.map((m) => [m.tick, m.num])).toEqual([[0, 4], [p2Start, 3], [p3Start, 4]]);
    expect(joined.chart.id).toBe('song:test-song');
  });

  it('ft_1_36.AC4 makes every part a phrase, nested as in the tree, and folds the blank with its song bars', () => {
    const joined = songChart(s, lookup(charts))!;
    expect(joined.chart.phrases.map((p) => [p.name, p.startBar, p.endBar])).toEqual([
      ['Intro', 0, 1], ['p1 part 1', 0, 0], ['Middle', 2, 5], ['p2', 2, 4], ['p3', 5, 5], ['Intro again', 6, 7], ['p1 part 1', 6, 6],
    ]);
    expect(joined.parts.map((p) => p.node)).toEqual(['a', 'g', 'q', 'r', 'l']);
    expect(joined.folds).toEqual([{ node: 'b', name: 'Verse 1', startBar: 3, endBar: 6, reason: 'blank', beforeBar: 2 }]);
    expect(joined.songBars).toEqual([1, 2, 7, 8, 9, 10, 11, 12]);
  });

  it('ft_1_36.AC4 leaves out parts that are off as one fold per part, and plays one group alone', () => {
    const joined = songChart(s, lookup(charts), new Set(['g', 'a']))!;
    expect(joined.folds.map((f) => [f.node, f.reason, f.startBar, f.endBar, f.beforeBar])).toEqual([['a', 'off', 1, 2, 0], ['b', 'blank', 3, 6, 0], ['g', 'off', 7, 10, 0]]);
    expect(joined.chart.bars).toHaveLength(2);
    const group = songChart(s, lookup(charts), new Set(), 'g')!;
    expect(group.chart).toMatchObject({ id: 'song:test-song/g', title: 'Middle' });
    expect(group.songBars).toEqual([7, 8, 9, 10]);
    expect(songChart(s, lookup(charts), new Set(), 'a')).toBeNull();
    expect(songChart(s, lookup(charts), new Set(['g']), 'g')).toBeNull();
    const nested = song([{ kind: 'group', id: 'outer', name: 'O', nodes: [{ kind: 'group', id: 'inner', name: 'I', nodes: [{ kind: 'piece', id: 'a', piece: 'p3' }] }] }]);
    expect(songChart(nested, lookup(charts), new Set(['outer']), 'inner')).toBeNull();
    expect(songChart(nested, lookup(charts), new Set(), 'inner')!.chart.bars).toHaveLength(1);
    expect(songChart(s, lookup(charts), new Set(['a', 'g', 'l']))).toBeNull();
  });

  it('core_09.AC80 swings where every part that plays swings, and is even where one does not', () => {
    const swung = charts.map((c, i) => (i === 1 ? c : { ...c, swing: true as const }));
    expect(songChart(s, lookup(swung), new Set(['q']))!.chart.swing).toBe(true);
    expect(songChart(s, lookup(swung))!.chart.swing).toBeUndefined();
  });

  it("core_09.AC80 is even where a part's pick-up puts its beats between those of the part before", () => {
    const abc = (id: string, notes: string) => compilePiece({ abc: `X:1\nT:${id}\nM:4/4\nL:1/8\nQ:1/4=80\nR:swing\nK:C\n${notes}\n`, meta: JSON.stringify({ id, title: id, level: 1, status: 'draft', hands: ['RH'], styles: [], source: 'original', license: 'CC0-1.0', generator: { kind: 'manual' }, phrases: [] }) }).chart!;
    const whole = abc('p1', 'CDEF GABc |]'), eighth = abc('p2', 'C | CDEF GABc | CDEF GAB |]'), quarter = abc('p3', 'CD | CDEF GABc | CDEF GA |]');
    const joined = (...ids: string[]) => songChart(song(ids.map((id) => ({ kind: 'piece', id: `n-${id}`, piece: id }))), lookup([whole, eighth, quarter]))!.chart.swing;
    expect([joined('p1'), joined('p2'), joined('p1', 'p3'), joined('p1', 'p2'), joined('p2', 'p1')]).toEqual([true, true, true, undefined, undefined]);
  });

  it('core_09.AC80 a piece of a swing song, played as a section of it, swings as it does alone', () => {
    const swung = (id: string, body: string, meter = '4/4') => compilePiece({ abc: `X:1\nT:${id}\nM:${meter}\nL:1/8\nQ:1/4=80\nR:swing\nK:C\n${body}\n`, meta: JSON.stringify({ id, title: id, level: 1, status: 'draft', hands: ['RH'], styles: [], source: 'original', license: 'CC0-1.0', generator: { kind: 'manual' }, phrases: [] }) }).chart!;
    const songs = [
      [swung('one-bar', 'G | cdef gab |]'), swung('long', 'G | cdef gabc\' | gfed cde |]')],
      [swung('eighth', 'G | cdef gabc\' | gfed cde |]'), swung('three', 'GAB | cdef gabc\' | gfed c |]')],
      [swung('four', 'G | cdef gabc\' | gfed cde |]'), swung('waltz', 'GAB | cdefga | gfe |]', '3/4')],
    ];
    for (const pieces of songs) {
      const { chart, parts } = songChart(song(pieces.map(({ id }) => ({ kind: 'piece', id: `n-${id}`, piece: id }))), lookup(pieces))!;
      expect(chart.swing).toBe(true);
      const times = (c: Chart) => c.notes.map((n) => Math.round(heardMs(c, n.tick) - heardMs(c, 0)));
      for (const [i, piece] of pieces.entries()) expect(times(sliceChart(chart, parts[i]!.startBar, parts[i]!.endBar)), piece.id).toEqual(times(piece));
    }
  });

  it("ft_1_36.AC9 a repeat with no name of its own is called as its part is on the song's page", () => {
    const again = song([{ kind: 'piece', id: 'a', piece: 'p1', name: 'Intro' }, { kind: 'link', id: 'l', to: 'a' }]);
    expect(songChart(again, lookup(charts))!.parts.map((p) => p.name)).toEqual(['Intro', 'Intro']);
  });

  it('folds a group with nothing written as one blank, and a missing piece as missing', () => {
    const t = song([{ kind: 'group', id: 'none', name: 'Nothing yet', nodes: [] }, { kind: 'group', id: 'g', name: 'Empty', nodes: [{ kind: 'blank', id: 'b', name: 'B', bars: 3 }] }, { kind: 'piece', id: 'z', piece: 'gone' }, { kind: 'piece', id: 'a', piece: 'p3' }]);
    const joined = songChart(t, lookup(charts))!;
    expect(joined.folds.map((f) => [f.node, f.reason, f.startBar, f.endBar])).toEqual([['g', 'blank', 1, 3], ['z', 'missing', 4, 3]]);
    expect(joined.songBars).toEqual([4]);
  });

  it('ft_1_36.AC12 keeps the whole song under its own id only with every written part on; with a part off it is another id of the same song', () => {
    expect(songChart(s, lookup(charts))!.chart.id).toBe(songChartId('test-song'));
    const some = songChart(s, lookup(charts), new Set(['g']))!;
    expect(some.chart.id).not.toBe(songChartId('test-song'));
    expect(songIdOfChart(some.chart.id)).toBe('test-song');
    expect(songIdOfChart(songChartId('test-song'))).toBe('test-song');
    expect(songIdOfChart('song:test-song/g')).toBeNull();
    expect(songIdOfChart('p1')).toBeNull();
    // a blank is not written: the song with its blank, on or off, is still the whole song
    expect(songChart(s, lookup(charts), new Set(['b']))!.chart.id).toBe(songChartId('test-song'));
    expect(songChart(song([{ kind: 'piece', id: 'a', piece: 'p3' }, { kind: 'blank', id: 'b', name: 'B', bars: 2 }]), lookup(charts))!.chart.id).toBe(songChartId('test-song'));
  });

  it('ft_1_36.AC9 names every part over its first bar, outer parts first, and puts each fold before the bar it stands at', () => {
    const marks = songStaffMarks(songChart(s, lookup(charts))!);
    expect(marks.names).toEqual([{ bar: 0, names: ['Intro'] }, { bar: 2, names: ['Middle', 'p2'] }, { bar: 5, names: ['p3'] }, { bar: 6, names: ['Intro again'] }]);
    expect(marks.folds).toEqual([{ beforeBar: 2, name: 'Verse 1', startBar: 3, endBar: 6, reason: 'blank' }]);
  });

  it('ft_1_36.AC9 marks the tempo over the first bar of a part that changes it, in the beat of its meter', () => {
    const [p1, p2, p3] = ['p1', 'p2', 'p3'].map((id) => lookup(charts)(id)!) as [Chart, Chart, Chart];
    const at = (chart: Chart, bpm: number, meter = chart.meterMap[0]!): Chart => ({ ...chart, tempoMap: [{ tick: 0, bpm }], meterMap: [{ ...meter, tick: 0 }] });
    const plays = song([{ kind: 'piece', id: 'a', piece: 'p1' }, { kind: 'piece', id: 'b', piece: 'p2' }, { kind: 'piece', id: 'c', piece: 'p3' }]);
    const marksOf = (all: Record<string, Chart>) => songStaffMarks(songChart(plays, (id) => all[id])!).tempos;
    expect(marksOf({ p1: at(p1, 80), p2: at(p2, 80), p3: at(p3, 60) })).toEqual([{ bar: p1.bars.length + p2.bars.length, bpm: 60, beatQuarters: 1 }]);
    // the song's own first tempo is no change
    expect(marksOf({ p1: at(p1, 80), p2: at(p2, 80), p3: at(p3, 80) })).toEqual([]);
  });
});
