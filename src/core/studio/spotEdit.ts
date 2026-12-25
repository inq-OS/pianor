/**
 * What stands on a step's staff follows its notes while the teacher edits them (core_17 rule 11, ft_1_43 rule 7): the
 * spotlight on some of the notes, and the strokes of a kept drawing. Pure: no DOM.
 */
import { strikesOf } from '../lessons/strikes';
import type { Block, KeptStroke, LessonSource } from '../lessons/source';
import { removeBlock, setBlock } from './edit';
import { notesBefore, type StaffBlock } from './staffEdit';

export type Spotlight = Extract<Block, { type: 'spotlight' }>;

/** A run of places after the row changed; `before` gives each thing in it its old place. Undefined when all of the run is gone. */
function movedSpan([from, to]: readonly [number, number], before: readonly (number | null)[]): [number, number] | undefined {
  const now = before.flatMap((was, i) => (was !== null && was >= from && was <= to ? [i] : []));
  return now.length === 0 ? undefined : [now[0]!, now.at(-1)!];
}

/** For each strike of `before`, its place among the strikes of `after`; null when all its notes are gone. */
function strikesNow(before: StaffBlock, after: StaffBlock, notes: readonly (number | null)[]): (number | null)[] {
  const now = strikesOf(after.notes.length, after.chords);
  return strikesOf(before.notes.length, before.chords).map((places) => {
    const at = now.findIndex((strike) => strike.some((i) => notes[i] != null && places.includes(notes[i])));
    return at < 0 ? null : at;
  });
}

/** A light or a drawing of the step once its staff `before` is `after` (null: taken out); null when nothing is left of it, any other block as it is. */
export function followStaff(block: Block, before: StaffBlock, after: StaffBlock | null): Block | null {
  const notes = after ? notesBefore(before, after) : [];
  if (block.type === 'spotlight' && block.on === 'staff' && block.span) {
    const { span, ...held } = block, moved = movedSpan(span, notes);
    return moved?.[0] === span[0] && moved[1] === span[1] ? block : moved ? { ...held, span: moved } : held;
  }
  if (block.type !== 'drawing') return block;
  const strikes = after ? strikesNow(before, after, notes) : [];
  const strokes = block.strokes.flatMap((stroke): KeptStroke[] => {
    const was = stroke.at ?? 0;
    if (stroke.on !== 'staff') return [stroke];
    const now = strikes[was] ?? null;
    if (now === null) return [];
    return now === was ? [stroke] : [{ ...stroke, at: now, points: stroke.points.map(([x, y]): [number, number] => [x + now - was, y]) }];
  });
  return strokes.length === 0 ? null : strokes.every((s, n) => s === block.strokes[n]) && strokes.length === block.strokes.length ? block : { ...block, strokes };
}

const withFollowed = (lesson: LessonSource, at: number, before: StaffBlock, after: StaffBlock | null): LessonSource =>
  ({ ...lesson, steps: lesson.steps.map((step, n) => (n !== at ? step : { ...step, blocks: step.blocks.flatMap((b) => followStaff(b, before, after) ?? []) })) });

/** The lesson with staff `i` of step `at` as `block`, the step's light and drawing following the notes. */
export function setStaff(lesson: LessonSource, at: number, i: number, block: StaffBlock): LessonSource {
  const before = lesson.steps[at]?.blocks[i], made = setBlock(lesson, at, i, block);
  return before?.type === 'staff' && before !== block ? withFollowed(made, at, before, block) : made;
}

/** Block `i` of step `at` taken out; with a staff goes what is drawn on it, and the light is on no note of it any more. */
export function takeOut(lesson: LessonSource, at: number, i: number): LessonSource {
  const before = lesson.steps[at]?.blocks[i], made = removeBlock(lesson, at, i);
  return before?.type === 'staff' ? withFollowed(made, at, before, null) : made;
}

/** The light a step begins with: its staff, or its keys where it has no staff. */
export const newSpot = (blocks: readonly Block[]): Spotlight => ({ type: 'spotlight', on: blocks.some((b) => b.type === 'staff') ? 'staff' : 'keys' });

/** The light on the staff or on the keys, all of it. */
export function spotOn(spot: Spotlight, on: Spotlight['on']): Spotlight {
  const held = { ...spot, on };
  delete held.span;
  return held;
}
