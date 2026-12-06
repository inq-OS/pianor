// Covers ft_1_43 rule 1, ft_1_43.AC4.
import { describe, expect, it } from 'vitest';
import halfStep from '../../content/lessons/half-step.json';
import { lessonSourceSchema } from '../core/lessons/source';
import { copyShippedLesson, emptyStudio } from '../core/studio/studio';
import { History, STEP_SYMBOL, myRows, shippedRows } from './view';

const shipped = [lessonSourceSchema.parse(halfStep)];

describe('the studio\'s start page (ft_1_43 rule 1)', () => {
  it('lists the shipped lessons with their steps, and a copy among the teacher\'s lessons with where it came from', () => {
    const empty = emptyStudio();
    expect(myRows(empty)).toEqual([]);
    expect(shippedRows(empty, shipped)[0]).toMatchObject({ id: 'half-step', topic: 'D1', copies: 0, steps: ['show', 'copy', 'pitfall', 'try', 'playAlong', 'check'] });
    const studio = copyShippedLesson(empty, shipped[0]!, (k) => k);
    expect(myRows(studio)).toEqual([{ id: 'my-half-step', topic: 'D1', version: 1, steps: ['show', 'copy', 'pitfall', 'try', 'playAlong', 'check'], from: { lesson: 'half-step', version: 1 } }]);
    expect(shippedRows(studio, shipped)[0]!.copies).toBe(1);
  });

  it('every step kind has a symbol of its own', () => {
    expect(new Set(Object.values(STEP_SYMBOL)).size).toBe(Object.keys(STEP_SYMBOL).length);
  });

  it('ft_1_43.AC4 an edit is undone and redone, and a new edit drops what could be redone', () => {
    const history = new History(emptyStudio());
    const copied = copyShippedLesson(history.current, shipped[0]!, (k) => k);
    history.edit(copied);
    history.undo();
    expect(history.current).toEqual(emptyStudio());
    expect(history.canRedo).toBe(true);
    history.redo();
    expect(history.current).toBe(copied);
    history.undo();
    history.edit(copyShippedLesson(history.current, shipped[0]!, (k) => k));
    expect(history.canRedo).toBe(false);
  });
});
