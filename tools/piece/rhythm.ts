import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Chart } from '../../src/core/chart';
import { compilePiece } from '../../src/core/piece/compile';
import { rhythmBars, type RhythmBar } from '../../src/core/rhythm';
import { parseTemplates, type HandCell, type RhythmCell } from '../../src/core/templates';
import { listPieceFolders } from './folder';
import { loadLadders } from './ladders';

const CONTENT = join(import.meta.dirname, '../../content');

/** The bars the game ships to the rhythm trainer (ft_1_78), as `RhythmScene` puts them together. */
export function loadRhythmBars(): RhythmBar[] {
  const cells = ['rhythm-cells', 'rhythm-cells-by-hand'].flatMap((name) => parseTemplates(JSON.parse(readFileSync(join(CONTENT, `templates/${name}.json`), 'utf-8'))).templates as (RhythmCell | HandCell)[]);
  return rhythmBars(cells, loadLadders(join(CONTENT, 'ladders')).find((l) => l.id === 'values')!);
}

/** The charts of the pieces the game ships. */
export function loadPieceCharts(): Chart[] {
  const dir = join(CONTENT, 'pieces'), read = (folder: string, file: string) => readFileSync(join(dir, folder, file), 'utf-8');
  return listPieceFolders(dir).flatMap((folder) => compilePiece({ abc: read(folder, 'piece.abc'), meta: read(folder, 'piece.meta.json') }).chart ?? []);
}
