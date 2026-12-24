/**
 * What the teacher asks of First sight (ft_1_49 rule 13): a focus and a number of passages a day, kept in the player's
 * curriculum. It opens the trainer at that focus and counts the day's passages; it locks nothing (d305), a student may
 * read anything else as well. `AX-3 provisional:` a setting of the player and no node of a plan, since it comes back every
 * day and a plan's node is done once. Pure.
 */
import { z } from 'zod';
import { focusId } from './focus';
import type { SightLog, SightRecord } from './log';

/** A focus as a teacher names it: "like the piece" is the piece being learned on the day, whichever that is. */
export const taskFocusSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('any') }),
  z.object({ kind: z.literal('piece') }),
  z.object({ kind: z.literal('rhythm') }),
  z.object({ kind: z.literal('staves') }),
  z.object({ kind: z.literal('intervals'), widest: z.int().min(1).max(7) }),
  z.object({ kind: z.literal('key'), fifths: z.int().min(-7).max(7), chromatic: z.boolean() }),
]);

export const sightTaskSchema = z.object({ focus: taskFocusSchema, perDay: z.int().min(1).max(20) });

export type TaskFocus = z.infer<typeof taskFocusSchema>;
export type SightTask = z.infer<typeof sightTaskSchema>;

/** `AX-3 provisional:` the passages a day a teacher may ask for. */
export const PASSAGES_A_DAY = [1, 2, 3, 5, 10] as const;

/** The focus the log writes for a passage of the task: like the piece being learned (`learned`, its id), or any music with none. */
export function taskFocusId(focus: TaskFocus, learned: string | null): string {
  if (focus.kind !== 'piece') return focusId(focus);
  return learned === null ? 'any' : `piece-${learned}`;
}

/**
 * The day's passages of the task read so far, and how many are asked. A passage counts when it was read with the task's
 * focus; with any music asked every one does, but those of a baseline set, which is a measurement of its own.
 */
export function sightToday(task: SightTask, log: SightLog, day: string, learned: string | null): { done: number; of: number } {
  const asked = taskFocusId(task.focus, learned);
  const counts = (r: SightRecord) => r.day === day && r.baseline !== true && (asked === 'any' || r.focus === asked);
  return { done: log.passages.filter(counts).length, of: task.perDay };
}
