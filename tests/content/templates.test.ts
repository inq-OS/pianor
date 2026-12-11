// Every file in content/templates reads and keeps the repository rules (core_21.AC1), and every template is found where
// it says it was read (core_21.AC3): a template enters only with places in real music. After a piece changes, rerun
// `npx tsx tools/analysis/template-mine-cli.ts`.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { barShapes, beatShapes, marksOf, pairShapes, parseTemplates, templateProblems } from '../../src/core/templates';
import { loadLevelsFile } from '../../tools/piece/levels';
import { checkPieceFolder } from '../../tools/piece/folder';
import { NOTE_TICKS, PPQ, type NoteLength } from '../../src/core/chart/time';

const root = join(import.meta.dirname, '../..');
const folder = join(root, 'content/templates');
const files = readdirSync(folder).filter((name) => name.endsWith('.json')).map((name) => ({ name, file: parseTemplates(JSON.parse(readFileSync(join(folder, name), 'utf8'))) }));
const { levels } = loadLevelsFile(join(root, 'content/curriculum/levels.json'));
const charts = new Map<string, NonNullable<ReturnType<typeof checkPieceFolder>['compiled']>['chart']>();
// a template's places are in the game's pieces or in a book of the corpus (core_21 rule 4)
const corpus = join(root, 'content/corpus');
const homes = [join(root, 'content/pieces'), ...readdirSync(corpus).map((book) => join(corpus, book))];
const homeOf = (piece: string) => homes.find((dir) => existsSync(join(dir, piece, 'piece.abc'))) ?? homes[0]!;
const chartOf = (piece: string) => {
  if (!charts.has(piece)) charts.set(piece, checkPieceFolder(homeOf(piece), piece, levels).compiled!.chart);
  return charts.get(piece)!;
};
/** The names a piece holds at a bar as written: a cell, a figure and its beats' figures; a form at a question's first bar; a cadence at a phrase's last. */
const namesAt = (piece: string, bar: number): string[] => {
  const chart = chartOf(piece);
  const pairs = pairShapes(chart, piece);
  return [
    ...barShapes(chart).filter((s) => s.bar === bar).flatMap((s) => [s.cell, s.figure ?? '']),
    ...beatShapes(chart).filter((s) => s.bar === bar).map((s) => s.figure),
    ...pairs.filter((p) => p.question === bar).map((p) => p.form),
    ...pairs.flatMap((p) => p.cadences).filter((c) => c?.bar === bar).map((c) => c!.id),
  ];
};

describe('the template repository in content/templates', () => {
  it('core_21.AC1 holds the rhythm cells, the figures of a bar and of a beat, the forms and the cadences, each file named for its kind', () => {
    expect(files.map((f) => f.name).sort()).toEqual(['beat-figures.json', 'cadences.json', 'figures.json', 'forms.json', 'rhythm-cells-by-hand.json', 'rhythm-cells.json', 'style-figures.json']);
    for (const { name, file } of files) expect(name).toBe(`${file.kind}.json`);
  });

  it.each(files)('core_21.AC1 $name keeps the repository rules', ({ file }) => {
    expect(templateProblems(file)).toEqual([]);
  });

  it.each(files)('core_21.AC3 core_21.AC7 core_21.AC8 every template in $name is found at each place it names', ({ file }) => {
    for (const t of file.templates) {
      if (!('from' in t)) continue; // a cell entered by hand names its ladder level instead (rule 14)
      for (const p of t.from.places) {
        expect(namesAt(p.piece, p.bar), `${t.id} at ${p.piece} bar ${p.bar}`).toContain(t.id);
      }
    }
  });

  it('core_21.AC17 a cell entered by hand names a ladder level whose new value it holds, and no piece shows it', () => {
    const hand = files.find((f) => f.name === 'rhythm-cells-by-hand.json')!.file;
    const mined = new Set(files.find((f) => f.name === 'rhythm-cells.json')!.file.templates.map((t) => t.id));
    const values = JSON.parse(readFileSync(join(root, 'content/ladders/values.json'), 'utf8')) as {
      levels: { level: number; rule: { notes?: NoteLength[]; rests?: NoteLength[]; marks?: string[] } }[];
    };
    for (const t of hand.templates) {
      if (!('for' in t) || !('lengths' in t)) throw new Error(`${t.id} names no ladder level`);
      expect(t.for.ladder).toBe('values');
      expect(mined.has(t.id), t.id).toBe(false);
      // it fills its bar
      expect(t.lengths.reduce((s, l) => s + l.ticks, 0), t.id).toBe((t.meter.num * 4 * PPQ) / t.meter.den);
      // it holds what its level adds
      const rule = values.levels.find((l) => l.level === t.for.level)!.rule;
      for (const n of rule.notes ?? []) expect(t.lengths.some((l) => !l.rest && l.ticks === NOTE_TICKS[n]), `${t.id} ${n}`).toBe(true);
      for (const r of rule.rests ?? []) expect(t.lengths.some((l) => l.rest && l.ticks === NOTE_TICKS[r]), `${t.id} ${r} rest`).toBe(true);
      for (const m of rule.marks ?? []) expect(marksOf(t).has(m), `${t.id} ${m}`).toBe(true);
    }
  });
});
