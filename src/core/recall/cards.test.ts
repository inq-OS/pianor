// Covers core_15 rule 1 and rule 7 (the cards and the review log as saved).
import { describe, expect, it } from 'vitest';
import catalogJson from '../../../content/lessons/catalog.json';
import halfStep from '../../../content/lessons/half-step.json';
import majorScale from '../../../content/lessons/major-scale.json';
import wholeStep from '../../../content/lessons/whole-step.json';
import { loadCatalog } from '../lessons/catalog.ts';
import { lessonItems, loadLessons } from '../lessons/lesson.ts';
import { strings } from '../text/strings.ts';
import { askableCards, lessonCards, recallCardSchema, recallItem, recallReviewSchema, type RecallCard } from './cards.ts';

const lessons = loadLessons([halfStep, wholeStep, majorScale], loadCatalog(catalogJson), (k) => k in strings);
const medalAt = '1998-11-17T10:06:00.000Z';

describe('core_15 rule 1: a finished lesson makes its cards', () => {
  it('each written lesson makes one card from its check items, of its own topic, answered on the keys', () => {
    const cards = lessons.flatMap((l) => lessonCards(l, medalAt, 1));
    expect(cards.map((c) => [c.id, c.topic, c.ask])).toEqual([
      ['half-step#check', 'D1', { kind: 'name', generator: 'step', args: { semitones: 1, direction: 'up' } }],
      ['whole-step#check', 'D2', { kind: 'name', generator: 'step', args: { semitones: 2, direction: 'up' } }],
      ['major-scale#check', 'E1', { kind: 'name', generator: 'majorScale' }],
    ]);
    for (const card of cards) expect(recallCardSchema.parse(card)).toEqual(card);
  });

  it('a new card is first due the given days after the medal, with nothing learned yet', () => {
    const [card] = lessonCards(lessons[0]!, medalAt, 1) as [RecallCard];
    expect(card.fsrs).toEqual({ due: '1998-11-18T10:06:00.000Z', stability: 0, difficulty: 0, reps: 0, lapses: 0 });
    expect(lessonCards(lessons[0]!, medalAt, 0)[0]!.fsrs.due).toBe(medalAt);
  });

  it('card ids are stable: the same lesson makes the same ids whenever its medal is kept', () => {
    const ids = (at: string) => lessons.flatMap((l) => lessonCards(l, at, 1)).map((c) => c.id);
    expect(ids('2000-01-01T00:00:00.000Z')).toEqual(ids(medalAt));
  });

  it('a card asks one item of the lesson\'s check generator; the same seed asks the same item', () => {
    for (const lesson of lessons) {
      const [card] = lessonCards(lesson, medalAt, 1) as [RecallCard];
      const saved = recallCardSchema.parse(JSON.parse(JSON.stringify(card)));
      expect(recallItem(saved, 'seed-1')).toEqual(lessonItems(lesson.check.items, 'seed-1', 1)[0]);
      expect(recallItem(saved, 'seed-1')).toEqual(recallItem(card, 'seed-1'));
    }
  });

  it('a card whose generator is unknown or whose args do not fit is refused with its id named', () => {
    const [card] = lessonCards(lessons[0]!, medalAt, 1) as [RecallCard];
    expect(() => recallItem({ ...card, ask: { ...card.ask, generator: 'chordName' } }, 's')).toThrow(/half-step#check/);
    expect(() => recallItem({ ...card, ask: { ...card.ask, args: { semitones: 5 } } }, 's')).toThrow(/half-step#check/);
  });

  it('a lesson\'s card asks what the lesson asks now, on its own schedule; one no generator draws any more is left out', () => {
    const [half, whole] = lessons.flatMap((l) => lessonCards(l, medalAt, 1));
    const old = { ...half!, ask: { ...half!.ask, args: { semitones: 1, direction: 'down' } }, fsrs: { ...half!.fsrs, reps: 4 } };
    const gone = { ...whole!, id: 'gone#check', ask: { kind: 'name' as const, generator: 'chordName' } };
    const teachers = { ...old, id: 'teacher#d1-play-half-down' };
    expect(askableCards([old, gone, teachers, whole!], lessons)).toEqual([{ ...half!, fsrs: old.fsrs }, teachers, whole]);
    const held = [half!, teachers];
    expect(askableCards(held, lessons)).toBe(held);
  });

  it('the saved card and review shapes refuse what is wrong', () => {
    const [card] = lessonCards(lessons[0]!, medalAt, 1) as [RecallCard];
    expect(recallCardSchema.safeParse({ ...card, ask: { ...card.ask, kind: 'guess' } }).success).toBe(false);
    expect(recallCardSchema.safeParse({ ...card, topic: 'nope' }).success).toBe(false);
    expect(recallCardSchema.safeParse({ ...card, fsrs: { ...card.fsrs, reps: -1 } }).success).toBe(false);
    expect(recallReviewSchema.safeParse({ card: card.id, at: medalAt, rating: 3, latencyMs: 900 }).success).toBe(true);
    expect(recallReviewSchema.safeParse({ card: card.id, at: medalAt, rating: 5 }).success).toBe(false);
  });
});
