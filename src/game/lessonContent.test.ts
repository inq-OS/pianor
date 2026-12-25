// Covers core_15 rule 1 (a card for every lesson), ft_1_39.AC12, core_17.AC5: what a missed card's short form asks back, from the shipped lessons.
import { describe, expect, it } from 'vitest';
import { noteName } from '../core/chart/pitch';
import { lessonChart } from '../core/lessons/chart';
import recallJson from '../../content/curriculum/recall.json';
import { asksTouch } from '../core/lessons/lesson';
import { lessonCards, recallItem, type RecallCard } from '../core/recall/cards';
import { loadRecallConfig, RECALL_RULES, tunedRecall } from '../core/recall/recall';
import { ShoulderRun } from '../core/recall/shoulder';
import { teacherCards } from '../core/recall/teacherCards';
import { cardLine } from './lessonAsk';
import { LESSON_BOOK_PLAN, LESSONS, shortFormItem, TOPIC_GRAPH } from './lessonContent';

const card = (id: string): RecallCard => ({ id, topic: 'G1', ask: { kind: 'name', generator: 'triad' }, fsrs: { due: '2000-01-01T00:00:00.000Z', stability: 1, difficulty: 5, reps: 1, lapses: 0 } });

describe('every lesson comes back (core_15 rule 1)', () => {
  const cardsOf = (lesson: (typeof LESSONS)[number]) => lessonCards(lesson, '2000-01-01T00:00:00.000Z', 1);

  it('core_15 rule 1: every lesson makes a card but those on rhythm and on touch, which only their own trainer and lesson judge', () => {
    // a lesson named here that is neither is one Kiur can never bring back
    const without = LESSONS.filter((lesson) => cardsOf(lesson).length === 0 && lesson.check.items.kind !== 'rhythm' && !asksTouch(lesson.check.items));
    expect(without.map((lesson) => lesson.id)).toEqual([]);
  });

  it('core_15 rule 1: Kiur can ask each card whatever is drawn, under a line that says what is asked, and its answer is right at once', () => {
    for (const card of LESSONS.flatMap(cardsOf)) {
      for (let seed = 0; seed < 8; seed++) {
        const run = new ShoulderRun([card], `${seed}`);
        expect(cardLine(card, run.current()!.item).length, card.id).toBeGreaterThan(0);
        for (let guard = 0; run.current() && guard < 100; guard++) {
          const { item, played } = run.current()!;
          run.press({ kind: 'on', midi: item.answer[played]!, velocity: 80, timeMs: 0, source: 'test' });
        }
        expect(run.dots(), `${card.id} ${seed}`).toEqual(['right']);
      }
    }
  });

  it('core_15 rule 1: a teacher\'s step card says which step it asks, as the lesson does', () => {
    const line = (semitones: number, direction: string) => {
      const [card] = teacherCards([{ slug: 'a', topic: 'D1', kind: 'play', ask: { kind: 'step', semitones, direction } }], TOPIC_GRAPH, '2000-01-01T00:00:00.000Z');
      return cardLine(card!, recallItem(card!, 's'));
    };
    expect([line(1, 'up'), line(1, 'down'), line(2, 'up'), line(2, 'down')]).toEqual([['½▲'], ['½▼'], ['1▲'], ['1▼']]);
  });

  it('core_15 rule 2: the numbers of the System config page are those of the content file', () => {
    expect(RECALL_RULES).toEqual({ dailyCards: recallJson.dailyCards, retention: recallJson.retention, firstReviewDays: recallJson.firstReviewDays });
    const tuned = tunedRecall(loadRecallConfig(recallJson), { ...RECALL_RULES, dailyCards: 9 });
    expect([tuned.dailyCards, tuned.retention, tuned.rating]).toEqual([9, 0.9, recallJson.rating]);
  });
});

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
