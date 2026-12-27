// Covers ft_1_39.AC3, ft_1_39.AC4, ft_1_39.AC5.
import { describe, expect, it } from 'vitest';
import { flatPay, lineXp } from '../progression/playXp';
import catalogJson from '../../../content/lessons/catalog.json';
import halfStep from '../../../content/lessons/half-step.json';
import harmonicMinor from '../../../content/lessons/harmonic-minor.json';
import majorScale from '../../../content/lessons/major-scale.json';
import melodicMinor from '../../../content/lessons/melodic-minor.json';
import pentatonicScales from '../../../content/lessons/pentatonic-scales.json';
import triads from '../../../content/lessons/triads.json';
import fromMemory from '../../../content/lessons/playing-from-memory.json';
import trebleStaff from '../../../content/lessons/treble-staff.json';
import type { NoteEvent } from '../judge/types.ts';
import { noteName } from '../chart/pitch.ts';
import { lessonChart } from './chart.ts';
import { strikeLeft } from './strikes.ts';
import { strings } from '../text/strings.ts';
import { loadCatalog } from './catalog.ts';
import { loadLessons, type Lesson } from './lesson.ts';
import { lessonSourceSchema } from './source.ts';
import { awaitsShown, LESSON_RULES, LessonRun, staffItem, staffsItem, type LessonPress } from './run.ts';

const [lesson] = loadLessons([halfStep], loadCatalog(catalogJson), (k) => k in strings) as [Lesson];
const source = lessonSourceSchema.parse(halfStep);
const on = (midi: number): NoteEvent => ({ kind: 'on', midi, velocity: 90, timeMs: 0, source: 'test' });

/** Plays the awaited notes of the current item, right. */
function playRight(run: LessonRun) {
  const item = run.current();
  if (!item) throw new Error('nothing awaited');
  let last: LessonPress = { verdict: 'ignored' };
  for (const midi of item.answer.slice(item.played)) last = run.press(on(midi));
  return last;
}
/** A key that is not the awaited one and not its neighbour. */
const wrongFor = (run: LessonRun) => run.current()!.answer[run.current()!.played]! + 5;

/** A run moved on to `step`, every step before it played right. */
function runAt(step: 'copy' | 'pitfall' | 'try' | 'playAlong' | 'check', seed = 'seed', of: unknown = halfStep): LessonRun {
  const run = new LessonRun(lessonSourceSchema.parse(of), seed);
  run.next();
  while (run.step() !== step) playRight(run);
  return run;
}

describe('what a lesson awaits, for the power user\'s auto-player (ft_1_57.AC5)', () => {
  it('ft_1_57.AC5 is the next answer key, under an id that changes with every right key and step, none on a watched step or when done', () => {
    const run = new LessonRun(source, 'seed');
    expect(run.awaited()).toBeNull(); // the show is watched
    run.next();
    const ids = new Set<string>();
    let presses = 0;
    while (run.step() !== 'done' && presses < 500) {
      const awaited = run.awaited();
      if (!awaited) {
        run.next();
        continue;
      }
      expect(ids.has(awaited.id)).toBe(false);
      ids.add(awaited.id);
      expect(run.press(on(awaited.key)).verdict).toBe('right');
      presses++;
    }
    expect(run.step()).toBe('done');
    expect(run.awaited()).toBeNull();
  });

  it('ft_1_57.AC5 keeps its ids apart when Try deals a new batch of items after a miss breaks the run', () => {
    const run = runAt('try');
    const ids = new Set<string>();
    for (let i = 0; i < 60 && run.step() === 'try'; i++) {
      const awaited = run.awaited()!;
      // a miss now and then keeps Try going, batch after batch
      if (i % 4 === 3) run.press(on(wrongFor(run)));
      expect(ids.has(awaited.id), awaited.id).toBe(false);
      ids.add(awaited.id);
      run.press(on(awaited.key));
    }
    expect(ids.size).toBeGreaterThan(run.current() ? 4 : 0);
  });
});

describe('a lesson runs its six steps in order (ft_1_39.AC3)', () => {
  it('ft_1_39.AC3 goes show, copy, pitfall, try, play-along, check, done', () => {
    const run = new LessonRun(source, 's');
    const seen = [run.step()];
    expect(run.current()).toBeNull();
    run.next();
    while (run.step() !== 'done') {
      if (seen.at(-1) !== run.step()) seen.push(run.step());
      playRight(run);
    }
    expect([...seen, 'done']).toEqual(['show', 'copy', 'pitfall', 'try', 'playAlong', 'check', 'done']);
  });

  it('ft_1_39.AC3 Copy asks for the notes Kiur showed, one by one, and a wrong key does not move on', () => {
    const run = runAt('copy');
    expect(run.current()!.answer).toEqual(lesson.show.notes);
    expect(run.press(on(wrongFor(run)))).toMatchObject({ verdict: 'wrong' });
    expect(run.current()!.slipped).toEqual([run.current()!.played]);
    expect(run.current()!.played).toBe(0);
    expect(run.press(on(lesson.show.notes[0]!))).toMatchObject({ verdict: 'right' });
    expect(run.current()!.played).toBe(1);
  });

  it(`ft_1_39.AC3 Try ends only after ${LESSON_RULES.tryRun} clean items in a row; a wrong key empties the run`, () => {
    const run = runAt('try');
    for (let i = 0; i < LESSON_RULES.tryRun - 1; i++) playRight(run);
    expect(run.cleanRun()).toBe(LESSON_RULES.tryRun - 1);
    run.press(on(wrongFor(run)));
    expect(run.cleanRun()).toBe(0);
    playRight(run); // the item with the mistake is finished, but it was not clean
    expect(run.cleanRun()).toBe(0);
    for (let i = 0; i < LESSON_RULES.tryRun - 1; i++) playRight(run);
    expect(run.step()).toBe('try');
    expect(playRight(run)).toMatchObject({ verdict: 'right', stepDone: true });
    expect(run.step()).toBe('playAlong');
  });

  it("ft_1_39.AC3 a wrong key with the reason of the lesson's pitfall brings the pitfall card back", () => {
    const run = runAt('try');
    const awaited = run.current()!.answer[0]!;
    expect(run.press(on(awaited + 1))).toMatchObject({ verdict: 'wrong', reason: 'neighbour-key', pitfall: true });
    expect(run.press(on(awaited + 7))).toMatchObject({ verdict: 'wrong', pitfall: false });
  });

  it('ft_0_10.AC10 gives theory XP for the line played after the show, once, and none for the show', () => {
    const run = new LessonRun(source, 'xp');
    run.next();
    expect(run.xp()).toBe(0);
    playRight(run);
    expect(run.xp()).toBe(lineXp({ notes: lesson.show.notes, ms: lesson.show.notes.map(() => 0), misses: 0 }));
    expect(run.xp()).toBeLessThan(lesson.show.notes.length);
  });

  it('ft_0_10.AC10 a finished item is paid once by the pay of the run, by the lesson and its notes, with its wrong keys', () => {
    const asked: { key: string; misses: number; notes: readonly number[] }[] = [];
    const run = new LessonRun(source, 'xp', (key, line) => { asked.push({ key, misses: line.misses, notes: line.notes }); return 1; });
    run.next();
    run.press(on(run.current()!.answer[0]! + 1));
    playRight(run);
    expect(asked).toEqual([{ key: `lesson:${lesson.id}:${lesson.show.notes.join('-')}`, misses: 1, notes: lesson.show.notes }]);
    expect(run.xp()).toBe(1);
  });
});

describe('what is asked of the student (ft_1_39.AC3, ft_1_39.AC5)', () => {
  it('ft_1_39.AC3 brings the pitfall card back where steps or a scale are asked, and not over notes to read', () => {
    const neighbour = (of: unknown) => {
      const run = runAt('try', 'seed', of);
      return run.press(on(run.current()!.answer[0]! + 1));
    };
    expect(neighbour(halfStep)).toMatchObject({ reason: 'neighbour-key', pitfall: true });
    expect(neighbour(majorScale)).toMatchObject({ reason: 'neighbour-key', pitfall: true });
    // a scale asked up and down has more than the card's one step to miss
    expect(neighbour(harmonicMinor)).toMatchObject({ reason: 'neighbour-key', pitfall: true });
    expect(neighbour(melodicMinor)).toMatchObject({ reason: 'neighbour-key', pitfall: false });
    // the card shows another scale than the one asked by name
    expect(neighbour(pentatonicScales)).toMatchObject({ reason: 'neighbour-key', pitfall: false });
    expect(neighbour(trebleStaff)).toMatchObject({ reason: 'neighbour-key', pitfall: false });
  });

  it('ft_1_39.AC5 waits on a scale\'s tonic until it is played, and never on a step\'s given note', () => {
    const scale = runAt('check', 'seed', majorScale);
    expect(awaitsShown(scale.current()!)).toBe(true);
    scale.press(on(scale.current()!.answer[0]!));
    expect(awaitsShown(scale.current()!)).toBe(false);
    expect(awaitsShown(runAt('check').current()!)).toBe(false);
  });
});

describe('the help fades in Try (ft_1_39.AC4)', () => {
  it('ft_1_39.AC4 lights the awaited key at once, then only after two wrong presses, then only when the student is stuck', () => {
    const run = runAt('try');
    const fade = LESSON_RULES.fade;
    for (let clean = 0; clean < fade.litUntil; clean++) {
      expect(run.lit()).toEqual([run.current()!.answer[0]]);
      playRight(run);
    }
    for (let clean = fade.litUntil; clean < fade.afterWrongUntil; clean++) {
      expect(run.lit()).toEqual([]);
      run.press(on(wrongFor(run)));
      expect(run.lit()).toEqual([]);
      run.press(on(wrongFor(run)));
      expect(run.lit()).toEqual([run.current()!.answer[0]]);
      playRight(run);
    }
    // the mistakes above emptied the run, so this is still Try, now with no light at all
    expect(run.step()).toBe('try');
    run.press(on(wrongFor(run)));
    run.press(on(wrongFor(run)));
    run.press(on(wrongFor(run)));
    expect(run.lit()).toEqual([]);
    run.press(on(wrongFor(run)));
    expect(run.lit()).toEqual([run.current()!.answer[0]]);
  });

  it('ft_1_39.AC5 counts the items of the check as they come, and nothing in Try', () => {
    expect(runAt('try').counted()).toBeNull();
    const check = runAt('check');
    expect(check.counted()).toEqual({ at: 1, of: check.playing()!.task!.count });
    playRight(check);
    expect(check.counted()?.at).toBe(2);
  });

  it('ft_1_39.AC4 lights every awaited key in Copy and the pitfall, and none in the play-along', () => {
    const copy = runAt('copy');
    expect(copy.lit()).toEqual([copy.current()!.answer[0]]);
    const pitfall = runAt('pitfall');
    expect(pitfall.lit()).toEqual([pitfall.current()!.answer[0]]);
    expect(runAt('playAlong').lit()).toEqual([]);
  });
});

describe('the check and its medal (ft_1_39.AC5)', () => {
  it(`ft_1_39.AC5 asks ${lesson.check.count} items with no light, and all right the first time is gold`, () => {
    const run = runAt('check');
    expect(run.lit()).toEqual([]);
    run.press(on(wrongFor(run)));
    run.press(on(wrongFor(run)));
    run.press(on(wrongFor(run)));
    expect(run.lit()).toEqual([]);
    const clean = runAt('check', 'gold');
    while (clean.step() === 'check') playRight(clean);
    expect(clean.checkScore()).toEqual({ firstTry: lesson.check.count, of: lesson.check.count });
    expect(clean.medal()).toBe('gold');
  });

  it('ft_1_39.AC5 counts an item with a wrong key as not right the first time: one or two silver, more bronze', () => {
    const medalAfter = (misses: number) => {
      const run = runAt('check', `m${misses}`);
      let missed = 0;
      while (run.step() === 'check') {
        if (missed < misses) {
          run.press(on(wrongFor(run)));
          missed += 1;
        }
        playRight(run);
      }
      return run.medal();
    };
    expect(medalAfter(1)).toBe('silver');
    expect(medalAfter(2)).toBe('silver');
    expect(medalAfter(3)).toBe('bronze');
  });

  it('has no medal before the check is finished', () => {
    expect(runAt('check').medal()).toBeNull();
  });
});

describe('a lesson writes its evidence (core_14 rule 2, ft_1_39 slice 2)', () => {
  it('core_14.AC2 writes one record per finished step with a play: its topic, items, first tries and median answer time', () => {
    let clock = 0;
    const run = new LessonRun(source, 'seed', flatPay, () => clock);
    run.next();
    expect(run.takeEvidence('1998-11-17T10:00:00.000Z')).toEqual([]);
    // Copy: one item, its notes played a second apart
    clock = 1000;
    while (run.step() === 'copy') {
      clock += 1000;
      run.press(on(run.current()!.answer[run.current()!.played]!));
    }
    const [copy] = run.takeEvidence('1998-11-17T10:01:00.000Z');
    expect(copy).toEqual({ at: '1998-11-17T10:01:00.000Z', topics: ['D1'], source: 'lesson', ref: 'half-step#copy', items: 1, firstTry: 1, latencyMs: clock });
    expect(run.takeEvidence('1998-11-17T10:01:00.000Z')).toEqual([]);
  });

  it('core_14.AC2 counts a step\'s wrong keys as items not right the first time, and the check\'s record matches its medal', () => {
    const run = runAt('check');
    expect(run.takeEvidence('x').map((e) => e.ref)).toEqual(['half-step#copy', 'half-step#pitfall', 'half-step#try', 'half-step#playAlong']);
    run.press(on(wrongFor(run)));
    while (run.step() === 'check') playRight(run);
    const [check] = run.takeEvidence('1998-11-17T10:09:00.000Z');
    expect(check).toMatchObject({ ref: 'half-step#check', items: lesson.check.count, firstTry: lesson.check.count - 1 });
    expect(run.medal()).toBe('silver');
  });

  it('a step left halfway writes nothing for it', () => {
    const run = runAt('try');
    run.takeEvidence('x');
    playRight(run);
    expect(run.takeEvidence('x')).toEqual([]);
  });
});

describe('a lesson a teacher wrote plays as written (ft_1_43.AC2)', () => {
  const mine = lessonSourceSchema.parse({
    schemaVersion: 2, id: 'my-chords', version: 3, topic: 'D1', needs: [],
    steps: [
      { kind: 'explain', blocks: [{ type: 'say', text: 'Major is 1 3 5.' }, { type: 'note', text: 'Go slowly.', teacherOnly: true }, { type: 'staff', notes: [60, 64, 67], marks: [] }] },
      { kind: 'listen', blocks: [{ type: 'sound', notes: [60, 63, 67], shown: false }, { type: 'task' }] },
      { kind: 'copy', blocks: [{ type: 'keys', notes: [62] }, { type: 'task' }] },
      { kind: 'recap', blocks: [{ type: 'task' }] },
      { kind: 'check', blocks: [{ type: 'task', items: { kind: 'step', semitones: 1, direction: 'up' }, count: 2 }] },
    ],
  });

  it('leaves out ties and slurs that a change of the notes left behind', () => {
    const over = (notes: number[]) => lessonSourceSchema.parse({ ...mine, steps: [{ kind: 'explain', blocks: [{ type: 'staff', notes, marks: [], ties: [2], slurs: [[0, 1]] }] }] });
    expect(new LessonRun(over([60, 62, 64]), 's').playing()!.staff).toMatchObject({ ties: [2], slurs: [[0, 1]] });
    const left = new LessonRun(over([60, 62]), 's').playing()!.staff!;
    expect([left.ties, left.slurs]).toEqual([undefined, undefined]);
  });

  it('ft_1_39.AC12 writes a new key where a bar starts, and leaves it out with its marks where the staff changed under it', () => {
    const over = (more: object) => lessonSourceSchema.parse({ ...mine, steps: [{ kind: 'explain', blocks: [{ type: 'staff', notes: [67, 66, 69, 67, 65, 69, 70, 65], names: 'G4 F#4 A4 G4 F4 A4 Bb4 F4', fifths: 1, change: [4, -1], marks: [{ from: 1, to: 1, kind: 'sharp' }, { from: 6, to: 6, kind: 'flat' }], ...more }] }] });
    const staff = new LessonRun(over({}), 's').playing()!.staff!;
    expect(staff.marks).toHaveLength(2);
    expect(lessonChart({ ...staffItem(staff), played: 0 }, false).keyMap).toMatchObject([{ fifths: 1 }, { tick: 1920, fifths: -1 }]);
    const left = new LessonRun(over({ chords: [2, 2, 2, 2] }), 's').playing()!.staff!;
    expect([left.change, left.marks.map((mark) => mark.kind)]).toEqual([undefined, ['sharp']]);
  });

  it('ft_1_43.AC2 goes through its own steps in order, the watched one by next', () => {
    const run = new LessonRun(mine, 's');
    expect(run.count()).toBe(5);
    expect(run.step()).toBe('explain');
    expect(run.playing()!.say).toBe('Major is 1 3 5.');
    expect(run.current()).toBeNull();
    run.next();
    expect(run.step()).toBe('listen');
    // the sound is asked back without being shown
    expect(run.current()).toMatchObject({ shown: [], answer: [60, 63, 67] });
    run.next();
    expect(run.step()).toBe('listen');
    playRight(run);
    // a keys block lights its keys, and they are what is played when the step has no staff of its own
    expect(run.step()).toBe('copy');
    expect(run.current()!.answer).toEqual([62]);
    expect(run.lit()).toEqual([62]);
    playRight(run);
    // a task with nothing of its own plays the last staff before it
    expect(run.current()!.answer).toEqual([60, 64, 67]);
    playRight(run);
    expect(run.step()).toBe('check');
    expect(run.checkScore()).toEqual({ firstTry: 0, of: 2 });
    playRight(run);
    playRight(run);
    expect(run.step()).toBe('done');
    expect(run.medal()).toBe('gold');
  });

  it('ft_1_43.AC2 a teacher-only note is never in the step the student plays', () => {
    expect(new LessonRun(mine, 's').playing()!.say).not.toContain('slowly');
  });

  it('ft_1_43 rule 7: sent back to an earlier step by the teacher, the lesson goes on to the step after it, not to where it had been', () => {
    const run = new LessonRun(source, 'seed');
    run.startAt(5);
    run.startAt(1);
    while (run.at() === 1) playRight(run);
    expect(run.at()).toBe(2);
  });

  it('ft_1_43 rule 3: Play this step starts the lesson at the chosen step', () => {
    const run = new LessonRun(mine, 's');
    run.startAt(4);
    expect(run.step()).toBe('check');
    expect(run.asked()).toBe(true);
    run.startAt(99);
    expect(run.step()).toBe('check');
  });

  it('ft_1_43.AC2 a lesson with no check ends with no medal', () => {
    const run = new LessonRun(lessonSourceSchema.parse({ ...mine, steps: [mine.steps[0]!] }), 's');
    run.next();
    expect(run.step()).toBe('done');
    expect(run.medal()).toBeNull();
    expect(run.checkScore()).toEqual({ firstTry: 0, of: 0 });
  });
});

describe('finger marks step by step (ft_1_44 slice 1)', () => {
  const chord = (notes: [number, number][], mode?: 'add' | 'replace' | 'fade') => ({ type: 'fingers' as const, marks: notes.map(([midi, finger]) => ({ midi, finger })), ...(mode ? { mode } : {}) });
  const chords = lessonSourceSchema.parse({
    schemaVersion: 2, id: 'my-chords', version: 1, topic: 'C1', needs: [],
    steps: [
      { kind: 'explain', blocks: [{ type: 'say', text: 'Look.' }] },
      { kind: 'show', blocks: [chord([[60, 1], [64, 3], [67, 5]])] },
      { kind: 'show', blocks: [chord([[60, 1], [65, 2], [69, 5]], 'fade')] },
      { kind: 'show', blocks: [chord([[59, 1], [62, 2], [67, 5]], 'replace')] },
      { kind: 'explain', blocks: [{ type: 'say', text: 'Again.' }] },
    ],
  });

  it('ft_1_44.AC2 each step with marks is one chord of the progression; the step in focus counts the chords so far and sets the mode', () => {
    const run = new LessonRun(chords, 'seed');
    expect(run.fingers()).toBeNull();
    run.next();
    expect(run.fingers()).toMatchObject({ focus: 1, mode: 'fade' });
    expect(run.fingers()!.chords).toHaveLength(3);
    run.next();
    expect(run.fingers()).toMatchObject({ focus: 2, mode: 'fade' });
    run.next();
    expect(run.fingers()).toMatchObject({ focus: 3, mode: 'replace' });
    // a step with no marks of its own keeps the picture of the last one
    run.next();
    expect(run.fingers()).toMatchObject({ focus: 3, mode: 'replace' });
    run.next();
    expect(run.step()).toBe('done');
    expect(run.fingers()).toBeNull();
  });

  it('a teacher-only fingers block is not shown to the student', () => {
    const hidden = lessonSourceSchema.parse({ ...chords, steps: [{ kind: 'show', blocks: [{ ...chord([[60, 1]]), teacherOnly: true }] }] });
    expect(new LessonRun(hidden, 'seed').fingers()).toBeNull();
  });
});

describe('a sound heard, not shown (ft_1_44 rule 8)', () => {
  it('ft_1_44.AC5 a hidden sound is asked back by ear: nothing on the staff, no key lit, no finger mark', () => {
    const ear = lessonSourceSchema.parse({
      schemaVersion: 2, id: 'my-ear', version: 1, topic: 'D1', needs: [],
      steps: [{ kind: 'listen', blocks: [{ type: 'sound', notes: [60, 64, 67], shown: false }, { type: 'task' }] }],
    });
    const run = new LessonRun(ear, 's');
    expect(run.playing()!.sound).toEqual({ notes: [60, 64, 67], shown: false });
    expect(run.current()).toMatchObject({ shown: [], answer: [60, 64, 67] });
    expect(run.lit()).toEqual([]);
    expect(run.fingers()).toBeNull();
  });
});

describe('a done step played again', () => {
  it('ft_1_39.AC7 goes back to the step it was on when the step ends, and only a done step can be played again', () => {
    const run = runAt('try');
    const at = run.at();
    expect(run.replay(at)).toBe(false);
    expect(run.replay(at + 1)).toBe(false);
    expect(run.replay(1)).toBe(true);
    expect(run.step()).toBe('copy');
    expect(run.furthest()).toBe(at);
    playRight(run);
    expect(run.step()).toBe('try');
    // a watched step too
    expect(run.replay(0)).toBe(true);
    run.next();
    expect(run.step()).toBe('try');
  });

  it('ft_1_39.AC7 from the end goes back to the end, with the check\'s medal as it was', () => {
    const run = runAt('check');
    while (run.step() === 'check') playRight(run);
    expect(run.replay(1)).toBe(true);
    playRight(run);
    expect(run.step()).toBe('done');
    expect(run.medal()).toBe('gold');
    expect(run.checkScore()).toEqual({ firstTry: 8, of: 8 });
  });

  it('ft_1_39.AC7 the ended check begun again and left keeps its score beside its medal', () => {
    const run = runAt('check');
    const check = run.at();
    while (run.step() === 'check') playRight(run);
    expect(run.replay(check)).toBe(true);
    playRight(run);
    expect(run.checkScore()).toEqual({ firstTry: 1, of: 8 });
    expect(run.replay(1)).toBe(true);
    playRight(run);
    expect(run.step()).toBe('done');
    expect(run.medal()).toBe('gold');
    expect(run.checkScore()).toEqual({ firstTry: 8, of: 8 });
  });

  it('ft_1_39.AC7 a check left halfway for an earlier step goes on where it was, whether that step was finished or not', () => {
    const run = runAt('check');
    playRight(run);
    playRight(run);
    const asked = run.current()!.answer;
    expect(run.replaying()).toBe(false);
    run.press(on(wrongFor(run)));
    run.replay(1);
    expect(run.replaying()).toBe(true);
    // from one done step to another, then back by its own number
    run.replay(2);
    expect(run.resume()).toBe(true);
    expect(run.resume()).toBe(false);
    expect(run.step()).toBe('check');
    expect(run.current()).toMatchObject({ answer: asked, played: 0 });
    expect(run.checkScore()).toEqual({ firstTry: 2, of: 8 });
    run.replay(1);
    playRight(run);
    expect(run.step()).toBe('check');
    // the item missed before is still not right the first time, the rest are
    while (run.step() === 'check') playRight(run);
    expect(run.checkScore()).toEqual({ firstTry: 7, of: 8 });
  });

  it('ft_1_39.AC7 Try left halfway keeps its clean items in a row', () => {
    const run = runAt('try');
    playRight(run);
    playRight(run);
    run.replay(1);
    playRight(run);
    expect(run.step()).toBe('try');
    expect(run.cleanRun()).toBe(2);
  });

  it('ft_1_39.AC7 the ended check begun again asks other items', () => {
    const run = runAt('check');
    const check = run.at();
    const first = [...Array(8)].map(() => { const item = run.current()!.answer.join(); playRight(run); return item; });
    run.replay(check);
    const second = [...Array(8)].map(() => { const item = run.current()!.answer.join(); playRight(run); return item; });
    expect(second).not.toEqual(first);
  });
});

describe('a lesson on chords (ft_1_39.AC12)', () => {
  it('ft_1_39.AC12 lights every key of the chord that is left, takes them in any order, and a wrong key counts once', () => {
    const run = runAt('try', 'seed', triads);
    const [root, third, fifth] = run.current()!.answer as [number, number, number];
    expect(awaitsShown(run.current()!)).toBe(false);
    expect(run.lit()).toEqual([root, third, fifth]);
    expect(run.press(on(fifth)).verdict).toBe('right');
    expect(run.lit()).toEqual([root, third]);
    expect(run.press(on(root + 1)).verdict).toBe('wrong');
    expect(run.press(on(third)).verdict).toBe('right');
    expect(run.current()!.answer).toEqual([fifth, third, root]);
    run.press(on(root));
    expect(run.current()!.played).toBe(0);
  });

  it('ft_1_39.AC12 after a wrong key in a chord, all its keys still to strike are right only after it, as in practice', () => {
    const run = runAt('try', 'seed', triads);
    const [root, third] = run.current()!.answer as [number, number, number];
    run.press(on(root));
    run.press(on(third + 1));
    expect(run.current()!.slipped).toEqual([1, 2]);
  });

  it('ft_1_39.AC12 a phrase from memory begins again after a wrong key, which says for which place it was struck', () => {
    const run = new LessonRun(lessonSourceSchema.parse(fromMemory), 'seed');
    run.next();
    for (let i = 0; i < 80 && !run.current()?.memory; i++) if (run.current()) playRight(run); else run.next();
    const [first, second] = run.current()!.answer as [number, number];
    run.press(on(first));
    expect(run.press(on(second + 1))).toMatchObject({ verdict: 'wrong', from: 1 });
    expect(run.current()).toMatchObject({ played: 0, slipped: [] });
    expect(run.press(on(first + 1))).not.toHaveProperty('from');
  });

  it('ft_1_39.AC12 a chord of a staff struck out of order: the note played turns green, the others still wait', () => {
    const run = runAt('copy', 'seed', triads);
    for (const midi of [60, 64, 67, 67]) run.press(on(midi));
    const now = run.current()!;
    const drawn = lessonChart(now, false).notes;
    expect(drawn.slice(0, now.played).map((n) => n.midi)).toEqual([60, 64, 67, 67]);
    expect(strikeLeft(drawn.length, now.chords, now.played).map((i) => drawn[i]!.midi)).toEqual(run.lit());
  });

  it('ft_1_39.AC12 ft_0_10.AC17 a chord pays under one name in whatever order it is struck', () => {
    const names = [[0, 1, 2], [2, 0, 1], [1, 2, 0]].map((order) => {
      const paid: string[] = [];
      const run = new LessonRun(lessonSourceSchema.parse(triads), 'seed', (item) => { paid.push(item); return 0; });
      run.next();
      while (run.step() !== 'try') playRight(run);
      paid.length = 0;
      const { answer } = run.current()!;
      for (const i of order) run.press(on(answer[i]!));
      return paid;
    });
    expect(names[0]).toHaveLength(1);
    expect(names[1]).toEqual(names[0]);
    expect(names[2]).toEqual(names[0]);
  });

  it('two staves as one item keep their spelling and their chords', () => {
    const item = staffsItem([{ notes: [60, 63], marks: [], names: 'C4 Eb4', chords: [2] }, { notes: [62], marks: [] }]);
    expect(item).toMatchObject({ answer: [60, 63, 62], chords: [2, 1] });
    expect(item.spelled!.answer.map(noteName)).toEqual(['C4', 'Eb4', 'D4']);
  });

  it('ft_1_39.AC12 Copy asks the show\'s notes and chords as they were struck', () => {
    const run = runAt('copy', 'seed', triads);
    expect(run.current()!.chords).toEqual([1, 1, 1, 3, 3, 1, 1, 1]);
    expect(run.press(on(64)).verdict).toBe('wrong');
    for (const midi of [60, 64, 67, 67, 60, 64]) expect(run.press(on(midi)).verdict).toBe('right');
  });
});
