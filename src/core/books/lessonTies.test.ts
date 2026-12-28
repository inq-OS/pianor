// Covers ft_1_59.AC16: the one or two lessons a book number leads to.
import { describe, expect, it } from 'vitest';
import tableJson from '../../../content/books/lesson-ties.json';
import { lessonsAmong, lessonTies, loadLessonTies, numbersOfLessons } from './lessonTies';
import type { NumberFact } from './numberFacts';

const topics = new Set(Object.values(tableJson.facts).flatMap((f) => ('topic' in f ? [f.topic] : [])));
const table = loadLessonTies(tableJson, topics);
const number = (facts: Partial<Record<NumberFact, number>>) => new Map(Object.entries(facts) as [NumberFact, number][]);
const said = (numbers: ReturnType<typeof number>[]) => lessonTies(numbers, table).map(({ ties }) => ties.map((t) => `${t.new ? 'new ' : ''}${t.topic}`));

describe('the lessons of a book number (ft_1_59.AC16)', () => {
  it('ft_1_59.AC16 refuses a topic no lesson teaches, naming it, and a table that leaves a fact out', () => {
    expect(() => loadLessonTies(tableJson, new Set([...topics].filter((t) => t !== 'C14')))).toThrow(/C14/);
    const facts = Object.fromEntries(Object.entries(tableJson.facts).filter(([fact]) => fact !== 'notes'));
    expect(() => loadLessonTies({ ...tableJson, facts }, topics)).toThrow();
  });

  it('ft_1_59.AC16 spreads what is new over the first numbers, two at a time, and calls a thing new once', () => {
    const first = { notes: 1, treble: 1, fiveFingers: 1, handsTogether: 1 };
    const got = said([number(first), number(first), number(first)]);
    expect(got[0]).toEqual(['new P6', 'new P2']);
    expect(got[1]).toEqual(['new C2', 'new B2']);
    expect(got[2]!.some((t) => t.startsWith('new'))).toBe(false);
    expect(got[2]!.length).toBeGreaterThan(0);
  });

  it('ft_1_59.AC16 brings a beginner\'s lesson as new only in the first numbers of a book', () => {
    const first = number({ fiveFingers: 1, handsTogether: 1 }), many = Array.from({ length: 11 }, () => first);
    expect(said([first, number({ octaves: 1 })])[1]).toContain('new A3');
    expect(said([...many, number({ octaves: 1, inversions: 0.5 })]).at(-1)).toEqual(['new G3']);
    // parts of one number are one number
    expect(lessonTies([...many, number({ octaves: 1 })], table, [1, 1, 2, 2, 3, 4, 5, 6, 7, 8, 9, 10]).at(-1)!.ties[0]).toMatchObject({ topic: 'A3', new: true });
    // a book that starts with eighth notes is no beginner's
    expect(said([number({ eighths: 0.2, octaves: 1, inversions: 0.5 })])).toEqual([['new G3']]);
  });

  it('ft_1_59.AC16 takes the clefs for met once the grand staff was', () => {
    expect(said([number({ bothClefs: 1 }), number({ bass: 1, crossing: 0.5 })])[1]![0]).toBe('new P3');
  });

  it('ft_1_59.AC16 then ties a number by what it has more of than the rest of the book', () => {
    const plain = number({ alberti: 0.8 }), many = Array.from({ length: 6 }, () => plain);
    const got = said([number({ alberti: 0.8, triplets: 0.8 }), ...many, number({ alberti: 0.8, triplets: 0.8 })]);
    expect(got.at(-1)![0]).toBe('C14');
  });

  it('ft_1_59.AC16 values each fact of a lesson by itself: the one that trains it still counts when the one that brought it no longer does', () => {
    const got = said([number({ rests: 1, notes: 1 }), number({ fiveFingers: 1 }), number({ rests: 1, offBeatEntry: 0.85, fiveFingers: 0.5 })]);
    expect(got[0]).toContain('new C3');
    expect(got[2]).toContain('C3');
  });

  it('ft_1_59.AC16 gives no two lessons that the same notes ask for, and leaves out what too few bars show', () => {
    expect(said([number({ alberti: 1, twoVoices: 0.9 })])).toEqual([['new H13']]);
    expect(said([number({ notes: 1, triplets: 0.05 })])).toEqual([['new C2']]);
  });

  it('ft_1_59.AC16 says what a number holds that no lesson teaches, and makes no tie of it', () => {
    const [only] = lessonTies([number({ notes: 1, sixteenths: 0.9 })], table);
    expect([only!.ties.map((t) => t.topic), only!.gaps.map((g) => g.gap)]).toEqual([['C2'], ['sixteenth notes']]);
  });

  it('ft_1_59.AC17 names the lessons of a page once each: the new ones, or all where none is new', () => {
    const tie = (topic: string, isNew: boolean) => ({ topic, new: isNew, share: 1 });
    expect(lessonsAmong([[tie('C2', true), tie('P2', false)], [tie('B2', true)], [tie('C2', false)]])).toEqual(['C2', 'B2']);
    expect(lessonsAmong([[tie('C2', false)], [tie('P2', false), tie('C2', false)]])).toEqual(['C2', 'P2']);
  });

  it('ft_1_59.AC16 leads back from a lesson to its numbers, the one that first needs it before those that train it, the fullest first', () => {
    const ties = lessonTies([number({ triplets: 0.3 }), number({ triplets: 0.5 }), number({ triplets: 0.9 })], table);
    expect(numbersOfLessons(['a', 'b', 'c'], ties).get('C14')).toEqual(['a', 'c', 'b']);
  });
});
