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
});
