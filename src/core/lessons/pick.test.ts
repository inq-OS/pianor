// Covers core_17 rule 11: a question answered by picking the right one of three.
import { describe, expect, it } from 'vitest';
import type { NoteEvent } from '../judge/types';
import { pickedNotes } from './pick';
import { keyboardOn, keyboardRange } from './keyboard';
import { LESSON_RULES, LessonRun } from './run';
import { lessonSourceSchema } from './source';
import { checkVariant } from './variant';

const on = (midi: number): NoteEvent => ({ kind: 'on', midi, velocity: 90, timeMs: 0, source: 'test' });
const lesson = (...steps: object[]) => lessonSourceSchema.parse({ schemaVersion: 2, id: 'mine', version: 1, topic: 'D1', needs: [], steps });
const words = { of: 'words', options: [{ text: 'major' }, { text: 'minor' }, { text: 'diminished' }], right: 1 };
const chords = { of: 'staff', options: [{ notes: [60, 64, 67], chords: [3] }, { notes: [60, 63, 67], chords: [3] }, { notes: [60, 64, 68], chords: [3] }], right: 1 };
const told = { id: 'told', kind: 'explain', blocks: [{ type: 'say', text: 'C minor' }] };
const end = { id: 'end', kind: 'explain', blocks: [{ type: 'say', text: 'Good' }] };
const question = (pick: object, more: object = {}, ...blocks: object[]) => ({ id: 'which', kind: 'copy', blocks: [...blocks, { type: 'task', pick }], ...more });
const start = (pick: object, more: object = {}, ...blocks: object[]) => new LessonRun(lesson(question(pick, more, ...blocks), end), 's');
const places = (run: LessonRun) => run.picks()!.options.map((o) => o.place);

describe('a question answered by picking one of three', () => {
  it('goes on at the right one, and pays and records nothing: one in three is luck', () => {
    const run = start(words);
    expect([...places(run)].sort()).toEqual([0, 1, 2]);
    expect(run.pick(1)).toEqual({ verdict: 'picked' });
    // it stands as right until it was shown, and a second press meanwhile does nothing
    expect(run.picks()!.options.find((o) => o.right)!.place).toBe(1);
    expect(run.pick(0).verdict).toBe('ignored');
    expect(run.playing()!.ref).toBe('which');
    expect(run.settle()).toMatchObject({ verdict: 'right', stepDone: true });
    expect(run.playing()!.ref).toBe('end');
    expect(run.xp()).toBe(0);
    expect(run.takeEvidence('2000-01-01T00:00:00.000Z')).toEqual([]);
  });

  it('asks again in another order after a wrong one, and lights the right one once it is not found', () => {
    const run = start(words);
    for (let i = 0; i < LESSON_RULES.pickLit; i++) {
      const before = places(run);
      expect(run.picks()!.options.some((o) => o.lit)).toBe(false);
      expect(run.pick(0)).toEqual({ verdict: 'missed' });
      expect(run.picks()!.options.find((o) => o.wrong)!.place).toBe(0);
      expect(places(run)).toEqual(before);
      expect(run.pick(1).verdict).toBe('ignored');
      expect(run.settle()).toEqual({ verdict: 'ignored' });
      expect(places(run)).not.toEqual(before);
    }
    expect(run.picks()!.options.find((o) => o.lit)!.place).toBe(1);
    expect(run.pick(1).verdict).toBe('picked');
  });

  it('takes the step\'s wrong way', () => {
    const run = new LessonRun(lesson(told, question(words, { way: { wrong: 'told' } }), end), 's');
    run.next();
    expect(run.pick(2)).toEqual({ verdict: 'missed', away: true });
    run.settle();
    expect(run.playing()!.ref).toBe('which');
    run.leave();
    expect(run.playing()!.ref).toBe('told');
  });

  it('is answered by playing one of its answers of notes, a chord\'s keys in any order', () => {
    const run = start(chords);
    // a slip no answer has begins anew
    for (const midi of [60, 62, 67, 60]) expect(run.press(on(midi)).verdict).toBe('ignored');
    expect(run.press(on(63))).toEqual({ verdict: 'picked' });
    const missed = start(chords);
    for (const midi of [60, 64]) missed.press(on(midi));
    expect(missed.press(on(68)).verdict).toBe('missed');
    expect(missed.press(on(60)).verdict).toBe('ignored');
    expect(start(words).press(on(60)).verdict).toBe('ignored');
  });

  it('shows only the step\'s own staff, and lights no key of its own accord', () => {
    const run = start(words, {}, { type: 'staff', notes: [60, 63, 67], chords: [3], marks: [] });
    expect(run.current()!.shown).toEqual([60, 63, 67]);
    expect(run.lit()).toEqual([]);
    expect(run.awaited()).toBeNull();
    expect(keyboardOn(run.playing()!)).toBe(false);
    expect(start(words).current()!.shown).toEqual([]);
  });

  it('has every key of its answers on the small keyboards', () => {
    const range = keyboardRange(start({ of: 'keys', options: [{ notes: [48, 52, 55] }, { notes: [48, 51, 55] }, { notes: [60, 64, 67] }], right: 0 }, {}, { type: 'staff', notes: [60, 64, 67], chords: [3], marks: [] }).all());
    expect(range.low).toBeLessThanOrEqual(48);
    expect(range.high).toBeGreaterThanOrEqual(67);
  });

  it('refuses answers that are not of its kind, and other than three', () => {
    expect(() => start({ ...words, of: 'keys' })).toThrow();
    expect(() => start({ ...words, options: words.options.slice(1) })).toThrow();
  });

  it('is not a played step: a lesson that only picks lacks one (AX-0)', () => {
    const check = { kind: 'check', blocks: [{ type: 'task', items: { kind: 'step', semitones: 1, direction: 'up' }, count: 1 }] };
    expect(checkVariant(lesson(question(words), check), [])).toBe('it leaves no played step');
  });

  it('gives a recall card the right answer\'s notes to play, and none of words', () => {
    const task = lesson(question(chords)).steps[0]!.blocks[0]!;
    expect(task.type === 'task' && pickedNotes(task)).toEqual({ notes: [60, 63, 67], chords: [3] });
    const said = lesson(question(words)).steps[0]!.blocks[0]!;
    expect(said.type === 'task' && pickedNotes(said)).toBeNull();
  });
});
