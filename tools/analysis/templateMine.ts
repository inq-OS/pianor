/**
 * Mining the first templates from written music (core_21 rules 4 and 6, program-difficulty 4.6 item 7): a bar's rhythm or
 * figure, a beat's figure, or a pair's form or cadence, met in at least `MIN_PIECES` pieces becomes a template, with how many pieces and its first places. Pure; the CLI reads
 * the pieces and writes content/templates.
 */
import type { Chart } from '../../src/core/chart';
import { barShapes, beatShapes, pairShapes, reflect, reflectPairs, thingsOfCell, thingsOfFigure, type Cadence, type Figure, type Form, type FormRepository, type RhythmCell, type TemplateRepository } from '../../src/core/templates';

/** AX-3 provisional: a shape is a template once three pieces use it (a pattern of one composer's habit stays out). */
export const MIN_PIECES = 3;
const PLACES = 5;

export interface MinedPiece {
  readonly id: string;
  readonly tags: readonly string[];
  readonly chart: Chart;
}

interface Tally<T> {
  shape: T;
  pieces: Set<string>;
  places: { piece: string; bar: number }[];
}

function keep<T>(tallies: Map<string, Tally<T>>, minPieces: number): [string, Tally<T>][] {
  return [...tallies.entries()]
    .filter(([, t]) => t.pieces.size >= minPieces)
    .sort((a, b) => b[1].pieces.size - a[1].pieces.size || a[0].localeCompare(b[0]));
}

const origin = (t: Tally<unknown>) => ({
  pieces: t.pieces.size,
  places: [...t.places].sort((a, b) => a.piece.localeCompare(b.piece) || a.bar - b.bar).slice(0, PLACES),
});

export function mineTemplates(pieces: readonly MinedPiece[], minPieces = MIN_PIECES): { cells: RhythmCell[]; figures: Figure[]; beatFigures: Figure[]; forms: Form[]; cadences: Cadence[] } {
  const cells = new Map<string, Tally<Pick<RhythmCell, 'meter' | 'lengths'>>>();
  const figures = new Map<string, Tally<number[]>>();
  const beatFigures = new Map<string, Tally<number[]>>();
  const forms = new Map<string, Tally<Pick<Form, 'bars' | 'opening'>>>();
  const cadences = new Map<string, Tally<Pick<Cadence, 'role' | 'degrees'>>>();
  const count = <T>(map: Map<string, Tally<T>>, id: string, shape: T, piece: string, bar: number) => {
    const t = map.get(id) ?? { shape, pieces: new Set<string>(), places: [] };
    t.pieces.add(piece);
    t.places.push({ piece, bar });
    map.set(id, t);
  };
  for (const { id, chart } of pieces) {
    for (const s of barShapes(chart)) {
      const meter = chart.meterMap.filter((m) => m.tick <= chart.bars[s.bar - 1]!.startTick).at(-1) ?? chart.meterMap[0]!;
      const bar = (1920 * meter.num) / meter.den;
      // only a full bar is a cell: a pick-up or a last bar cut short is not a bar's rhythm
      if (s.lengths.reduce((sum, l) => sum + l.ticks, 0) === bar) count(cells, s.cell, { meter: { num: meter.num, den: meter.den }, lengths: [...s.lengths] }, id, s.bar);
      if (s.steps && s.figure) count(figures, s.figure, [...s.steps], id, s.bar);
    }
    for (const b of beatShapes(chart)) count(beatFigures, b.figure, [...b.steps], id, b.bar);
    for (const p of pairShapes(chart, id)) {
      const [, bars, opening] = p.form.split('-') as [string, string, Form['opening']];
      count(forms, p.form, { bars: Number(bars) as Form['bars'], opening }, id, p.question);
      p.cadences.forEach((c, i) => {
        if (!c) return;
        const [, , a, b] = c.id.split('-');
        count(cadences, c.id, { role: i === 0 ? 'question' : 'answer', degrees: [Number(a), Number(b)] }, id, c.bar);
      });
    }
  }
  return {
    cells: keep(cells, minPieces).map(([cellId, t]) => ({ id: cellId, ...t.shape, adds: thingsOfCell(t.shape), from: origin(t) })),
    figures: keep(figures, minPieces).map(([figureId, t]) => ({ id: figureId, steps: t.shape, adds: thingsOfFigure(t.shape), from: origin(t) })),
    beatFigures: keep(beatFigures, minPieces).map(([figureId, t]) => ({ id: figureId, steps: t.shape, adds: thingsOfFigure(t.shape), from: origin(t) })),
    forms: keep(forms, minPieces).map(([formId, t]) => ({ id: formId, ...t.shape, from: origin(t) })),
    cadences: keep(cadences, minPieces).map(([cadenceId, t]) => ({ id: cadenceId, ...t.shape, from: origin(t) })),
  };
}

/**
 * The share the repository matches, per group (a piece goes to the first of `groups` among its tags, else `other`): of bars,
 * a cell and a figure; of beats with two notes or more, a beat figure; of question-and-answer pairs, a form and a cadence
 * (two a pair).
 */
export function shareByGroup(pieces: readonly MinedPiece[], repo: TemplateRepository & FormRepository & { beatFigures: readonly Figure[] }, groups: readonly string[]) {
  const beatIds = new Set(repo.beatFigures.map((f) => f.id));
  const rows = new Map<string, { pieces: number; bars: number; cells: number; figures: number; beats: number; beatFigures: number; pairs: number; forms: number; cadences: number }>();
  for (const { id, tags, chart } of pieces) {
    const group = groups.find((g) => tags.includes(g)) ?? 'other';
    const r = reflect(chart, repo);
    const p = reflectPairs(chart, id, repo);
    const row = rows.get(group) ?? { pieces: 0, bars: 0, cells: 0, figures: 0, beats: 0, beatFigures: 0, pairs: 0, forms: 0, cadences: 0 };
    const beats = beatShapes(chart);
    row.beats += beats.length;
    row.beatFigures += beats.filter((b) => beatIds.has(b.figure)).length;
    row.pieces++;
    row.bars += r.share.bars;
    row.cells += r.bars.filter((b) => b.cell).length;
    row.figures += r.bars.filter((b) => b.figure).length;
    row.pairs += p.share.pairs;
    row.forms += p.pairs.filter((x) => x.form).length;
    row.cadences += p.pairs.flatMap((x) => x.cadences).filter((c) => c).length;
    rows.set(group, row);
  }
  const share = (n: number, of: number) => (of ? n / of : 0);
  return [...groups, 'other'].filter((g) => rows.has(g)).map((group) => {
    const r = rows.get(group)!;
    return {
      group, pieces: r.pieces, bars: r.bars, cells: share(r.cells, r.bars), figures: share(r.figures, r.bars),
      beats: r.beats, beatFigures: share(r.beatFigures, r.beats),
      pairs: r.pairs, forms: share(r.forms, r.pairs), cadences: share(r.cadences, 2 * r.pairs),
    };
  });
}
