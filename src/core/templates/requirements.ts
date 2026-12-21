/**
 * What a template states (d358, program-difficulty 4.6 item 3, core_21 rule 26): the things its shape adds, named by the
 * ladders' finder keys ("note eighth", "triplet", "interval 2"), so its demand on each ladder follows from the ladders and a
 * template is drawn only where the levels asked hold everything it adds. The shape decides the things; the content file states
 * them and a check holds the two equal, so a template cannot claim less than it writes.
 */
import { PPQ, noteLengthOf } from '../chart/time.ts';
import { levelsByThing, type Ladder } from '../concepts/index.ts';
import type { Figure, HandCell, RhythmCell, StyleFigure } from './schema.ts';

type Cell = RhythmCell | HandCell;
type Length = Cell['lengths'][number];

/** The widest step a ladder names (the intervals ladder's top, two octaves); a wider one is "interval wider". */
const WIDEST_STEP = 14;

/** An eighth of a triplet: three in the time of a quarter (core_21 rule 16). */
export const TRIPLET_EIGHTH = PPQ / 3;

/** The pulse of a meter in ticks: a dotted quarter in 6/8, 9/8 and 12/8, else the beat. */
export const pulseOf = (meter: { num: number; den: number }) => (meter.den === 8 && meter.num % 3 === 0 ? 720 : 1920 / meter.den);

/** How long the lengths tied on after length `i` last. */
export function tiedOn(lengths: readonly Length[], i: number): number {
  let sum = 0;
  for (let j = i; lengths[j]?.tie && j + 1 < lengths.length; j++) sum += lengths[j + 1]!.ticks;
  return sum;
}

/** The values ladder's marks a cell writes: a tie, a note off the pulse held past the next, a triplet. */
export function marksOf(cell: Pick<Cell, 'meter' | 'lengths'>): Set<string> {
  const marks = new Set<string>();
  const pulse = pulseOf(cell.meter);
  let at = 0;
  cell.lengths.forEach((l, i) => {
    if (l.tie) marks.add('tie');
    if (l.ticks === TRIPLET_EIGHTH) marks.add('triplet');
    // a tied note sounds on through the next length
    const end = at + l.ticks + (cell.lengths[i - 1]?.tie ? 0 : tiedOn(cell.lengths, i));
    if (!l.rest && !cell.lengths[i - 1]?.tie && at % pulse !== 0 && Math.floor(at / pulse) < Math.floor((end - 1) / pulse)) marks.add('syncopation');
    at += l.ticks;
  });
  return marks;
}

const lengthName = (ticks: number) => noteLengthOf(ticks) ?? `of ${ticks} ticks`;

/** The values a rhythm cell adds, as the values finder names them: each length, a bar's rest as "rest whole", its marks. */
export function thingsOfCell(cell: Pick<Cell, 'meter' | 'lengths'>): string[] {
  const things = new Set<string>();
  for (const l of cell.lengths) {
    if (l.ticks === TRIPLET_EIGHTH) things.add('triplet');
    else if (l.rest) things.add(cell.lengths.length === 1 ? 'rest whole' : `rest ${lengthName(l.ticks)}`);
    else things.add(`note ${lengthName(l.ticks)}`);
  }
  for (const mark of marksOf(cell)) things.add(mark);
  return [...things].sort();
}

/** The steps a figure adds, as the intervals finder names them: the distance on the staff between each two notes in turn. */
export function thingsOfFigure(steps: readonly number[]): string[] {
  const things = new Set<string>();
  for (let i = 1; i < steps.length; i++) {
    const d = Math.abs(steps[i]! - steps[i - 1]!);
    things.add(d > WIDEST_STEP ? 'interval wider' : `interval ${d}`);
  }
  return [...things].sort();
}

/** A template whose shape adds ladder things: a rhythm cell, a figure, a style's figure. */
export type StatingTemplate = Cell | Figure | StyleFigure;

/** The things a template's shape adds. */
export function shapeThings(template: StatingTemplate): string[] {
  return 'lengths' in template ? thingsOfCell(template) : thingsOfFigure(template.steps);
}

/** What a template states it adds: its content's `adds`, else what its shape adds. */
export function statedThings(template: StatingTemplate): readonly string[] {
  return template.adds ?? shapeThings(template);
}

/**
 * A template's stated demand on each ladder that holds one of its things: the level that adds its highest thing there. A
 * thing no level holds is beyond the ladder (`Infinity`), so the template is never drawn below its top.
 */
export function statedDemand(template: StatingTemplate, ladders: readonly Ladder[]): Record<string, number> {
  const demand: Record<string, number> = {};
  for (const ladder of ladders) {
    const levels = thingLevels(ladder);
    for (const thing of statedThings(template)) {
      if (!belongs(ladder.kind, thing)) continue;
      demand[ladder.id] = Math.max(demand[ladder.id] ?? 0, levels.get(thing) ?? Infinity);
    }
  }
  return demand;
}

/** Whether the levels asked hold everything a template states (its requirement): its demand at or below each level. */
export function fitsLevels(template: StatingTemplate, ladders: readonly Ladder[], levels: Readonly<Record<string, number>>): boolean {
  return Object.entries(statedDemand(template, ladders)).every(([ladder, level]) => level <= (levels[ladder] ?? 0));
}

const known = new WeakMap<Ladder, Map<string, number>>();
/** `levelsByThing`, read once per ladder: the generator asks it on every draw. */
function thingLevels(ladder: Ladder): Map<string, number> {
  let levels = known.get(ladder);
  if (!levels) known.set(ladder, (levels = levelsByThing(ladder)));
  return levels;
}

const belongs = (kind: Ladder['kind'], thing: string) =>
  kind === 'intervals' ? thing.startsWith('interval ') : kind === 'values' ? !thing.startsWith('interval ') : false;
