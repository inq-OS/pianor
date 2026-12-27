/**
 * The example of one level of a concept ladder as a chart, for the player's card to show and play (ft_0_10.AC19): what
 * comes next on a ladder, with the notes the student knows already told from the level's new thing. Pure.
 */
import type { Chart } from '../chart/index.ts';
import { clefsOf } from '../chart/clefs.ts';
import { noteName } from '../chart/pitch.ts';
import { ladderExample, thingsByPlace, thingsOf, type Ladder, type LadderRow } from '../concepts/index.ts';
import { compilePiece } from './compile.ts';

export interface LevelExample {
  readonly level: number;
  readonly chart: Chart;
  /** The notes (index into `chart.notes`) that are not the level's new thing: all where it is a rest, none where the whole example is new or hearing is asked. */
  readonly known: readonly number[];
}

/** The level a row shows: the next one, or the last once the ladder is climbed. */
export const levelAhead = (row: Pick<LadderRow, 'reached' | 'top'>): number => Math.min(row.reached + 1, row.top);

/** The example of level `level` of `ladder`, `ladders` holding the branches it grows from. */
export function levelExample(ladder: Ladder, level: number, ladders: readonly Ladder[]): LevelExample {
  const { abc, hands } = ladderExample(ladder, level, ladders);
  const { chart, diagnostics } = compilePiece({ abc, meta: JSON.stringify({ id: 'example', title: 'Example', level: 1, status: 'draft', hands, phrases: [], source: 'made', license: 'NaN', generator: { kind: 'manual' } }) });
  if (!chart) throw new Error(`the example of ${ladder.id} ${level} does not compile: ${diagnostics.map((d) => d.message).join('; ')}`);
  return { level, chart, known: knownNotes(chart, ladder, level) };
}

/** The steps, the hands and two staves at once need no mark: their example is the new thing from end to end. */
function knownNotes(chart: Chart, ladder: Ladder, level: number): number[] {
  const { rule } = ladder.levels.find((l) => l.level === level)!;
  const things = new Set(thingsOf(rule));
  if (rule.kind === 'reading' && rule.notes) {
    const clefOf = clefsOf(chart);
    return chart.notes.flatMap((n, i) => (things.has(`${clefOf(n.track, n.tick)} ${noteName(n.spelling)}`) ? [] : [i]));
  }
  if (rule.kind !== 'values') return [];
  const { notes } = thingsByPlace(chart, 'values');
  return chart.notes.flatMap((_, i) => (notes.get(i)?.some((thing) => things.has(thing)) ? [] : [i]));
}
