/**
 * The generator's content as the game ships it (ft_1_69): the ladders, the level table, the styles, the template repository
 * and the books' loads, read once, for the workbench's draws. The runs of eight notes to avoid come from the page's pieces.
 */
import levelsJson from '../../../content/curriculum/levels.json';
import stylesJson from '../../../content/pieces/styles.json';
import readingJson from '../../../content/ladders/reading.json';
import valuesJson from '../../../content/ladders/values.json';
import intervalsJson from '../../../content/ladders/intervals.json';
import earJson from '../../../content/ladders/ear.json';
import handsJson from '../../../content/ladders/hands.json';
import cellsJson from '../../../content/templates/rhythm-cells.json';
import handCellsJson from '../../../content/templates/rhythm-cells-by-hand.json';
import figuresJson from '../../../content/templates/figures.json';
import beatJson from '../../../content/templates/beat-figures.json';
import styleFiguresJson from '../../../content/templates/style-figures.json';
import formsJson from '../../../content/templates/forms.json';
import cadencesJson from '../../../content/templates/cadences.json';
import foundJson from '../../../content/bank/found-loads.json';
import tonalJson from '../../../content/bank/tonal-model.json';
import { levelsFileSchema } from '../../core/chart';
import { parseLadder, type Ladder } from '../../core/concepts';
import { parseStyleList } from '../../core/properties/styles';
import { parseFoundLoads, parseTemplates, parseTonalModel, type MakingRepository, type PoolContext } from '../../core/templates';

/** Every concept ladder the game ships: the knobs read the made ones from them. */
export const BENCH_LADDERS: readonly Ladder[] = [readingJson, valuesJson, intervalsJson, earJson, handsJson].map(parseLadder);

/** The context of a draw, without the runs to avoid (the page's pieces give them). */
export function benchContext(avoid?: ReadonlySet<string>): PoolContext {
  const read = (json: unknown) => parseTemplates(json).templates;
  const repo = {
    cells: read(cellsJson), handCells: read(handCellsJson), figures: read(figuresJson), beatFigures: read(beatJson),
    styleFigures: read(styleFiguresJson), forms: read(formsJson), cadences: read(cadencesJson),
  } as unknown as MakingRepository;
  const found = parseFoundLoads(foundJson);
  const tonal = parseTonalModel(tonalJson);
  return {
    ladders: BENCH_LADDERS, repo, levels: levelsFileSchema.parse(levelsJson).levels, styles: parseStyleList(stylesJson),
    ...(avoid ? { avoid } : {}), ...(found.ok ? { found: found.found } : {}), ...(tonal.ok ? { tonal: tonal.model } : {}),
  };
}
