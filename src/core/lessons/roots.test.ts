// Covers core_17 rule 11: a step written once and played on a list of roots.
import { describe, expect, it } from 'vitest';
import type { NoteEvent } from '../judge/types';
import { onRoot, rootGroups, writtenRoot, rootFits, strokesAsWritten } from './roots';
import { LESSON_RULES, LessonRun } from './run';
import { lessonSourceSchema, type LessonSource } from './source';

const on = (midi: number): NoteEvent => ({ kind: 'on', midi, velocity: 90, timeMs: 0, source: 'test' });
const lesson = (...steps: object[]) => lessonSourceSchema.parse({ schemaVersion: 2, id: 'mine', version: 1, topic: 'D1', needs: [], steps });
const staff = (notes: number[], more: object = {}) => ({ type: 'staff', notes, marks: [], ...more });
const major = { kind: 'listen', blocks: [staff([60, 64, 67], { chords: [3] }), { type: 'sound', notes: [60, 64, 67], shown: false }] };
const minor = { kind: 'copy', withRoot: true, blocks: [{ type: 'task', ask: { notes: [60, 63, 67], chords: [3] } }] };
const end = { kind: 'explain', blocks: [{ type: 'say', text: 'Good' }] };
const moved = (source: LessonSource, by: number) => onRoot(source, { first: 0, last: 0, roots: [by] }, 0).steps[0]!.blocks[0]!;

describe('a step on a list of roots', () => {
  it('plays the example and its question on each root in turn, both moved together, then goes on', () => {
    const run = new LessonRun(lesson({ ...major, roots: [0, 7] }, minor, end), 's');
    const seen: unknown[] = [];
    while (run.step() !== 'explain') {
      seen.push([run.at(), run.round(), run.playing()!.sound?.notes ?? run.current()!.answer]);
      if (run.step() === 'listen') run.next();
      else for (const midi of [...run.current()!.answer]) expect(run.press(on(midi)).verdict).toBe('right');
    }
    expect(seen).toEqual([[0, { at: 1, of: 2 }, [60, 64, 67]], [1, { at: 1, of: 2 }, [60, 63, 67]], [0, { at: 2, of: 2 }, [67, 71, 74]], [1, { at: 2, of: 2 }, [67, 70, 74]]]);
    expect(run.round()).toBeNull();
    run.next();
    expect(run.step()).toBe('done');
  });

  it('stays on its root when a wrong answer goes back to the example, and has its wrong ways anew on the next', () => {
    const run = new LessonRun(lesson({ ...major, id: 'told', roots: [0, 7] }, { ...minor, way: { wrong: 'told' } }, end), 's');
    for (const root of [60, 67]) {
      for (let i = 0; i < LESSON_RULES.wrongWays; i++) {
        run.next();
        expect(run.press(on(root + 1))).toMatchObject({ away: true });
        run.leave();
        expect(run.playing()!.staff!.notes[0]).toBe(root);
      }
      run.next();
      expect(run.lit()).toEqual([root, root + 3, root + 7]);
      for (const add of [0, 3, 7]) run.press(on(root + add));
    }
    expect(run.step()).toBe('explain');
  });

  it('is begun on its first root again when the teacher goes to it', () => {
    const run = new LessonRun(lesson({ ...major, roots: [2, 7] }, minor, end), 's');
    expect(run.playing()!.staff!.notes).toEqual([62, 66, 69]);
    run.next();
    for (const midi of [62, 65, 69]) run.press(on(midi));
    expect(run.playing()!.staff!.notes[0]).toBe(67);
    run.startAt(0);
    expect(run.playing()!.staff!.notes[0]).toBe(62);
  });

  it('writes the notes by the letters the new key has, with its signature', () => {
    expect(moved(lesson({ kind: 'show', blocks: [staff([60, 63, 67], { names: 'C4 Eb4 G4' })] }), 7)).toMatchObject({ names: 'G4 Bb4 D5' });
    expect(moved(lesson({ kind: 'show', blocks: [staff([60, 63, 67], { names: 'C4 Eb4 G4' })] }), 1)).toMatchObject({ names: 'C#4 E4 G#4' });
    expect(moved(lesson({ kind: 'show', blocks: [staff([67, 66], { fifths: 1 })] }), 3)).toMatchObject({ names: 'Bb4 A4', fifths: -2, notes: [70, 69] });
    expect(moved(lesson({ kind: 'show', blocks: [staff([60, 64, 67], { fifths: 0 })] }), -5)).toMatchObject({ names: 'G3 B3 D4', fifths: 1 });
  });

  it('puts a drawing made on another root back where it stands as written', () => {
    const drawing = { type: 'drawing', strokes: [{ ink: 'red', on: 'staff', at: 0, points: [[0, 3], [0.5, 4]] }, { ink: 'blue', on: 'keys', points: [[28, 0.5]] }, { ink: 'green', on: 'page', points: [[0.5, 0.5]] }] };
    const held = lesson({ kind: 'show', roots: [0, 7, 6, -5], blocks: [staff([60, 64, 67]), drawing] }), [group] = rootGroups(held);
    for (const round of [0, 1, 2, 3]) {
      const there = onRoot(held, group!, round).steps[0]!.blocks[1]!;
      expect(strokesAsWritten(held, group!, round, 0, there.type === 'drawing' ? there.strokes : [])).toEqual(drawing.strokes);
    }
  });

  it('moves a drawing by the letters its staff moves by, on every root and back', () => {
    const drawing = { type: 'drawing', strokes: [{ ink: 'red', on: 'staff', at: 0, points: [[0, 5]] }] } as const;
    for (const by of [1, -4, 6, 7]) {
      const held = lesson({ kind: 'show', roots: [0, by], blocks: [staff([60, 63, 67], { names: 'C4 Eb4 G4' }), drawing] }), [group] = rootGroups(held);
      const [there, drawn] = onRoot(held, group!, 1).steps[0]!.blocks;
      if (there?.type !== 'staff' || drawn?.type !== 'drawing') throw new Error('no staff');
      const letter = 'CDEFGAB'.indexOf(there.names![0]!) + 7 * (Number(/\d/.exec(there.names!)![0]) - 4);
      expect(drawn.strokes[0]!.points[0]![1], `${by} half steps`).toBe(5 - letter / 2);
      expect(strokesAsWritten(held, group!, 1, 0, drawn.strokes)).toEqual(drawing.strokes);
    }
  });

  it('puts a drawing back as written by the root it was begun on, though the lesson has gone on since', () => {
    const drawing = { type: 'drawing', strokes: [{ ink: 'blue', on: 'keys', points: [[28, 0.5]] }] };
    const source = lesson({ kind: 'show', roots: [0, 7], blocks: [staff([60, 64, 67]), drawing] }, end), run = new LessonRun(source, 's');
    run.next();
    expect(run.round()).toEqual({ at: 2, of: 2 });
    const there = onRoot(source, rootGroups(source)[0]!, 1).steps[0]!.blocks[1]!, second = run.asWritten();
    run.next();
    expect(run.step()).toBe('explain');
    expect(second(there.type === 'drawing' ? there.strokes : [])).toEqual(drawing.strokes);
  });

  it('says which roots the keyboard has room for', () => {
    expect(rootFits(lesson({ kind: 'show', blocks: [staff([84, 91])] }), 0, 0, 7)).toBe(true);
    expect(rootFits(lesson({ kind: 'show', blocks: [staff([36, 96])] }), 0, 0, 7)).toBe(false);
  });

  it('turns to another octave where the root would leave the keyboard', () => {
    expect(moved(lesson({ kind: 'show', blocks: [staff([84, 91])] }), 7)).toMatchObject({ notes: [79, 86] });
    expect(moved(lesson({ kind: 'show', blocks: [staff([36, 96])] }), 7)).toMatchObject({ notes: [36, 96] });
  });

  it('never moves the step with the medal, which ends the steps that go together', () => {
    const check = { kind: 'check', withRoot: true, blocks: [{ type: 'task', items: { kind: 'step', semitones: 1, direction: 'up' }, count: 2 }] };
    expect(rootGroups(lesson({ ...major, roots: [0, 7] }, minor, check))).toEqual([{ first: 0, last: 1, roots: [0, 7] }]);
    expect(rootGroups(lesson(major, minor, { ...check, roots: [0, 7] }))).toEqual([]);
  });

  it('is named by the lowest note of what it strikes first', () => {
    expect(writtenRoot(lesson(major).steps[0]!)).toBe(60);
    expect(writtenRoot(lesson(minor).steps[0]!)).toBe(60);
    expect(writtenRoot(lesson({ kind: 'show', blocks: [staff([67, 60])] }).steps[0]!)).toBe(67);
    expect(writtenRoot(lesson(end).steps[0]!)).toBeNull();
  });
});
