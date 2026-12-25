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

/** The notes marked from the chosen `note`: up to `upTo` where the teacher said so (the note itself, that note alone), else its whole chord, else the next note. */
export function markSpan(block: StaffBlock, note: number, upTo: number | null): MarkSpan {
  if (upTo !== null) return { from: note, to: Math.min(Math.max(upTo, note), block.notes.length - 1) };
  const chord = chordOf(block, note);
  return chord ?? { from: note, to: Math.min(note + 1, block.notes.length - 1) };
}

/** The notes struck together with `note`, first and last; null for a note struck alone. */
export function chordOf(block: StaffBlock, note: number): MarkSpan | null {
  const strike = strikesOf(block.notes.length, block.chords).find((places) => places.includes(note)) ?? [];
  return strike.length > 1 ? { from: strike[0]!, to: strike.at(-1)! } : null;
}

/** What a mark says without its count of half steps, for a small button; a mark that is only its half steps (an augmented second) keeps them. */
export const withoutSteps = (text: string): string => text.replace(/(?<=[\p{L}\d]):?(?: ½)+$/u, '');

/** Every mark that is true of the notes of `span`, in the order the lessons bring them. */
export const fittingMarks = (block: StaffBlock, span: MarkSpan): LessonMark[] => standingMarks({ ...block, marks: MARK_KINDS.map((kind) => ({ ...span, kind })) });

export const hasMark = (block: StaffBlock, mark: LessonMark): boolean => block.marks.some((held) => same(held, mark));

/** `mark` put on the staff, or taken off where it is; the marks stay in the order of their notes, as their labels are placed. */
export function toggleMark(block: StaffBlock, mark: LessonMark): StaffBlock {
  const marks = hasMark(block, mark) ? block.marks.filter((held) => !same(held, mark)) : [...block.marks, mark];
  return { ...block, marks: [...marks].sort((a, b) => a.from - b.from || a.to - b.to) };
}
