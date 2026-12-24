/**
 * The marks the teacher puts on a lesson's staff (ft_1_44 rule 7): of all the marks a lesson knows, the ones that are true of the
 * notes chosen are offered, so a false one is never put. A mark goes from one note to another, over a chord's notes, or on one note.
 * Pure: no DOM.
 */
import { standingMarks, type LessonMark } from '../lessons/lesson';
import { MARK_KINDS } from '../lessons/parts';
import { strikesOf } from '../lessons/strikes';
import type { StaffBlock } from './staffEdit';

/** The notes a mark would be put on, first and last. */
export interface MarkSpan { from: number; to: number }

const same = (a: LessonMark, b: LessonMark): boolean => a.kind === b.kind && a.from === b.from && a.to === b.to;

/** The notes marked from the chosen `note`: up to `upTo` where the teacher said so, else its whole chord, else the next note. */
export function markSpan(block: StaffBlock, note: number, upTo: number | null): MarkSpan {
  const chord = strikesOf(block.notes.length, block.chords).find((strike) => strike.includes(note)) ?? [note];
  const from = chord[0]!, to = chord.length > 1 ? chord.at(-1)! : Math.min(note + 1, block.notes.length - 1);
  return upTo === null ? { from, to } : { from: upTo < from ? upTo : from, to: Math.max(upTo, from) };
}

/** Every mark that is true of the notes of `span`, in the order the lessons bring them. */
export const fittingMarks = (block: StaffBlock, span: MarkSpan): LessonMark[] => standingMarks({ ...block, marks: MARK_KINDS.map((kind) => ({ ...span, kind })) });

export const hasMark = (block: StaffBlock, mark: LessonMark): boolean => block.marks.some((held) => same(held, mark));

/** `mark` put on the staff, or taken off where it is; the marks stay in the order of their notes, as their labels are placed. */
export function toggleMark(block: StaffBlock, mark: LessonMark): StaffBlock {
  const marks = hasMark(block, mark) ? block.marks.filter((held) => !same(held, mark)) : [...block.marks, mark];
  return { ...block, marks: [...marks].sort((a, b) => a.from - b.from || a.to - b.to) };
}
