// Covers ft_1_39.AC11.
import { describe, expect, it } from 'vitest';
import { blackGroups, earAt, keyboardOn, keyboardRange } from './keyboard';
import { playedSteps, type PlayedStep } from './run';
import type { LessonSource } from './source';

const lesson = (steps: LessonSource['steps']): PlayedStep[] => playedSteps({ schemaVersion: 2, id: 'x', version: 1, topic: 'A1', needs: [], steps });

describe('the keyboard under a lesson\'s staff', () => {
  it('ft_1_39.AC11 stands on the steps whose keys may be lit, and not in the play-along or the check', () => {
    const staff = { type: 'staff' as const, notes: [60], marks: [] };
    const kinds = ['show', 'copy', 'pitfall', 'try', 'playAlong', 'check'] as const;
    const steps = lesson(kinds.map((kind) => ({ kind, blocks: [staff, { type: 'task' as const }] })));
    expect(steps.map(keyboardOn)).toEqual([true, true, true, true, false, false]);
    const [words, keys] = lesson([{ kind: 'explain', blocks: [{ type: 'say', text: 'x' }] }, { kind: 'explain', blocks: [{ type: 'keys', notes: [60] }] }]);
    expect([keyboardOn(words!), keyboardOn(keys!)]).toEqual([false, true]);
  });

  it('core_17 rule 11 the ear sounds a step again, but not a rhythm to tap or a question without an example', () => {
    const staff = { type: 'staff' as const, notes: [60], marks: [] }, task = { type: 'task' as const };
    const rhythm = { ...task, items: { kind: 'rhythm' as const, bars: ['1/4 1/4', '1/2'] } }, ask = { ...task, ask: { notes: [60] } };
    const at = (steps: LessonSource['steps']) => steps.map((_, i) => earAt({ schemaVersion: 2, id: 'x', version: 1, topic: 'A1', needs: [], steps }, i));
    expect(at([{ kind: 'show', blocks: [staff] }, { kind: 'copy', blocks: [staff, task] }, { kind: 'try', blocks: [ask] }, { kind: 'try', blocks: [ask, { type: 'sound', notes: [60], shown: false }] }])).toEqual([true, true, false, true]);
    expect(at([{ kind: 'show', blocks: [staff] }, { kind: 'try', blocks: [staff, task] }, { kind: 'check', blocks: [{ ...rhythm, count: 4 }] }])).toEqual([true, true, false]);
    // a sound asked back after a staff of rhythm is heard again; the rhythm itself is not
    const tapped = { ...staff, rhythm: '1' };
    expect(at([{ kind: 'try', blocks: [tapped, task] }, { kind: 'try', blocks: [{ type: 'sound', notes: [60], shown: false }, task] }])).toEqual([false, true]);
  });

  it('spans whole octaves round every note shown or asked, two at least', () => {
    const range = (notes: number[]) => keyboardRange(lesson([{ kind: 'show', blocks: [{ type: 'staff', notes, marks: [] }] }]));
    expect(range([60, 64])).toEqual({ low: 60, high: 84 });
    expect(range([53, 67, 86])).toEqual({ low: 48, high: 95 });
    expect(range([95, 96])).toEqual({ low: 84, high: 96 });
    expect(keyboardRange(lesson([{ kind: 'check', blocks: [{ type: 'task', items: { kind: 'majorScale' }, count: 4 }] }]))).toEqual({ low: 60, high: 84 });
    // a teacher's step asks its sound back, its keys lit
    expect(keyboardRange(lesson([{ kind: 'copy', blocks: [{ type: 'sound', notes: [40], shown: false }, { type: 'task' }] }]))).toEqual({ low: 36, high: 60 });
    expect(keyboardRange([])).toEqual({ low: 48, high: 72 });
  });

  it('numbers the black keys\' whole groups: two, three, two, three', () => {
    expect(blackGroups({ low: 60, high: 84 }).map((g) => g.length)).toEqual([2, 3, 2, 3]);
    expect(blackGroups({ low: 60, high: 84 })[1]).toEqual([66, 68, 70]);
  });
});
