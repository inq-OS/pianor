// Covers ft_1_39.AC12, core_17.AC5: what a missed card's short form asks back, from the shipped lessons.
import { describe, expect, it } from 'vitest';
import { noteName } from '../core/chart/pitch';
import type { RecallCard } from '../core/recall/cards';
import { LESSON_BOOK_PLAN, LESSONS, shortFormItem } from './lessonContent';

const card = (id: string): RecallCard => ({ id, topic: 'G1', ask: { kind: 'name', generator: 'triad' }, fsrs: { due: '2000-01-01T00:00:00.000Z', stability: 1, difficulty: 5, reps: 1, lapses: 0 } });

describe('the written lessons', () => {
  it('ft_1_39.AC12 the short form of a lesson on chords keeps its chords, its fingers and its flats', () => {
    const item = shortFormItem(card('triads#check'))!;
    expect(item.chords).toEqual([1, 1, 1, 3, 3, 1, 1, 1]);
    expect(item.shown).toEqual([]);
    expect(item.fingers!.answer).toHaveLength(item.answer.length);
    expect(item.spelled!.answer.map(noteName)).toContain('Eb4');
  });

  it('stand in the order of the lesson book', () => {
    expect(LESSONS.map((l) => l.id)).toEqual(LESSON_BOOK_PLAN.nodes.filter((n) => n.kind === 'lesson').map((n) => n.id));
  });
});
