/**
 * The saved shape of ft_1_51's note record and drill (the knowledge document's optional field `notes`, core_14), apart from
 * the rules in `noteDrill.ts` so the document's schema reads it without them. Pure: no DOM, no engine.
 */
import { z } from 'zod';
import type { CardSchedule } from '../recall/fsrs';

/**
 * One note's record: asks, first presses that were wrong, the answer times (ms) of its last names read right at once in the
 * trainer, and how late (ms, 0 on time or early) its last right first presses came in played pieces.
 */
export interface NoteStat {
  readonly asked: number;
  readonly missed: number;
  readonly times: readonly number[];
  readonly lates: readonly number[];
}

/** One note of the drill: its key and its FSRS schedule. */
export interface NoteCard {
  readonly midi: number;
  readonly fsrs: CardSchedule;
}

/** The record per key (the MIDI number as a string) and the drill's cards, in the order they were added. */
export interface NoteBook {
  readonly stats: Readonly<Record<string, NoteStat>>;
  readonly drill: readonly NoteCard[];
}

/**
 * One showing of a note, answered: right at once or missed on the first press. A right one in the trainer carries its answer
 * time (`latencyMs`), one in a played piece how late it came against the beat (`lateMs`, 0 on time or early), when known.
 */
export interface NoteAnswer {
  readonly midi: number;
  readonly firstTry: boolean;
  readonly latencyMs?: number;
  readonly lateMs?: number;
}

const midi = z.int().min(0).max(127);
export const noteBookSchema = z.object({
  stats: z.record(z.string().regex(/^\d{1,3}$/u), z.object({ asked: z.int().min(0), missed: z.int().min(0), times: z.array(z.int().min(0)), lates: z.array(z.int().min(0)) }).strict()),
  drill: z.array(z.object({
    midi,
    fsrs: z.object({
      due: z.string().datetime(),
      stability: z.number().min(0),
      difficulty: z.number().min(0),
      reps: z.int().min(0),
      lapses: z.int().min(0),
      last: z.string().datetime().exactOptional(),
    }).strict(),
  }).strict()),
}).strict();
