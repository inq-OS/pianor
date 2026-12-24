/**
 * What the teacher asks of First sight (ft_1_49 rule 13): a focus and a number of passages a day, kept in the player's
 * curriculum. It opens the trainer at that focus and counts the day's passages; it locks nothing (d305), a student may
 * read anything else as well. `AX-3 provisional:` a setting of the player and no node of a plan, since it comes back every
 * day and a plan's node is done once. Pure.
 */
import { z } from 'zod';
import { STYLES } from '../solo/chorus';
import { focusId } from './focus';
import type { SightLog, SightRecord } from './log';

/** A focus as a teacher names it: "like the piece" is the piece being learned on the day, whichever that is. */
export const taskFocusSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('any') }),
  z.object({ kind: z.literal('piece') }),
  z.object({ kind: z.literal('rhythm') }),
  z.object({ kind: z.literal('staves') }),
  z.object({ kind: z.literal('style'), style: z.enum(STYLES) }),
  z.object({ kind: z.literal('intervals'), widest: z.int().min(1).max(7) }),
  z.object({ kind: z.literal('key'), fifths: z.int().min(-7).max(7), chromatic: z.boolean() }),
]);

export const sightTaskSchema = z.object({ focus: taskFocusSchema, perDay: z.int().min(1).max(20) });

export type TaskFocus = z.infer<typeof taskFocusSchema>;
export type SightTask = z.infer<typeof sightTaskSchema>;

/** `AX-3 provisional:` the passages a day a teacher may ask for. */
export const PASSAGES_A_DAY = [1, 2, 3, 5, 10] as const;

/**
 * Whether a passage read with this focus counts for the task. "Like the piece" takes a passage like any piece, so the day's
 * count stands when the piece being learned changes, and any music read while none was learned (`noPiece`).
 */
export function countsFor(task: SightTask, read: Pick<SightRecord, 'focus' | 'noPiece'>): boolean {
  switch (task.focus.kind) {
    case 'any': return true;
    case 'piece': return read.noPiece === true || read.focus.startsWith('piece-');
    default: return read.focus === focusId(task.focus);
  }
}

/** The day's passages that count for the task, and how many are asked; never those of a baseline set, a measurement of its own. */
export function sightToday(task: SightTask, log: SightLog, day: string): { done: number; of: number } {
  return { done: log.passages.filter((r) => r.day === day && r.baseline !== true && countsFor(task, r)).length, of: task.perDay };
}
