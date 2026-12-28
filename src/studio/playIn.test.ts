// Covers ft_1_43 rule 3: writing by playing.
import { describe, expect, it } from 'vitest';
import type { Block, LessonSource } from '../core/lessons/source';
import { playKey } from './playIn';

const lesson = (...blocks: Block[]): LessonSource => ({ schemaVersion: 2, id: 'my-lesson', version: 1, topic: 'D1', needs: [], steps: [{ kind: 'show', blocks }] });
const played = (source: LessonSource, desk: Parameters<typeof playKey>[1], midi: number, ms = 1000) => playKey(source, desk, midi, ms);

describe('writing by playing (ft_1_43 rule 3)', () => {
  it('keys played into a staff follow one another, and keys pressed together are a chord', () => {
    const first = played(lesson({ type: 'staff', notes: [60], marks: [] }), { step: 0, chosen: 0, fresh: true }, 64)!;
    const second = played(first.lesson, { step: 0, chosen: 0, ...first.then }, 67)!;
    const third = played(second.lesson, { step: 0, chosen: 0, ...second.then }, 71, 20)!;
    // the note a new staff starts with gives way to the first key
    expect(third.lesson.steps[0]!.blocks[0]).toEqual({ type: 'staff', notes: [64, 67, 71], marks: [], chords: [1, 2] });
  });

  it('a key played into lit keys lights and goes out, the last one stays, and other blocks take none', () => {
    const lit = lesson({ type: 'keys', notes: [60] });
    expect(played(lit, { step: 0, chosen: 0 }, 64)!.lesson.steps[0]!.blocks[0]).toEqual({ type: 'keys', notes: [60, 64] });
    expect(played(lit, { step: 0, chosen: 0 }, 60)).toBeNull();
    expect(played(lesson({ type: 'say', text: 'a' }), { step: 0, chosen: 0 }, 60)).toBeNull();
    expect(played(lit, { step: 0, chosen: null }, 60)).toBeNull();
  });

  it('core_17 rule 11: into a pick of three it writes the answer chosen, anew from the first key; words take none', () => {
    const pick = { of: 'staff' as const, options: [{ notes: [60] }, { notes: [62] }, { notes: [64] }], right: 0 }, desk = { step: 0, chosen: 0, option: 1 };
    const first = played(lesson({ type: 'task', pick }), { ...desk, fresh: true }, 67)!;
    expect(first.then).toEqual({ chosen: 0, option: 1 });
    expect(played(first.lesson, desk, 71)!.lesson.steps[0]!.blocks[0]).toMatchObject({ pick: { options: [{ notes: [60] }, { notes: [67, 71] }, { notes: [64] }] } });
    expect(played(lesson({ type: 'task', pick: { of: 'words', options: [{ text: 'a' }, { text: 'b' }, { text: 'c' }], right: 0 } }), desk, 67)).toBeNull();
  });
});
