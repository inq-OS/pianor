/**
 * The teacher's notes on the phone while a lesson is taught in live mode (ft_1_43 rule 7, made by `core/studio/livePhone.ts`): the teacher's window keeps one small
 * record in the home book (the lesson, its step, the notes of this step and of the next) and takes it out when the lesson
 * ends. The phone shows it while it is fresh, so a window that died leaves nothing in sight. Pure.
 * AX-3 provisional: written again every 30 seconds; fresh for 90 (the two clocks may differ by up to a minute).
 */
import { z } from 'zod';

export const LIVE_AGAIN_MS = 30_000;
const FRESH_MS = 90_000;
/** The most notes of a step, and characters of a note and of a name, the phone gets. */
export const LIVE_MOST = { notes: 8, chars: 600, name: 80 };

const stepNotesSchema = z.strictObject({ title: z.string().min(1).max(LIVE_MOST.name), notes: z.array(z.string().min(1).max(LIVE_MOST.chars)).max(LIVE_MOST.notes) });
export const liveNotesSchema = z.strictObject({
  lesson: z.string().min(1).max(LIVE_MOST.name),
  /** The step, from 1, of how many; one past the last when the lesson is done. */
  step: z.int().min(1),
  of: z.int().min(1),
  now: stepNotesSchema.nullable(),
  next: stepNotesSchema.nullable(),
  /** When it was last written, in milliseconds since 1970. */
  at: z.int().min(0),
});
export type LiveNotes = z.infer<typeof liveNotesSchema>;

/** The book with the lesson taught now, or without one. */
export function withLive<T extends { live?: LiveNotes }>(book: T, live: LiveNotes | null): T {
  if (live) return { ...book, live };
  const bare = { ...book };
  delete bare.live;
  return bare;
}

/** The lesson taught now as the phone sees it at `phoneMs`; null when none is, or the last was never ended. */
export const liveShown = ({ live }: { live?: LiveNotes }, phoneMs: number): LiveNotes | null => (live && Math.abs(phoneMs - live.at) < FRESH_MS ? live : null);
