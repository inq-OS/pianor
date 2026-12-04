/**
 * Cards the teacher writes (core_15 rule 1, slice 3): a teacher adds a card to any topic, asking one thing on the keys. The
 * format is what the studio (ft_1_43) will write; the card it makes is an ordinary `RecallCard` (so the schedule, the queue and
 * the credit treat it like a lesson's), with its id marked `teacher#<slug>` so a screen can list and remove it. Validated against
 * the topic graph and the generators the lessons already make. Pure: no DOM, no engine.
 */
import { z } from 'zod';
import type { Knowledge } from '../knowledge/knowledge';
import type { TopicGraph } from '../knowledge/topics';
import { itemsSchema } from '../lessons/lesson';
import { CARD_KINDS, type RecallCard } from './cards';
import { newSchedule } from './fsrs';
import { addCards } from './recall';

/** `AX-3 provisional:` a teacher's card is told by its id's prefix, so no saved shape changes. */
export const TEACHER_ID_PREFIX = 'teacher#';

/** What the teacher writes: a slug (the card's name in the studio), the topic, the kind, and what it asks (a lesson generator with its args). */
export const teacherCardSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]{1,40}$/),
  topic: z.string().min(1),
  kind: z.enum(CARD_KINDS),
  /** `AX-3 provisional:` only the generators the lessons make (`step`, `majorScale`) until core_17 brings more. */
  ask: itemsSchema,
}).strict();

/** Whether a card was written by a teacher. */
export const isTeacherCard = (card: RecallCard): boolean => card.id.startsWith(TEACHER_ID_PREFIX);

/**
 * The cards a teacher's list makes, first due at `due` (`AX-3 provisional:` the day it is added, so the first ask is soon).
 * Throws, naming the card, for an unknown topic, an unknown generator or args, or a repeated slug.
 */
export function teacherCards(defs: readonly unknown[], graph: TopicGraph, due: string): RecallCard[] {
  const seen = new Set<string>();
  return defs.map((def, i) => {
    const parsed = teacherCardSchema.safeParse(def);
    if (!parsed.success) throw new Error(`teacher card ${i}: ${parsed.error.issues.map((e) => `${e.path.join('.')} ${e.message}`).join('; ')}`);
    const { slug, topic, kind, ask } = parsed.data;
    if (!graph.topics.has(topic)) throw new Error(`teacher card ${slug}: unknown topic ${topic}`);
    if (seen.has(slug)) throw new Error(`teacher card ${slug}: written twice`);
    seen.add(slug);
    const { kind: generator, ...args } = ask;
    return {
      id: `${TEACHER_ID_PREFIX}${slug}`, topic, ask: { kind, generator, ...(Object.keys(args).length > 0 ? { args } : {}) }, fsrs: newSchedule(due),
    };
  });
}

/** The teacher's cards added to the player's; a card held already keeps its schedule (as `addCards`). */
export function addTeacherCards(knowledge: Knowledge, defs: readonly unknown[], graph: TopicGraph, due: string): Knowledge {
  return addCards(knowledge, teacherCards(defs, graph, due));
}

/** The teacher's cards the player holds, for a screen to list. */
export const heldTeacherCards = (knowledge: Knowledge): RecallCard[] => (knowledge.cards ?? []).filter(isTeacherCard);

/**
 * Removes the teacher's cards named by id (a lesson's card is never removed). The review log stays, so no evidence or
 * earned step is lowered (core_15.AC5). The same document when nothing matches.
 */
export function removeTeacherCards(knowledge: Knowledge, ids: readonly string[]): Knowledge {
  const gone = new Set(ids);
  const cards = knowledge.cards ?? [];
  const kept = cards.filter((c) => !(gone.has(c.id) && isTeacherCard(c)));
  return kept.length === cards.length ? knowledge : { ...knowledge, cards: kept };
}
