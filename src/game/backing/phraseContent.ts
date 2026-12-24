import cellsJson from '../../../content/templates/rhythm-cells.json';
import tonalJson from '../../../content/bank/tonal-model.json';
import type { PhraseContent } from '../../core/backing/phrase';
import type { TakeGrid } from '../../core/editor/recordTake';
import { levelsByThing } from '../../core/concepts';
import { DEFAULT_COMPANY, fitsLevels, parseTemplates, parseTonalModel, thingsOfFigure, type RhythmCell } from '../../core/templates';
import { INTERVALS_LADDER, VALUES_LADDER } from '../profile/ladders';

/** `AX-3 provisional:` every student hears and sees at least the lengths and rests of a quarter and more: they listen to these bars before they answer. */
const VALUES_LEAST = levelsByThing(VALUES_LADDER).get('rest whole')!;
const OCTAVE = 7;

/**
 * What the game makes its bars of when it trades with a student (ft_1_81 slice 2): the rhythms and moves the student reads,
 * by their levels, and at least a beginner's; a meter that needs shorter notes than that (6/8) brings its own.
 */
export function phraseContent(levels: Readonly<Record<string, number>>, meter: { num: number; den: number }): { content: PhraseContent; grid: TakeGrid } {
  const values = Math.max(levels[VALUES_LADDER.id] ?? 0, VALUES_LEAST);
  const intervals = Math.max(levels[INTERVALS_LADDER.id] ?? 0, DEFAULT_COMPANY[INTERVALS_LADDER.id]!);
  const cells = parseTemplates(cellsJson).templates as RhythmCell[];
  const tonal = parseTonalModel(tonalJson);
  if (!tonal.ok) throw new Error(tonal.error);
  const known = cells.filter((c) => fitsLevels(c, [VALUES_LADDER], { [VALUES_LADDER.id]: values }));
  const inMeter = (c: RhythmCell) => c.meter.num === meter.num && c.meter.den === meter.den;
  const moves = levelsByThing(INTERVALS_LADDER);
  const reads = (letters: number) => moves.get(thingsOfFigure([0, letters])[0]!)! <= intervals;
  return {
    content: { cells: known.some(inMeter) ? known : cells, moves: tonal.model.counts, widest: Math.max(...Array.from({ length: OCTAVE }, (_, i) => i + 1).filter(reads)) },
    grid: values >= levelsByThing(VALUES_LADDER).get('note sixteenth')! ? 'sixteenth' : 'eighth',
  };
}
