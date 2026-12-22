// Covers core_17.AC1 (the shipped lessons in format 2, migrated from format 1 and read as before; tested both ways).
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import catalogJson from '../../../content/lessons/catalog.json';
import halfStep from '../../../content/lessons/half-step.json';
import majorScale from '../../../content/lessons/major-scale.json';
import wholeStep from '../../../content/lessons/whole-step.json';
import halfStepV1 from '../../../tests/fixtures/lessons-v1/half-step.json';
import majorScaleV1 from '../../../tests/fixtures/lessons-v1/major-scale.json';
import wholeStepV1 from '../../../tests/fixtures/lessons-v1/whole-step.json';
import { strings } from '../text/strings.ts';
import { loadCatalog } from './catalog.ts';
import { loadLessons } from './lesson.ts';
import { lessonFromSource, lessonSourceSchema, migrateLesson } from './source.ts';

const catalog = loadCatalog(catalogJson);
const known = (key: string) => key in strings;
const v1 = [halfStepV1, wholeStepV1, majorScaleV1];
const v2 = [halfStep, wholeStep, majorScale];

describe('lessons in format 2 (core_17 slice 1)', () => {
  it('core_17.AC1 the shipped lessons are format 2, each the migration of its frozen format 1 file', () => {
    for (const [i, lesson] of v2.entries()) {
      expect(lesson.schemaVersion).toBe(2);
      expect(migrateLesson(v1[i])).toEqual(lessonSourceSchema.parse(lesson));
    }
  });

  it('core_17.AC1 a format 2 lesson reads back as its format 1 lesson, so the runner plays it step for step as before', () => {
    for (const [i, lesson] of v2.entries()) expect(lessonFromSource(lessonSourceSchema.parse(lesson))).toEqual(v1[i]);
    expect(loadLessons(v2, catalog, known)).toEqual(loadLessons(v1, catalog, known));
  });

  it('a step is a list of blocks, each with its conditions and flags; the six steps of format 1 in order', () => {
    const source = migrateLesson(halfStepV1);
    expect(source.steps.map((s) => s.kind)).toEqual(['show', 'copy', 'pitfall', 'try', 'playAlong', 'check']);
    expect(source.steps.find((s) => s.kind === 'check')!.blocks).toEqual([
      { type: 'say', text: 'lessons.halfStep.try' },
      { type: 'task', items: { kind: 'step', semitones: 1, direction: 'up' }, count: 8 },
    ]);
    const flagged = { ...source, steps: source.steps.map((s) => (s.kind === 'show' ? { ...s, blocks: [...s.blocks, { type: 'note', text: 'Sing it first.', teacherOnly: true }, { type: 'say', text: 'lessons.halfStep.try', short: true, when: { levels: [1, 2] } }] } : s)) };
    expect(() => lessonSourceSchema.parse(flagged)).not.toThrow();
  });

  it('refuses a lesson with no check step, an unknown block, or another version', () => {
    const source = migrateLesson(halfStepV1);
    const without = { ...source, steps: source.steps.filter((s) => s.kind !== 'check') };
    expect(() => lessonFromSource(lessonSourceSchema.parse(without))).toThrow(/check/);
    expect(() => lessonSourceSchema.parse({ ...source, steps: [{ kind: 'show', blocks: [{ type: 'smoke' }] }] })).toThrow();
    expect(() => loadLessons([{ ...halfStep, schemaVersion: 3 }], catalog, known)).toThrow();
  });

  it('refuses to migrate a damaged format 1 lesson: a pitfall with no reason, a try with no items, a field it does not know, another version', () => {
    const pitfall = { ...halfStepV1.pitfall, reason: undefined };
    const tried = { ...halfStepV1.try, items: undefined };
    for (const damaged of [{ ...halfStepV1, pitfall }, { ...halfStepV1, try: tried }, { ...halfStepV1, extra: 1 }, { ...halfStepV1, schemaVersion: 7 }, null]) {
      expect(() => migrateLesson(damaged)).toThrow(z.ZodError);
    }
  });
});

describe('finger marks in a lesson (ft_1_44 slice 1)', () => {
  const base = { schemaVersion: 2, id: 'my-chords', version: 1, topic: 'C1', needs: [] };
  it('ft_1_44.AC1 a fingers block holds marks (key, finger 1 to 5, hand, slot) and how it treats the marks before it', () => {
    const block = { type: 'fingers', marks: [{ midi: 60, finger: 1 }, { midi: 64, finger: 3, hand: 'L', slot: 2 }], mode: 'fade' };
    expect(lessonSourceSchema.parse({ ...base, steps: [{ kind: 'show', blocks: [block] }] }).steps[0]!.blocks[0]).toEqual(block);
  });

  it('a finger out of 1 to 5, a slot past a white key\'s five, a key off the keyboard or no mark at all is refused', () => {
    const steps = (marks: unknown[]) => ({ ...base, steps: [{ kind: 'show', blocks: [{ type: 'fingers', marks }] }] });
    expect(() => lessonSourceSchema.parse(steps([{ midi: 60, finger: 6 }]))).toThrow();
    expect(() => lessonSourceSchema.parse(steps([{ midi: 60, finger: 1, slot: 5 }]))).toThrow();
    expect(() => lessonSourceSchema.parse(steps([{ midi: 20, finger: 1 }]))).toThrow();
    expect(() => lessonSourceSchema.parse(steps([]))).toThrow();
  });
});
