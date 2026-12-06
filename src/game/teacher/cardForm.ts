import { lessonItems, type LessonItem, type LessonItems } from '../../core/lessons/lesson';
import type { CardKind } from '../../core/recall/cards';
import { TEACHER_ID_PREFIX } from '../../core/recall/teacherCards';

/**
 * The card the teacher's Cards page is writing (core_15 rule 1, slice 3): the topic, the kind of answer, and what it asks
 * (one of the generators the lessons make). Pure; `TeacherCardsScene` draws it.
 */
export interface CardDraft {
  readonly topic: string;
  readonly kind: CardKind;
  /** An index into `CARD_ASKS`. */
  readonly ask: number;
}

/** `AX-3 provisional:` what a teacher's card may ask until core_17 brings more generators: the lessons' own. */
export const CARD_ASKS: readonly { readonly slug: string; readonly items: LessonItems }[] = [
  { slug: 'half-up', items: { kind: 'step', semitones: 1, direction: 'up' } },
  { slug: 'half-down', items: { kind: 'step', semitones: 1, direction: 'down' } },
  { slug: 'whole-up', items: { kind: 'step', semitones: 2, direction: 'up' } },
  { slug: 'whole-down', items: { kind: 'step', semitones: 2, direction: 'down' } },
  { slug: 'major-scale', items: { kind: 'majorScale' } },
];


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
  const ask = CARD_ASKS[draft.ask]!;
  const base = `${draft.topic.toLowerCase()}-${draft.kind}-${ask.slug}`;
  const taken = new Set(heldIds.filter((id) => id.startsWith(TEACHER_ID_PREFIX)).map((id) => id.slice(TEACHER_ID_PREFIX.length)));
  let slug = base;
  for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
  return { slug, topic: draft.topic, kind: draft.kind, ask: ask.items };
}

/** Whether the player already holds the card `draft` makes (its topic, kind and ask), numbered or not. */
export function heldAlready(draft: CardDraft, heldIds: readonly string[]): boolean {
  const base = `${TEACHER_ID_PREFIX}${draft.topic.toLowerCase()}-${draft.kind}-${CARD_ASKS[draft.ask]!.slug}`;
  return heldIds.some((id) => id === base || (id.startsWith(`${base}-`) && /^\d+$/.test(id.slice(base.length + 1))));
}

/** The first item the card will ask, as Kiur will show it (the seed fixed, so the preview is the same on every draw). */
export function firstItem(draft: CardDraft): LessonItem {
  return lessonItems(CARD_ASKS[draft.ask]!.items, 'teacher-card-preview', 1)[0]!;
}
