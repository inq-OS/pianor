// Covers core_16.AC7.
import { describe, expect, it } from 'vitest';
import lessonBookJson from '../../../content/curricula/lesson-book.json';
import { loadPlan } from './plan.ts';
import { copyTemplate, loadTemplate, nearestTemplate, templateDistance, type Template } from './template.ts';

const make = (id: string, fit: Partial<Template['fit']>, version = 1): Template =>
  loadTemplate({
    schemaVersion: 1, id, version,
    fit: { ages: [6, 12], levels: [1, 3], weeks: 8, goal: 'reading', ...fit },
    nodes: [{ id: 'a', kind: 'lesson', ref: 'a' }, { id: 'b', kind: 'lesson', ref: 'b' }],
    links: [{ from: 'a', to: 'b', kind: 'needs' }],
  });

describe('templates (core_16 rule 7)', () => {
  it('core_16.AC7 the lesson book is a template with its fit', () => {
    const t = loadTemplate(lessonBookJson, { lessons: new Set(lessonBookJson.nodes.flatMap((n) => ('ref' in n && n.ref ? [n.ref] : []))) });
    expect(t.version).toBe(lessonBookJson.version);
    expect(t.fit).toEqual({ ages: [6, 99], levels: [1, 5], weeks: 4, goal: 'theory' });
  });

  it('core_16.AC7 a template with no version or fit, or a backwards range, is refused', () => {
    const base = { schemaVersion: 1, id: 't', nodes: [], links: [] };
    expect(() => loadTemplate(base)).toThrow('version');
    expect(() => loadTemplate({ ...base, version: 1, fit: { ages: [12, 6], levels: [1, 2], weeks: 4, goal: 'reading' } })).toThrow();
    expect(() => loadTemplate({ ...base, version: 1, fit: { ages: [6, 12], levels: [1, 2], weeks: 0, goal: 'reading' } })).toThrow();
    expect(() => loadTemplate({ ...base, version: 1, fit: { ages: [6, 12], levels: [1, 2], weeks: 4, goal: 'fame' } })).toThrow();
    expect(loadPlan(base).fit).toBeUndefined();
  });

  it('core_16.AC7 the distance is who plus weeks plus goal: 0 for a perfect fit', () => {
    const fit = make('t', {}).fit;
    expect(templateDistance(fit, { age: 8, level: 2, weeks: 8, goal: 'reading' }).total).toBe(0);
    expect(templateDistance(fit, { weeks: 8, goal: 'reading' }).total).toBe(0);
    // age 17 is 5 years over (1), level 5 is 2 over (2), 4 against 8 weeks is half (0.5), a goal missed is 1
    expect(templateDistance(fit, { age: 17, level: 5, weeks: 4, goal: 'pieces' })).toEqual({ who: 3, weeks: 0.5, goal: 1, total: 4.5 });
  });

  it('core_16.AC7 the starter picks the nearest template, a tie going to the lower id', () => {
    const little = make('little', { ages: [4, 7], goal: 'reading', weeks: 6 });
    const teen = make('teen', { ages: [13, 18], goal: 'pieces', weeks: 12 });
    const twin = make('aaa', { ages: [4, 7], goal: 'reading', weeks: 6 });
    expect(nearestTemplate([little, teen], { age: 6, weeks: 6, goal: 'reading' })?.template.id).toBe('little');
    expect(nearestTemplate([little, teen], { age: 15, weeks: 10, goal: 'pieces' })?.template.id).toBe('teen');
    expect(nearestTemplate([little, twin], { age: 6, weeks: 6, goal: 'reading' })?.template.id).toBe('aaa');
    // the goal outweighs an age gap of a few years
    expect(nearestTemplate([little, teen], { age: 9, weeks: 8, goal: 'pieces' })?.template.id).toBe('teen');
    expect(nearestTemplate([], { weeks: 4, goal: 'theory' })).toBeUndefined();
  });

  it("core_16.AC7 a copy is the teacher's own plan tagged with the template and version, not a template", () => {
    const t = make('base', {}, 3);
    const copy = copyTemplate(t, 'mias-plan');
    expect(copy).toMatchObject({ id: 'mias-plan', template: 'base', templateVersion: 3 });
    expect(copy.fit).toBeUndefined();
    expect(copy.version).toBeUndefined();
    expect(copy.nodes).toEqual(t.nodes);
    expect(copy.nodes).not.toBe(t.nodes);
    expect(() => copyTemplate(t, 'base')).toThrow('taken');
    expect(() => copyTemplate(t, 'x', ['x'])).toThrow('taken');
    expect(() => copyTemplate(t, 'Bad Id')).toThrow();
  });
});
