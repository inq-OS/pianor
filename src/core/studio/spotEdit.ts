/**
 * What stands on a step's staff follows its notes while the teacher edits them (core_17 rule 11, ft_1_43 rule 7): the
 * spotlight on some of the notes, and the strokes of a kept drawing. Pure: no DOM.
 */
import { strikesOf } from '../lessons/strikes';
import type { Block, KeptStroke, LessonSource } from '../lessons/source';
import { setBlock } from './edit';
import type { StaffBlock } from './staffEdit';

export type Spotlight = Extract<Block, { type: 'spotlight' }>;

/** Where a row changed and by how many: `by` put in at `at`, or (below 0) taken out from there. */
interface Shift { at: number; by: number }

function shiftOf(before: readonly string[], after: readonly string[]): Shift {
  let at = 0;
  while (at < before.length && at < after.length && before[at] === after[at]) at++;
  return { at: Math.min(at, before.length, after.length), by: after.length - before.length };
}

/** A span of a row's places after the row changed; undefined when all of it was taken out. */
export function movedSpan([from, to]: readonly [number, number], { at, by }: Shift): [number, number] | undefined {
  if (by >= 0) return [from >= at ? from + by : from, to >= at ? to + by : to];
  const start = from < at ? from : Math.max(at, from + by), end = to < at ? to : Math.max(at - 1, to + by);
  return end < start ? undefined : [start, end];
}

const strikeNames = (block: StaffBlock) => strikesOf(block.notes.length, block.chords).map((places) => places.map((i) => block.notes[i]).sort().join('+'));

/** A stroke by a staff after its strikes changed: from the changed place on it goes along; null when the strike it was drawn by is gone. */
function movedStroke(stroke: KeptStroke, { at, by }: Shift): KeptStroke | null {
  const by0 = stroke.at ?? 0;
  if (stroke.on !== 'staff' || by === 0 || by0 < at) return stroke;
  if (by < 0 && by0 < at - by) return null;
  return { ...stroke, at: by0 + by, points: stroke.points.map(([x, y]): [number, number] => [x + by, y]) };
}

/** The lesson with staff `i` of step `at` as `block`, the step's light and drawing following the notes. */
export function setStaff(lesson: LessonSource, at: number, i: number, block: StaffBlock): LessonSource {
  const before = lesson.steps[at]?.blocks[i], made = setBlock(lesson, at, i, block);
  if (before?.type !== 'staff') return made;
  const notes = shiftOf(before.notes.map(String), block.notes.map(String)), strikes = shiftOf(strikeNames(before), strikeNames(block));
  if (notes.by === 0 && strikes.by === 0) return made;
  return { ...made, steps: made.steps.map((step, n) => (n !== at ? step : { ...step, blocks: step.blocks.flatMap((b): Block[] => {
    if (b.type === 'spotlight' && b.on === 'staff' && b.span) {
      const { span, ...held } = b, moved = movedSpan(span, notes);
      return [moved ? { ...held, span: moved } : held];
    }
    if (b.type !== 'drawing') return [b];
    const strokes = b.strokes.flatMap((s) => movedStroke(s, strikes) ?? []);
    return strokes.length > 0 ? [{ ...b, strokes }] : [];
  }) })) };
}

/** The light a step begins with: its staff, or its keys where it has no staff. */
export const newSpot = (blocks: readonly Block[]): Spotlight => ({ type: 'spotlight', on: blocks.some((b) => b.type === 'staff') ? 'staff' : 'keys' });

/** The light on the staff or on the keys, all of it. */
export function spotOn(spot: Spotlight, on: Spotlight['on']): Spotlight {
  const held = { ...spot, on };
  delete held.span;
  return held;
}
