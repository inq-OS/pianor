/**
 * The saved shape of ft_1_51's record and drill (the knowledge document's optional field `record`, core_14), apart from the
 * rules in `noteDrill.ts` so the document's schema reads it without them. An item is one thing the student is asked, keyed by
 * its kind and id (`note:65` is the key F4, MIDI 65); notes are the first kind, chords and the rest come by the same shape.
 * Each item keeps its asks and misses per day, so a page can read the last days only. Pure: no DOM, no engine.
 */
import { z } from 'zod';
import type { CardSchedule } from '../recall/fsrs.ts';

/** One day's asks and first-try misses of an item. */
export type DayCount = readonly [asked: number, missed: number];
/** A measured time (ms) and the day it was measured. */
export type DayTime = readonly [day: string, ms: number];
/** An item's first answer of a day, played cold: right at the first try (1) or not (0), and its time (ms) where one was measured. */
export type ColdAnswer = readonly [right: 0 | 1, ms: number | null];

/**
 * One item's record: asks and first presses that were wrong, per day; the answer times (ms) of its last answers right at once
 * in a trainer; how late (ms, 0 on time or early) its last right first presses came in played pieces; the first answer of
 * each day (absent in records kept before it was, and on a day that had answers already then).
 */
export interface ItemStat {
  readonly days: Readonly<Record<string, DayCount>>;
  readonly times: readonly DayTime[];
  readonly lates: readonly DayTime[];
  readonly cold?: Readonly<Record<string, ColdAnswer>>;
}

/** One item of the drill: its key and its FSRS schedule. */
export interface DrillCard {
  readonly item: string;
  readonly fsrs: CardSchedule;
}

/** The record per item key, and the drill's cards in the order they were added. */
export interface PracticeRecord {
  readonly items: Readonly<Record<string, ItemStat>>;
  readonly drill: readonly DrillCard[];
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

/** One answer to any item (`note:65`, `chord:Bb-minor`), as `NoteAnswer` is for a note. */
export interface ItemAnswer {
  readonly item: string;
  readonly firstTry: boolean;
  readonly latencyMs?: number;
  readonly lateMs?: number;
}

export const practiceItemKeySchema = z.string().regex(/^[a-z]+:[A-Za-z0-9#_-]{1,24}$/u);
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/u);
const dayTime = z.tuple([day, z.int().min(0)]);
/** What is kept of one item. */
export const practiceItemSchema = z.object({
  days: z.record(day, z.tuple([z.int().min(0), z.int().min(0)])),
  times: z.array(dayTime),
  lates: z.array(dayTime),
  cold: z.record(day, z.tuple([z.literal([0, 1]), z.int().min(0).nullable()])).exactOptional(),
}).strict();
export const drillCardSchema = z.object({
  item: practiceItemKeySchema,
  fsrs: z.object({
    due: z.string().datetime(),
    stability: z.number().min(0),
    difficulty: z.number().min(0),
    reps: z.int().min(0),
    lapses: z.int().min(0),
    last: z.string().datetime().exactOptional(),
  }).strict(),
}).strict();
export const practiceRecordSchema = z.object({
  items: z.record(practiceItemKeySchema, practiceItemSchema),
  drill: z.array(drillCardSchema),
}).strict();
