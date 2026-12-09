// Every file in content/templates reads and keeps the repository rules (core_21.AC1), and every template is found where
// it says it was read (core_21.AC3): a template enters only with places in real music. After a piece changes, rerun
// `npx tsx tools/analysis/template-mine-cli.ts`.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { barShapes, parseTemplates, templateProblems } from '../../src/core/templates';
import { loadLevelsFile } from '../../tools/piece/levels';
import { checkPieceFolder } from '../../tools/piece/folder';

const root = join(import.meta.dirname, '../..');
const folder = join(root, 'content/templates');
const files = readdirSync(folder).filter((name) => name.endsWith('.json')).map((name) => ({ name, file: parseTemplates(JSON.parse(readFileSync(join(folder, name), 'utf8'))) }));
const { levels } = loadLevelsFile(join(root, 'content/curriculum/levels.json'));
const shapes = new Map<string, ReturnType<typeof barShapes>>();
const shapesOf = (piece: string) => {
  if (!shapes.has(piece)) shapes.set(piece, barShapes(checkPieceFolder(join(root, 'content/pieces'), piece, levels).compiled!.chart!));
  return shapes.get(piece)!;
};

describe('the template repository in content/templates', () => {
  it('core_21.AC1 holds the rhythm cells and the figures, each file named for its kind', () => {
    expect(files.map((f) => f.name).sort()).toEqual(['figures.json', 'rhythm-cells.json']);
    for (const { name, file } of files) expect(name).toBe(`${file.kind}.json`);
  });

  it.each(files)('core_21.AC1 $name keeps the repository rules', ({ file }) => {
    expect(templateProblems(file)).toEqual([]);
  });

  it.each(files)('core_21.AC3 every template in $name is found at each place it names', ({ file }) => {
    for (const t of file.templates) {
      for (const p of t.from.places) {
        const found = shapesOf(p.piece).filter((s) => s.bar === p.bar).map((s) => ('steps' in t ? s.figure : s.cell));
        expect(found, `${t.id} at ${p.piece} bar ${p.bar}`).toContain(t.id);
      }
    }
  });
});
