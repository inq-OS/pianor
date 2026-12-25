/**
 * A step played on several roots (core_17 rule 11): written once and given a list of roots, it is asked once for each, and the
 * steps that move with it (an example, then its question) go round together: C major, C minor, then G major, G minor. A root is
 * how many half steps the notes stand from how they are written; letters, signs, the key signature and the finger marks follow.
 * The step with the medal and generated questions never move. Pure: no DOM, no engine.
 */
import { diatonicIndex, isBlackKey, midiToSpelling, noteName, spellingToMidi, type Spelling } from '../chart/pitch';
import { spellingsOf } from './lesson';
import { KEY_RANGE } from './parts';
import type { Block, KeptStroke, LessonSource, LessonStep } from './source';

/** Steps that go round the same roots: their first and last place in the lesson. */
export interface RootGroup {
  first: number;
  last: number;
  roots: readonly number[];
}

const taskCount = (step: LessonStep) => step.blocks.some((b) => b.type === 'task' && b.count !== undefined);

/** The groups of a lesson, in its order; one ends before the step with the medal, whose first tries are counted once. */
export function rootGroups({ steps }: Pick<LessonSource, 'steps'>): RootGroup[] {
  const medal = steps.map(taskCount).lastIndexOf(true);
  return steps.flatMap(({ roots }, first): RootGroup[] => {
    if (!roots || first === medal) return [];
    let last = first;
    while (steps[last + 1]?.withRoot && !steps[last + 1]!.roots && last + 1 !== medal) last++;
    return [{ first, last, roots }];
  });
}

/** The notes a block holds, on its staff or its keys; none for words. */
function notesOf(block: Block): readonly number[] {
  switch (block.type) {
    case 'staff': case 'keys': case 'sound': return block.notes;
    case 'fingers': return block.marks.map((m) => m.midi);
    case 'task': return [...(block.ask?.notes ?? []), ...(block.pick?.options.flatMap((o) => o.notes ?? []) ?? [])];
    default: return [];
  }
}

/** The root as it fits the keyboard: an octave lower or higher where the notes of its steps would leave it, or null where neither fits. */
function fitted(steps: readonly LessonStep[], by: number): number | null {
  const notes = steps.flatMap((s) => s.blocks.flatMap(notesOf));
  return [by, by - 12, by + 12].find((to) => notes.every((n) => n + to >= KEY_RANGE.low && n + to <= KEY_RANGE.high)) ?? null;
}

const LETTERS = 'CDEFGAB';
/** A note `by` half steps and `letters` letters on; null where that takes more than a double sign. */
function movedNote(note: Spelling, by: number, letters: number): Spelling | null {
  const at = diatonicIndex(note) + letters, natural: Spelling = { step: LETTERS[((at % 7) + 7) % 7] as Spelling['step'], alter: 0, octave: Math.floor(at / 7) };
  const alter = spellingToMidi(note) + by - spellingToMidi(natural);
  return Math.abs(alter) > 2 ? null : { ...natural, alter };
}
/** How many sharps more (flats fewer) the key signature has after such a move. */
const signsMore = (by: number, letters: number) => 7 * by - 12 * letters;

/** The letters that move the notes with the fewest signs, in the key signatures and on the notes. */
function lettersFor(notes: readonly Spelling[], fifths: readonly number[], by: number): number | null {
  const near = Math.round((by * 7) / 12);
  const cost = (letters: number) => {
    const signs = fifths.map((f) => f + signsMore(by, letters)), moved = notes.map((n) => movedNote(n, by, letters));
    return signs.some((f) => Math.abs(f) > 7) || moved.includes(null) ? Infinity : signs.reduce((sum, f) => sum + Math.abs(f), 0) + moved.reduce((sum, n) => sum + n!.alter ** 2, 0);
  };
  const [best] = [near, near + 1, near - 1].sort((a, b) => cost(a) - cost(b));
  return cost(best!) === Infinity ? null : best!;
}

type StaffBlock = Extract<Block, { type: 'staff' }>;
function movedStaff(block: StaffBlock, by: number): StaffBlock {
  const written = spellingsOf(block.notes, block.names) ?? block.notes.map((midi) => midiToSpelling(midi));
  const signed = [...(block.fifths === undefined ? [] : [block.fifths]), ...(block.change ? [block.change[1]] : [])];
  const letters = lettersFor(written, signed, by), notes = block.notes.map((n) => n + by);
  if (letters === null) {
    const plain = { ...block, notes };
    delete plain.names;
    return plain;
  }
  const more = signsMore(by, letters);
  return {
    ...block, notes, names: written.map((n) => noteName(movedNote(n, by, letters)!)).join(' '),
    ...(block.fifths === undefined ? {} : { fifths: block.fifths + more }), ...(block.change ? { change: [block.change[0], block.change[1] + more] } : {}),
  };
}

/** A drawing follows the notes or the keys it stands by, by letters. */
const movedStrokes = (strokes: readonly KeptStroke[], letters: number): KeptStroke[] =>
  strokes.map((s) => (s.on === 'page' ? s : { ...s, points: s.points.map(([x, y]): [number, number] => (s.on === 'keys' ? [x + letters, y] : [x, y - letters / 2])) }));

function movedBlock(block: Block, by: number): Block {
  const up = (notes: readonly number[]) => notes.map((n) => n + by);
  switch (block.type) {
    case 'staff': return movedStaff(block, by);
    case 'keys': case 'sound': return { ...block, notes: up(block.notes) };
    // a slot is along a white or a black key: a mark on another kind of key takes that key's own
    case 'fingers': return { ...block, marks: block.marks.map(({ slot, ...mark }) => ({ ...mark, midi: mark.midi + by, ...(slot !== undefined && isBlackKey(mark.midi) === isBlackKey(mark.midi + by) ? { slot } : {}) })) };
    case 'task': return {
      ...block, ...(block.ask ? { ask: { ...block.ask, notes: up(block.ask.notes) } } : {}),
      ...(block.pick ? { pick: { ...block.pick, options: block.pick.options.map((o) => (o.notes ? { ...o, notes: up(o.notes) } : o)) } } : {}),
    };
    case 'spotlight': return block.on === 'keys' && block.span ? { ...block, span: [block.span[0] + by, block.span[1] + by] } : block;
    case 'drawing': return { ...block, strokes: movedStrokes(block.strokes, Math.round((by * 7) / 12)) };
    default: return block;
  }
}

/** How far the steps of `group` stand on its root `round` from how they are written; 0 where that root does not fit the keyboard. */
const movedBy = (lesson: Pick<LessonSource, 'steps'>, group: RootGroup, round: number): number => fitted(lesson.steps.slice(group.first, group.last + 1), group.roots[round] ?? 0) ?? 0;

/** Whether the notes of step `first` to `last` fit the keyboard `by` half steps away, there or an octave off. */
export const rootFits = (lesson: Pick<LessonSource, 'steps'>, first: number, last: number, by: number): boolean => fitted(lesson.steps.slice(first, last + 1), by) !== null;

/** Strokes drawn while `group` was on its root `round`, as they stand on the steps as written. */
export const strokesAsWritten = (lesson: Pick<LessonSource, 'steps'>, group: RootGroup, round: number, strokes: readonly KeptStroke[]): KeptStroke[] =>
  movedStrokes(strokes, 0 - Math.round((movedBy(lesson, group, round) * 7) / 12));

/** The lesson with the steps of `group` on its root `round` (counted from 0); as written where that root does not fit the keyboard. */
export function onRoot(lesson: LessonSource, group: RootGroup, round: number): LessonSource {
  const by = movedBy(lesson, group, round);
  if (by === 0) return lesson;
  return { ...lesson, steps: lesson.steps.map((s, i) => (i < group.first || i > group.last ? s : { ...s, blocks: s.blocks.map((b) => movedBlock(b, by)) })) };
}

/** The root a step is written on, for the names of the others: the lowest note struck first in it, or null when it holds no notes. */
export function writtenRoot(step: LessonStep): number | null {
  for (const block of step.blocks) {
    const notes = notesOf(block);
    if (notes.length === 0) continue;
    const together = block.type === 'keys' || block.type === 'fingers' ? notes.length : (block.type === 'staff' ? block.chords?.[0] : block.type === 'task' ? block.ask?.chords?.[0] : undefined) ?? 1;
    return Math.min(...notes.slice(0, together));
  }
  return null;
}
