// Covers core_17 rule 11: questions of the teacher's own, and a step's ways on.
import { describe, expect, it } from 'vitest';
import type { NoteEvent } from '../judge/types';
import { endlessRing } from './flow';
import { LESSON_RULES, LessonRun } from './run';
import { lessonSourceSchema } from './source';

const on = (midi: number): NoteEvent => ({ kind: 'on', midi, velocity: 90, timeMs: 0, source: 'test' });
const ask = (notes: number[], more: object = {}) => ({ type: 'task', ask: { notes, chords: [notes.length], ...more } });
const lesson = (...steps: object[]) => lessonSourceSchema.parse({ schemaVersion: 2, id: 'mine', version: 1, topic: 'D1', needs: [], steps });
const told = { id: 'told', kind: 'explain', blocks: [{ type: 'say', text: 'C minor has E flat' }] };
const question = (way?: object, more?: object) => ({ id: 'minor', kind: 'copy', blocks: [{ type: 'say', text: 'Play C minor' }, ask([60, 63, 67], more)], ...(way ? { way } : {}) });
const end = { id: 'end', kind: 'explain', blocks: [{ type: 'say', text: 'Good' }] };
const refs = (run: LessonRun) => run.playing()?.ref ?? 'done';

describe('a question of the teacher\'s own', () => {
  it('is played on the keys, with nothing on the staff or the keys to give it away', () => {
    const run = new LessonRun(lesson(question()), 's');
    expect(run.current()!.shown).toEqual([]);
    expect(run.lit()).toEqual([]);
    for (const midi of [67, 60]) expect(run.press(on(midi)).verdict).toBe('right');
    expect(run.press(on(63))).toMatchObject({ verdict: 'right', stepDone: true });
    expect(run.step()).toBe('done');
  });

  it('is taken in any octave where the teacher lets it, the whole answer in the octave it is begun in', () => {
    const run = new LessonRun(lesson(question(undefined, { anyOctave: true })), 's');
    expect(run.press(on(51)).verdict).toBe('right');
    expect(run.press(on(60)).verdict).toBe('wrong');
    for (const midi of [48, 55]) run.press(on(midi));
    expect(run.step()).toBe('done');
    expect(new LessonRun(lesson(question()), 's').press(on(48)).verdict).toBe('wrong');
  });

  it('refuses strikes that do not add up to its notes', () => {
    expect(() => lesson({ kind: 'copy', blocks: [{ type: 'task', ask: { notes: [60, 64], chords: [3] } }] })).toThrow();
  });
});

describe('a step\'s ways on', () => {
  const run = () => { const made = new LessonRun(lesson(told, question({ wrong: 'told' }), end), 's'); made.next(); return made; };
  const right = (made: LessonRun) => { for (const midi of [60, 63, 67]) made.press(on(midi)); };

  it('a right answer goes on to the next step', () => {
    const made = run();
    right(made);
    expect(refs(made)).toBe('end');
  });

  it('a wrong answer goes its way once it was shown, at most so many times; then the answer is lit and it is played until right', () => {
    const made = run();
    for (let i = 0; i < LESSON_RULES.wrongWays; i++) {
      expect(made.press(on(64))).toMatchObject({ verdict: 'wrong', away: true });
      expect(refs(made)).toBe('minor');
      expect(made.press(on(60)).verdict).toBe('ignored');
      made.leave();
      expect(refs(made)).toBe('told');
      expect(made.replaying()).toBe(false);
      made.next();
      expect(refs(made)).toBe('minor');
    }
    expect(made.lit()).toEqual([60, 63, 67]);
    expect(made.press(on(64))).not.toHaveProperty('away');
    right(made);
    expect(refs(made)).toBe('end');
    expect(made.takeEvidence('2000-01-01T00:00:00.000Z')).toHaveLength(LESSON_RULES.wrongWays + 1);
  });

  it('a recap out of the line comes back by its own way, and a right answer passes it by', () => {
    const steps = [question({ wrong: 'recap', right: 'end' }), { ...told, id: 'recap', way: { right: 'minor' } }, end];
    const clean = new LessonRun(lesson(...steps), 's');
    right(clean);
    expect(refs(clean)).toBe('end');
    const missed = new LessonRun(lesson(...steps), 's');
    missed.press(on(64));
    missed.leave();
    expect(refs(missed)).toBe('recap');
    missed.next();
    expect(refs(missed)).toBe('minor');
  });

  it('a step of several questions is played to its end before a miss takes the wrong way', () => {
    const several = { id: 'three', kind: 'copy', blocks: [{ type: 'task', items: { kind: 'step', semitones: 1, direction: 'up' }, count: 3 }], way: { wrong: 'told' } };
    const check = { kind: 'check', blocks: [{ type: 'task', items: { kind: 'step', semitones: 1, direction: 'up' }, count: 1 }] };
    const made = new LessonRun(lesson(told, several, check), 's');
    made.next();
    expect(made.press(on(made.current()!.answer[0]! + 6))).not.toHaveProperty('away');
    while (refs(made) === 'three') made.press(on(made.current()!.answer[made.current()!.played]!));
    expect(refs(made)).toBe('told');
  });

  it('a done step played again by a press comes back to where the lesson was, whatever its ways', () => {
    const made = run();
    right(made);
    made.replay(1);
    expect(made.press(on(64))).not.toHaveProperty('away');
    right(made);
    expect(refs(made)).toBe('end');
  });

  it('a way to a step that is not there is none', () => {
    const made = new LessonRun(lesson(question({ wrong: 'gone', right: 'gone' }), end), 's');
    expect(made.press(on(64))).not.toHaveProperty('away');
    right(made);
    expect(refs(made)).toBe('end');
  });
});

describe('a ring that would never end', () => {
  it('is one of right ways alone; one with a question\'s wrong way in it ends', () => {
    expect(endlessRing(lesson(told, question({ wrong: 'told' }), end))).toBeNull();
    expect(endlessRing(lesson(question({ wrong: 'recap', right: 'end' }), { ...told, id: 'recap', way: { right: 'minor' } }, end))).toBeNull();
    expect(endlessRing(lesson(told, question(), { ...end, way: { right: 'minor' } }))).toEqual([1, 2, 1]);
  });
});
