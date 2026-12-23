/**
 * The generator's content as the game ships it (ft_1_69): the ladders, the level table, the styles, the template repository
 * and the books' loads, read once, for the workbench's draws and First sight's passages (ft_1_49). The runs of eight notes to avoid come from the page's pieces.
 */
import levelsJson from '../../content/curriculum/levels.json';
import stylesJson from '../../content/pieces/styles.json';
import cellsJson from '../../content/templates/rhythm-cells.json';
import handCellsJson from '../../content/templates/rhythm-cells-by-hand.json';
import figuresJson from '../../content/templates/figures.json';
import beatJson from '../../content/templates/beat-figures.json';
import styleFiguresJson from '../../content/templates/style-figures.json';
import formsJson from '../../content/templates/forms.json';
import cadencesJson from '../../content/templates/cadences.json';
import foundJson from '../../content/bank/found-loads.json';
import tonalJson from '../../content/bank/tonal-model.json';
import { levelsFileSchema } from '../core/chart';
import type { Ladder } from '../core/concepts';
import type { GateContent } from '../core/variation';
import { parseStyleList } from '../core/properties/styles';
import { parseFoundLoads, parseTemplates, parseTonalModel, type MakingRepository, type PoolContext } from '../core/templates';
import { parseVoicePack, type Voices } from '../core/voices';
import { EAR_LADDER, HANDS_LADDER, INTERVALS_LADDER, READING_LADDERS, VALUES_LADDER } from './profile/ladders';

const voiceFiles = import.meta.glob<unknown>('../../content/voices/*.json', { eager: true, import: 'default' });

/** Every concept ladder the game ships: the knobs read the made ones from them. */
export const GENERATOR_LADDERS: readonly Ladder[] = [...READING_LADDERS, VALUES_LADDER, INTERVALS_LADDER, EAR_LADDER, HANDS_LADDER];

/** What the variation engine's gate reads (core_19 rule 2). */
export const gateContent = (): GateContent => ({ ladders: GENERATOR_LADDERS, levels: levelsFileSchema.parse(levelsJson).levels, styles: parseStyleList(stylesJson) });

/** The characters' voices the game ships (ft_1_70), by id; one that cannot be read is left out, so its character draws as the books do. */
export const SHIPPED_VOICES: Voices = new Map(Object.values(voiceFiles).flatMap((json) => {
  try {
    const pack = parseVoicePack(json);
    return [[pack.id, pack] as const];
  } catch {
    return [];
  }
}));

/** The context of a draw, without the runs to avoid (the page's pieces give them). */
export function generatorContext(avoid?: ReadonlySet<string>): PoolContext {
  const read = (json: unknown) => parseTemplates(json).templates;
  const repo = {
    cells: read(cellsJson), handCells: read(handCellsJson), figures: read(figuresJson), beatFigures: read(beatJson),
    styleFigures: read(styleFiguresJson), forms: read(formsJson), cadences: read(cadencesJson),
  } as unknown as MakingRepository;
  const found = parseFoundLoads(foundJson);
  const tonal = parseTonalModel(tonalJson);
  return {
    ...gateContent(), repo,
    ...(avoid ? { avoid } : {}), ...(found.ok ? { found: found.found } : {}), ...(tonal.ok ? { tonal: tonal.model } : {}),
  };
}
