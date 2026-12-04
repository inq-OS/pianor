// Covers ft_1_39.AC2, ft_1_39.AC5, core_16.AC1, core_16.AC2, core_16.AC4.
import { describe, expect, it } from 'vitest';
import lessonBookJson from '../../../content/curricula/lesson-book.json';
import catalogJson from '../../../content/lessons/catalog.json';
import halfStep from '../../../content/lessons/half-step.json';
import majorScale from '../../../content/lessons/major-scale.json';
import wholeStep from '../../../content/lessons/whole-step.json';
import { loadPlan } from '../plans/plan.ts';
import { road } from '../plans/road.ts';
import { strings } from '../text/strings.ts';
import { loadCatalog } from './catalog.ts';
import { loadLessons } from './lesson.ts';
import { lessonTreeLinks, suggestedLesson } from './path.ts';

const lessons = loadLessons([majorScale, wholeStep, halfStep], loadCatalog(catalogJson), (k) => k in strings);
const book = loadPlan(lessonBookJson, { lessons: new Set(lessons.map((l) => l.id)) });
const suggested = (medals: Record<string, string>) => suggestedLesson(book, lessons, medals)?.topic ?? null;

describe('the lesson book\'s tree as the first plan (ft_1_39 rule 13, core_16 rule 7)', () => {
  it('core_16.AC1 the shipped plan loads, every lesson ref known, and holds every written lesson once', () => {
    const refs = book.nodes.filter((n) => n.kind === 'lesson').map((n) => n.ref);
    expect([...refs].sort()).toEqual(lessons.map((l) => l.id).sort());
    expect(() => loadPlan(lessonBookJson, { lessons: new Set(['half-step']) })).toThrow('unknown lessons: whole-step, major-scale');
  });

  it('core_16.AC1 the plan\'s needs links are the lessons\' own needs, so the two cannot drift', () => {
    const refOf = new Map(book.nodes.map((n) => [n.id, n.ref]));
    const planLinks = book.links.filter((l) => l.kind === 'needs').map((l) => `${refOf.get(l.from)} → ${refOf.get(l.to)}`);
    const lessonLinks = lessonTreeLinks(lessons).map((l) => `${l.from} → ${l.to}`);
    expect([...planLinks].sort()).toEqual([...lessonLinks].sort());
    // E1 needs D2 and D3; D3 has no lesson yet, so it is no link
    expect(lessonLinks.sort()).toEqual(['half-step → whole-step', 'whole-step → major-scale']);
  });
});

describe('the suggested next lesson (ft_1_39 rule 13)', () => {
  it('ft_1_39.AC2 core_16.AC4 suggests the ready lesson on the plan\'s road; a need with no lesson written does not hold it back', () => {
    expect(suggested({})).toBe('D1');
    expect(suggested({ 'half-step': 'bronze' })).toBe('D2');
    expect(suggested({ 'half-step': 'bronze', 'whole-step': 'gold' })).toBe('E1');
    expect(suggested({ 'half-step': 'bronze', 'whole-step': 'gold', 'major-scale': 'silver' })).toBeNull();
  });

  it('ft_1_39.AC5 reads the medals kept by lesson id in the knowledge document; a medal ahead of its needs is kept and the road goes back for them', () => {
    expect(suggested({ 'major-scale': 'gold', 'gone-lesson': 'gold' })).toBe('D1');
    expect(suggested({ 'half-step': 'bronze', 'major-scale': 'gold' })).toBe('D2');
    expect(road(book, { medals: { 'half-step': 'bronze', 'major-scale': 'gold' } }).nodes.find((n) => n.ref === 'major-scale')?.state).toBe('ahead');
  });

  it('ft_1_39.AC2 core_16.AC2 suggests, never locks: every lesson of the book is on the road at every point', () => {
    for (const medals of [{}, { 'whole-step': 'gold' }, { 'major-scale': 'gold' }]) {
      const r = road(book, { medals });
      expect(r.nodes.filter((n) => n.kind === 'lesson').map((n) => n.ref).sort()).toEqual(['half-step', 'major-scale', 'whole-step']);
    }
  });
});
