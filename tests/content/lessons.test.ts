// Covers ft_1_39.AC3, ft_1_39.AC5, ft_1_39.AC6 on every shipped lesson: each plays from its show to a gold medal
// by a student who reads every note right, on the staff it says, inside the keyboard it draws.
import { describe, expect, it } from 'vitest';
import catalogJson from '../../content/lessons/catalog.json';
import { spellingToMidi } from '../../src/core/chart/pitch';
import { loadCatalog } from '../../src/core/lessons/catalog';
import { lessonChart } from '../../src/core/lessons/chart';
import { keyboardRange } from '../../src/core/lessons/keyboard';
import { loadLessons } from '../../src/core/lessons/lesson';
import { LessonRun, playedSteps } from '../../src/core/lessons/run';
import { lessonSourceSchema } from '../../src/core/lessons/source';
import { isStringKey } from '../../src/core/text/strings';
import { LESSON_SOURCES, LESSONS } from '../../src/game/lessonContent';
import { shippedLessonJsons } from '../fixtures/shippedLessons';

const sources = shippedLessonJsons().map((json) => lessonSourceSchema.parse(json));

describe('the shipped lessons', () => {
  it('ft_1_39.AC6 every lesson file loads and is in the game', () => {
    expect(loadLessons(shippedLessonJsons(), loadCatalog(catalogJson), isStringKey)).toHaveLength(LESSONS.length);
    expect(sources.map((s) => s.id).sort()).toEqual([...LESSON_SOURCES.keys()].sort());
  });

  it.each(sources.map((s) => [s.id, s] as const))('ft_1_39.AC3 ft_1_39.AC5 %s runs to a gold medal, every note written as its key', (_, source) => {
    const range = keyboardRange(playedSteps(source));
    for (const seed of ['a', 'b', 'c']) {
      const run = new LessonRun(source, seed);
      const steps: string[] = [];
      for (let guard = 0; run.step() !== 'done'; guard++) {
        expect(guard).toBeLessThan(500);
        if (steps.at(-1) !== run.step()) steps.push(run.step());
        const now = run.current();
        if (!now) {
          run.next();
          continue;
        }
        const chart = lessonChart(now, run.asked());
        for (const note of chart.notes) expect(spellingToMidi(note.spelling)).toBe(note.midi);
        const key = run.awaited()!.key;
        expect(key >= range.low && key <= range.high, `${key} on the keyboard`).toBe(true);
        run.press({ kind: 'on', midi: key, velocity: 80, timeMs: guard * 500 } as never);
      }
      expect(steps).toEqual(['show', 'copy', 'pitfall', 'try', 'playAlong', 'check']);
      expect(run.medal()).toBe('gold');
    }
  });

  it.each(sources.map((s) => [s.id, s] as const))('%s has six phrases to read or more, none written twice', (_, source) => {
    const task = source.steps.flatMap((s) => s.blocks).find((b) => b.type === 'task' && b.items?.kind === 'read');
    if (task?.type !== 'task' || task.items?.kind !== 'read') return;
    const phrases = task.items.of.map((p) => `${p.fifths ?? 0} ${p.notes}`);
    expect(new Set(phrases).size).toBe(phrases.length);
    expect(phrases.length).toBeGreaterThanOrEqual(6);
  });
});
