// Covers ft_1_39 slice 4: questions found by ear, and phrases played from memory.
import { describe, expect, it } from 'vitest';
import { spellingToMidi } from '../chart/pitch';
import type { NoteEvent } from '../judge/types';
import { lessonChart } from './chart';
import { heardGroups, heardWhole } from './heardQuestions';
import { lessonItems, staysInLesson } from './lesson';
import { itemsSchema } from './parts';
import { LESSON_RULES, LessonRun } from './run';
import { lessonSourceSchema } from './source';

const on = (midi: number): NoteEvent => ({ kind: 'on', midi, velocity: 90, timeMs: 0, source: 'test' });
const step = (kind: 'try' | 'check', items: object, more: object = {}) => ({ kind, blocks: [{ type: 'task', items, ...more }] });
const lesson = (...steps: object[]) => lessonSourceSchema.parse({ schemaVersion: 2, id: 'mine', version: 1, topic: 'O1', needs: [], steps });
const heard = (...of: object[]) => ({ kind: 'heard', of });
const asked = (items: object) => heardGroups(itemsSchema.parse(items) as Parameters<typeof heardGroups>[0]).flat();
const NOTES = heard({ notes: 'C4 E4 G4', given: 1 }, { notes: 'C4 G4 E4', given: 1 });
const CHORDS = heard({ notes: 'C4 E4 G4 F4 A4 C5', chords: [3, 3], given: 1 }, { notes: 'F4 F4 A4 C5', chords: [1, 3], given: 1 });

describe('a question found by ear (ft_1_39.AC16)', () => {
  it('shows its first strikes and asks the rest', () => {
    const [one, two] = asked(CHORDS);
    expect(one).toMatchObject({ shown: [60, 64, 67], given: [3], answer: [65, 69, 72], chords: [3], heard: true });
    expect(two).toMatchObject({ shown: [65], answer: [65, 69, 72], chords: [3] });
    expect(two!.given).toBeUndefined();
  });

  it('refuses an example with nothing left to be heard', () => {
    expect(itemsSchema.safeParse(heard({ notes: 'C4 E4', given: 2 }, { notes: 'C4 D4', given: 1 })).success).toBe(false);
    expect(itemsSchema.safeParse(heard({ notes: 'C4 E4 G4', chords: [2, 2], given: 1 }, { notes: 'C4 D4', given: 1 })).success).toBe(false);
  });

  it('writes no note of the answer on the staff while it is asked', () => {
    const item = asked(NOTES)[0]!;
    expect(lessonChart({ ...item, played: 0 }, true).notes.map((note) => spellingToMidi(note.spelling))).not.toContain(67);
  });

  it('sounds the notes shown and then the answer, a chord longer than a note, whatever order its keys came in', () => {
    const item = asked(CHORDS)[1]!;
    expect(heardWhole(item)).toEqual({ answer: [65, 65, 69, 72], chords: [1, 3], beats: [1, 2] });
  });

  it('draws both of two questions that look the same and sound different', () => {
    const items = itemsSchema.parse(NOTES);
    for (const seed of ['a', 'b', 'c', 'd']) expect(new Set(lessonItems(items, seed, 2).map(({ answer }) => answer.join())).size).toBe(2);
  });

  it('is asked under a new name each time, stands found until it settles, and lights no key before the student is stuck', () => {
    const run = new LessonRun(lesson(step('try', NOTES)), 's');
    const first = run.heardNow()!;
    expect(run.lit()).toEqual([]);
    for (let i = 0; i < LESSON_RULES.fade.stuck; i++) expect(run.press(on(30)).verdict).toBe('wrong');
    expect(run.lit()).toEqual([first.item.answer[0]]);
    expect(run.heardNow()!.id).toBe(first.id);
    expect(run.press(on(first.item.answer[0]!)).verdict).toBe('right');
    expect(run.press(on(first.item.answer[1]!))).toEqual({ verdict: 'picked' });
    expect(run.heardNow()).toBeNull();
    expect(run.press(on(60)).verdict).toBe('ignored');
    expect(run.current()!.played).toBe(2);
    expect(run.settle()).toMatchObject({ verdict: 'right', itemDone: true });
    expect(run.settle()).toEqual({ verdict: 'ignored' });
    expect(run.heardNow()!.id).not.toBe(first.id);
  });

  it('is asked in the lesson only, not by Kiur or in a test', () => {
    expect(staysInLesson(itemsSchema.parse(NOTES))).toBe(true);
    expect(staysInLesson(itemsSchema.parse({ kind: 'step', semitones: 1, direction: 'up' }))).toBe(false);
  });
});

describe('a phrase played from memory (ft_1_39.AC17)', () => {
  const MEMORY = { kind: 'read', memory: true, of: [{ notes: 'C4 D4 E4' }, { notes: 'E4 D4 C4' }] };
  it('starts over at a wrong key, and stays where it is at a wrong first key', () => {
    const run = new LessonRun(lesson(step('check', MEMORY, { count: 2 })), 's');
    const { answer, memory } = run.current()!;
    expect(memory).toBe(true);
    run.press(on(30));
    expect(run.current()!.played).toBe(0);
    run.press(on(answer[0]!));
    run.press(on(answer[1]!));
    expect(run.current()!.played).toBe(2);
    expect(run.press(on(30)).verdict).toBe('wrong');
    expect(run.current()!.played).toBe(0);
    for (const midi of answer) expect(run.press(on(midi)).verdict).toBe('right');
    expect(run.checkScore()).toMatchObject({ firstTry: 0 });
  });
});
