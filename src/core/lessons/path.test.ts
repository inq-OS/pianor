// Covers ft_1_39.AC2, ft_1_39.AC5, core_16.AC1, core_16.AC2, core_16.AC4.
import { describe, expect, it } from 'vitest';
import lessonBookJson from '../../../content/curricula/lesson-book.json';
import catalogJson from '../../../content/lessons/catalog.json';
import { shippedLessonJsons } from '../../../tests/fixtures/shippedLessons.ts';
import { loadPlan } from '../plans/plan.ts';
import { road } from '../plans/road.ts';
import { strings } from '../text/strings.ts';
import { loadCatalog } from './catalog.ts';
import { loadLessons } from './lesson.ts';
import { lessonTreeLinks, suggestedLesson } from './path.ts';

const lessons = loadLessons(shippedLessonJsons(), loadCatalog(catalogJson), (k) => k in strings);
const book = loadPlan(lessonBookJson, { lessons: new Set(lessons.map((l) => l.id)) });
const suggested = (medals: Record<string, string>) => suggestedLesson(book, lessons, medals)?.topic ?? null;

describe('the lesson book\'s tree as the first plan (ft_1_39 rule 13, core_16 rule 7)', () => {
  it('core_16.AC1 the shipped plan loads, every lesson ref known, and holds every written lesson once', () => {
    const refs = book.nodes.filter((n) => n.kind === 'lesson').map((n) => n.ref);
    expect([...refs].sort()).toEqual(lessons.map((l) => l.id).sort());
    expect(() => loadPlan(lessonBookJson, { lessons: new Set(['half-step']) })).toThrow('unknown lessons: ');
  });

  it('core_16.AC1 the plan\'s needs links are the lessons\' own needs, so the two cannot drift', () => {
    const refOf = new Map(book.nodes.map((n) => [n.id, n.ref]));
    const planLinks = book.links.filter((l) => l.kind === 'needs').map((l) => `${refOf.get(l.from)} → ${refOf.get(l.to)}`);
    const lessonLinks = lessonTreeLinks(lessons).map((l) => `${l.from} → ${l.to}`);
    expect([...planLinks].sort()).toEqual([...lessonLinks].sort());
    // a need with no lesson yet is no link
    expect(lessonTreeLinks(lessons.filter((l) => ['D1', 'D2', 'E1'].includes(l.topic))).map((l) => `${l.from} → ${l.to}`).sort()).toEqual(['half-step → whole-step', 'whole-step → major-scale']);
  });
});

describe('the suggested next lesson (ft_1_39 rule 13)', () => {
  /** Medals for the lessons on these topics. */
  const won = (...topics: string[]) => Object.fromEntries(lessons.filter((l) => topics.includes(l.topic)).map((l) => [l.id, 'bronze']));
  const all = lessons.map((l) => l.topic);
  const but = (...topics: string[]) => won(...all.filter((topic) => !topics.includes(topic)));

  it('ft_1_39.AC2 core_16.AC4 leads a new student from the black keys on, one ready lesson after another, until every lesson has its medal', () => {
    const order: string[] = [];
    for (let next = suggested({}); next !== null; next = suggested(won(...order))) order.push(next);
    expect(order[0]).toBe('A1');
    expect([...order].sort()).toEqual([...all].sort());
    // no lesson before one it needs
    for (const l of lessons) for (const need of l.needs.filter((n) => all.includes(n))) expect(order.indexOf(need), `${need} before ${l.topic}`).toBeLessThan(order.indexOf(l.topic));
    for (const [first, then] of [['A1', 'D1'], ['B7', 'D1'], ['D1', 'D2'], ['D2', 'E1']]) expect(order.indexOf(first!)).toBeLessThan(order.indexOf(then!));
  });

  it('ft_1_39.AC5 reads the medals kept by lesson id in the knowledge document; a medal ahead of its needs is kept and the road goes back for them', () => {
    expect(suggested({ ...but('D1', 'D2'), 'gone-lesson': 'gold' })).toBe('D1');
    expect(suggested(but('D2'))).toBe('D2');
    expect(road(book, { medals: but('D2') }).nodes.find((n) => n.ref === 'major-scale')?.state).toBe('ahead');
  });

  it('ft_1_39.AC2 core_16.AC2 suggests, never locks: every lesson of the book is on the road at every point', () => {
    for (const medals of [{}, won('D2'), won('E1')]) {
      expect(road(book, { medals }).nodes.filter((n) => n.kind === 'lesson').map((n) => n.ref).sort()).toEqual(lessons.map((l) => l.id).sort());
    }
  });
});
