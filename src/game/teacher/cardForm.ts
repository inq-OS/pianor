import { lessonItems, type Lesson, type LessonItem, type LessonItems } from '../../core/lessons/lesson';
import { lessonCards, type CardKind } from '../../core/recall/cards';
import { TEACHER_ID_PREFIX } from '../../core/recall/teacherCards';
import { LESSONS } from '../lessonContent';

/**
 * The card the teacher's Cards page is writing (core_15 rule 1, slice 3): the topic, the kind of answer, and what it asks
 * (one of the generators the lessons make). Pure; `TeacherCardsScene` draws it.
 */
export interface CardDraft {
  readonly topic: string;
  readonly kind: CardKind;
  /** An index into `asksFor` the topic. */
  readonly ask: number;
}

/** What a teacher's card may ask, by a slug of its own. */
export interface CardAsk {
  readonly slug: string;
  readonly items: LessonItems;
}

/** The steps and the scale a teacher picks one by one, on the topics that teach them. */
export const CARD_ASKS: readonly CardAsk[] = [
  { slug: 'half-up', items: { kind: 'step', semitones: 1, direction: 'up' } },
  { slug: 'half-down', items: { kind: 'step', semitones: 1, direction: 'down' } },
  { slug: 'whole-up', items: { kind: 'step', semitones: 2, direction: 'up' } },
  { slug: 'whole-down', items: { kind: 'step', semitones: 2, direction: 'down' } },
  { slug: 'major-scale', items: { kind: 'majorScale' } },
];

/** The slug of what a topic's own lesson asks in its check. */
export const LESSON_ASK = 'lesson';

/** The lessons whose check a card can ask (`lessonCards`), in the lessons' order. */
const ASKING = LESSONS.filter((lesson) => lessonCards(lesson, new Date(0).toISOString(), 0).length > 0);
const pickedOneByOne = (lesson: Lesson): boolean => CARD_ASKS.some((ask) => JSON.stringify(ask.items) === JSON.stringify(lesson.check.items));

/** The topics a teacher's card may be on: every one whose lesson makes a card, so a new lesson joins by itself. */
export const CARD_TOPICS: readonly string[] = [...new Set(ASKING.map((lesson) => lesson.topic))];

/** What a card on `topic` may ask: its lesson's own questions, or on the steps and the major scale each kind alone. */
export function asksFor(topic: string): readonly CardAsk[] {
  const lesson = ASKING.find((l) => l.topic === topic);
  return lesson && !pickedOneByOne(lesson) ? [{ slug: LESSON_ASK, items: lesson.check.items }] : CARD_ASKS;
}

/** The first topic of the next or the previous area of the catalog that has any, wrapping round. */
export function stepArea(topic: string, by: number): string {
  const areas = [...new Set(CARD_TOPICS.map((t) => t[0]!))].sort();
  const area = stepIn(areas, topic[0]!, by);
  return CARD_TOPICS.find((t) => t.startsWith(area))!;
}

export function newCardDraft(topic: string): CardDraft {
  return { topic, kind: 'play', ask: 0 };
}

/** The next or the previous of `list` from `now`, wrapping round. */
export function stepIn<T>(list: readonly T[], now: T, by: number): T {
  const at = list.indexOf(now);
  return list[(((at < 0 ? 0 : at) + by) % list.length + list.length) % list.length]!;
}

/**
 * The draft as the format the teacher's cards are kept in (`teacherCardSchema`): its slug made of the topic, the kind and
 * the ask, numbered from 2 past the slugs the player holds.
 */
export function cardDef(draft: CardDraft, heldIds: readonly string[]): { slug: string; topic: string; kind: CardKind; ask: LessonItems } {
  const ask = asksFor(draft.topic)[draft.ask]!;
  const base = `${draft.topic.toLowerCase()}-${draft.kind}-${ask.slug}`;
  const taken = new Set(heldIds.filter((id) => id.startsWith(TEACHER_ID_PREFIX)).map((id) => id.slice(TEACHER_ID_PREFIX.length)));
  let slug = base;
  for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
  return { slug, topic: draft.topic, kind: draft.kind, ask: ask.items };
}

/** Whether the player already holds the card `draft` makes (its topic, kind and ask), numbered or not. */
export function heldAlready(draft: CardDraft, heldIds: readonly string[]): boolean {
  const base = `${TEACHER_ID_PREFIX}${draft.topic.toLowerCase()}-${draft.kind}-${asksFor(draft.topic)[draft.ask]!.slug}`;
  return heldIds.some((id) => id === base || (id.startsWith(`${base}-`) && /^\d+$/.test(id.slice(base.length + 1))));
}

/** The first item the card will ask, as Kiur will show it (the seed fixed, so the preview is the same on every draw). */
export function firstItem(draft: CardDraft): LessonItem {
  return lessonItems(asksFor(draft.topic)[draft.ask]!.items, 'teacher-card-preview', 1)[0]!;
}
