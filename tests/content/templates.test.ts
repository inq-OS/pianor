// Every file in content/templates reads and keeps the repository rules (core_21.AC1), and every template is found where
// it says it was read (core_21.AC3): a template enters only with places in real music. After a piece changes, rerun
// `npx tsx tools/analysis/template-mine-cli.ts`.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { barShapes, beatShapes, marksOf, pairShapes, parseTemplates, statedDemand, templateProblems } from '../../src/core/templates';
import { parseLadder } from '../../src/core/concepts';
import { compilePiece } from '../../src/core/piece/compile';
import type { Chart } from '../../src/core/chart';
import { NOTE_TICKS, PPQ, type NoteLength } from '../../src/core/chart/time';

const root = join(import.meta.dirname, '../..');
const folder = join(root, 'content/templates');
const files = readdirSync(folder).filter((name) => name.endsWith('.json')).map((name) => ({ name, file: parseTemplates(JSON.parse(readFileSync(join(folder, name), 'utf8'))) }));
const charts = new Map<string, Chart>();
// a template's places are in the game's pieces or in a book of the corpus (core_21 rule 4)
const corpus = join(root, 'content/corpus');
const homes = [join(root, 'content/pieces'), ...readdirSync(corpus).map((book) => join(corpus, book))];
const homeOf = (piece: string) => homes.find((dir) => existsSync(join(dir, piece, 'piece.abc'))) ?? homes[0]!;
const chartOf = (piece: string) => {
  // compiled as the game compiles it; the linter's checks are piece:lint's, not this test's
  if (!charts.has(piece)) {
    const dir = join(homeOf(piece), piece);
    charts.set(piece, compilePiece({ abc: readFileSync(join(dir, 'piece.abc'), 'utf8'), meta: readFileSync(join(dir, 'piece.meta.json'), 'utf8') }).chart!);
  }
  return charts.get(piece)!;
};
/** The names a piece holds at a bar as written: a cell, a figure and its beats' figures; a form at a question's first bar; a cadence at a phrase's last. Each piece is read once: the templates name thousands of places. */
const names = new Map<string, Map<number, string[]>>();
const namesAt = (piece: string, bar: number): string[] => {
  let byBar = names.get(piece);
  if (!byBar) {
    const chart = chartOf(piece);
    const pairs = pairShapes(chart, piece);
    const found = new Map<number, string[]>();
    const add = (at: number, name: string) => found.set(at, [...(found.get(at) ?? []), name]);
    for (const s of barShapes(chart)) {
      add(s.bar, s.cell);
      add(s.bar, s.figure ?? '');
    }
    for (const s of beatShapes(chart)) add(s.bar, s.figure);
    for (const p of pairs) {
      add(p.question, p.form);
      for (const c of p.cadences) if (c) add(c.bar, c.id);
    }
    byBar = found;
    names.set(piece, byBar);
  }
  return byBar.get(bar) ?? [];
};

describe('the template repository in content/templates', () => {
  it('core_21.AC1 holds the rhythm cells, the figures of a bar and of a beat, the forms and the cadences, each file named for its kind', () => {
    expect(files.map((f) => f.name).sort()).toEqual(['beat-figures.json', 'cadences.json', 'figures.json', 'forms.json', 'rhythm-cells-by-hand.json', 'rhythm-cells.json', 'style-figures.json']);
    for (const { name, file } of files) expect(name).toBe(`${file.kind}.json`);
  });

  it.each(files)('core_21.AC1 $name keeps the repository rules', ({ file }) => {
    expect(templateProblems(file)).toEqual([]);
  });

  it('core_21.AC29 a cell entered by hand states exactly the level it was entered for', () => {
    const ladders = readdirSync(join(root, 'content/ladders')).map((name) => parseLadder(JSON.parse(readFileSync(join(root, 'content/ladders', name), 'utf8'))));
    const byHand = files.find((f) => f.file.kind === 'rhythm-cells-by-hand')!.file;
    for (const cell of byHand.templates) if ('for' in cell && 'lengths' in cell) expect(statedDemand(cell, ladders)[cell.for.ladder], cell.id).toBe(cell.for.level);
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
      // a level may add several (the three dotted rests): the cell holds one of them
      const holds = [
        ...(rule.notes ?? []).map((n) => t.lengths.some((l) => !l.rest && l.ticks === NOTE_TICKS[n])),
        ...(rule.rests ?? []).map((r) => t.lengths.some((l) => l.rest && l.ticks === NOTE_TICKS[r])),
        ...(rule.marks ?? []).map((m) => marksOf(t).has(m)),
      ];
      expect(holds, t.id).toContain(true);
    }
  });
});
