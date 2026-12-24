// Covers ft_1_39.AC12, core_17.AC5: what a missed card's short form asks back, from the shipped lessons.
import { describe, expect, it } from 'vitest';
import { noteName } from '../core/chart/pitch';
import { lessonChart } from '../core/lessons/chart';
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

  it('ft_1_39.AC12 the short form of a lesson on ties is drawn with its ties and slurs, as far as its notes are', () => {
    const item = shortFormItem(card('slur-or-tie#check'))!, count = item.answer.length;
    const whole = lessonChart({ ...item, played: count }, true);
    expect(whole.notes).toHaveLength(count + item.ties!.length);
    expect(whole.notes.filter((n) => n.tieNext).map((n) => whole.notes.indexOf(n))).toEqual(item.ties);
    expect(whole.slurs).toHaveLength(item.slurs!.length);
    expect(lessonChart({ ...item, played: 1 }, true)).toMatchObject({ notes: [{ tieNext: true }, { tick: 480 }] });
  });

  it('ft_1_39.AC12 the short form of the lesson on key changes is drawn with both key signatures', () => {
    const item = shortFormItem(card('key-changes#check'))!;
    expect(lessonChart({ ...item, played: item.answer.length }, true).keyMap).toMatchObject([{ fifths: 1 }, { fifths: -1 }]);
  });

  it('stand in the order of the lesson book', () => {
    expect(LESSONS.map((l) => l.id)).toEqual(LESSON_BOOK_PLAN.nodes.filter((n) => n.kind === 'lesson').map((n) => n.id));
  });
});
