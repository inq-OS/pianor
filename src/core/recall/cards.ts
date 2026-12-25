/**
 * Recall cards (core_15 rule 1, contract `RecallCard` in `docs/architect/program-curriculum.md` section 3) and the review log
 * (rule 7), as kept in the knowledge document (core_14 rule 6). A card asks one thing on the keys, made by a generator from its
 * args, so each review asks a fresh item of the same idea. A finished lesson makes its cards from its check items; short forms
 * (core_17) and the teacher's cards come in later slices. Pure: no DOM, no engine.
 */
import { z } from 'zod';
import { topicIdSchema } from '../knowledge/evidence';
import type { TopicId } from '../knowledge/topics';
import { asksTouch, itemsSchema, lessonItems, type Lesson, type LessonItem } from '../lessons/lesson';
import type { CardSchedule, Rating } from './fsrs';

export const CARD_KINDS = ['name', 'play', 'hear', 'spot'] as const;
/** `name`: play what a symbol names; `play`: play what the staff shows; `hear`: play back what was heard; `spot`: press the marked note. */
export type CardKind = (typeof CARD_KINDS)[number];

export interface RecallCard {
  /** Stable: the same source makes the same id (`<lesson>#check`). */
  readonly id: string;
  readonly topic: TopicId;
  readonly ask: { readonly kind: CardKind; readonly generator: string; readonly args?: Readonly<Record<string, unknown>> };
  readonly fsrs: CardSchedule;
}

/** One review, as the log keeps it: the card, when, the rating derived and the answer time. */
export interface RecallReview {
  readonly card: string;
  readonly at: string;
  readonly rating: Rating;
  readonly latencyMs?: number;
}

const rating = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]);

export const recallCardSchema = z.object({
  id: z.string().min(1),
  topic: topicIdSchema,
  ask: z.object({ kind: z.enum(CARD_KINDS), generator: z.string().min(1), args: z.record(z.string(), z.json()).exactOptional() }).strict(),
  fsrs: z.object({
    due: z.string().datetime(),
    stability: z.number().min(0),
    difficulty: z.number().min(0),
    reps: z.int().min(0),
    lapses: z.int().min(0),
    last: z.string().datetime().exactOptional(),
  }).strict(),
}).strict();

export const recallReviewSchema = z.object({
  card: z.string().min(1),
  at: z.string().datetime(),
  rating,
  latencyMs: z.int().min(0).exactOptional(),
}).strict();

/**
 * The cards a lesson makes when its medal is kept at `medalAt`, first due `firstReviewDays` later: one from its check items,
 * the item generator and its args as the check has them. `AX-3 provisional:` a check item (a half step, a whole step or a
 * scale played from the note shown) is a `name` card: the lesson's mark names what to play from the staff's note.
 */
export function lessonCards(lesson: Lesson, medalAt: string, firstReviewDays: number): RecallCard[] {
  const { kind: generator, ...args } = lesson.check.items;
  // a bar tapped in time is the rhythm trainer's to ask again (ft_1_78), not Kiur's, and how keys are held and struck is judged only in the lesson
  if (generator === 'rhythm' || asksTouch(lesson.check.items)) return [];
  const due = new Date(Date.parse(medalAt) + firstReviewDays * 86_400_000).toISOString();
  return [{
    id: `${lesson.id}#check`,
    topic: lesson.topic,
    ask: { kind: 'name', generator, ...(Object.keys(args).length > 0 ? { args } : {}) },
    fsrs: { due, stability: 0, difficulty: 0, reps: 0, lapses: 0 },
  }];
}

/**
 * The cards as they can be asked today: a lesson's card asks what its lesson's check asks now, not what it asked when the
 * medal was kept, so a lesson mended or widened is asked as mended; its schedule stays. A card no generator can draw any more
 * is left out, so Kiur never stands on one. The same list when nothing differs.
 */
export function askableCards(cards: readonly RecallCard[], lessons: readonly Lesson[]): readonly RecallCard[] {
  const now = new Map(lessons.flatMap((lesson) => lessonCards(lesson, new Date(0).toISOString(), 0)).map((card) => [card.id, card]));
  let changed = false;
  const out = cards.flatMap((card) => {
    const fresh = now.get(card.id);
    if (fresh && (fresh.topic !== card.topic || JSON.stringify(fresh.ask) !== JSON.stringify(card.ask))) {
      changed = true;
      return [{ ...card, topic: fresh.topic, ask: fresh.ask }];
    }
    if (fresh || itemsOf(card).success) return [card];
    changed = true;
    return [];
  });
  return changed ? out : cards;
}

/** What a card asks, as its generator reads it. */
const itemsOf = (card: Pick<RecallCard, 'ask'>) => itemsSchema.safeParse({ ...card.ask.args, kind: card.ask.generator });

/** The item a card asks, drawn by `seed` (the same seed asks the same item); throws, naming the card, when its generator is unknown. */
export function recallItem(card: RecallCard, seed: string): LessonItem {
  const items = itemsOf(card);
  if (!items.success) throw new Error(`recall card ${card.id}: no generator ${card.ask.generator} with these args`);
  return lessonItems(items.data, seed, 1)[0]!;
}
