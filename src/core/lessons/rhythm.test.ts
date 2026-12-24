// Covers ft_1_39.AC13: rhythm in a lesson, its text, its bars and how a bar ends an item.
import { describe, expect, it } from 'vitest';
import catalogJson from '../../../content/lessons/catalog.json';
import dottedNotes from '../../../content/lessons/dotted-notes.json';
import eighthNotes from '../../../content/lessons/eighth-notes.json';
import noteValues from '../../../content/lessons/note-values.json';
import rests from '../../../content/lessons/rests.json';
import type { NoteEvent } from '../judge';
import { lessonGenerators } from '../plans/testRun';
import { lessonCards } from '../recall/cards';
import { RhythmRun, TAP_MIDI } from '../rhythm';
import { isStringKey } from '../text/strings';
import { loadCatalog } from './catalog';
import { keyboardOn } from './keyboard';
import { lessonItems, loadLessons } from './lesson';
import { isRhythm, parseRhythm, rhythmItems, rhythmQuestion } from './rhythm';
import { LESSON_RULES, LessonRun, playedSteps } from './run';
import { lessonSourceSchema } from './source';

const source = lessonSourceSchema.parse(rests);
const right = { counts: true, ms: [0, 1, 2] }, missed = { counts: false, ms: [] };
const on = (midi: number, timeMs: number): NoteEvent => ({ kind: 'on', midi, velocity: 80, timeMs, source: 'test' });
/** A run at `step`, every bar before it played right. */
function runAt(step: string, pay?: ConstructorParameters<typeof LessonRun>[2]): LessonRun {
  const run = new LessonRun(source, 'seed', pay);
  run.next();
  while (run.step() !== step) run.bar(right);
  return run;
}

describe('rhythm as text', () => {
  it('ft_1_39.AC13 reads lengths, dots, rests and ties, bar by bar', () => {
    expect(parseRhythm('4. 8 r4 4 | 2~ 2')).toEqual([
      [{ ticks: 720, rest: false }, { ticks: 240, rest: false }, { ticks: 480, rest: true }, { ticks: 480, rest: false }],
      [{ ticks: 960, rest: false, tie: true }, { ticks: 960, rest: false }],
    ]);
  });

  it('refuses a length it does not know, a bar that is not four beats, a rest tied, and a bar with nothing to strike', () => {
    for (const text of ['4 4 4', '4 4 4 4 4', '3 4 4', '4 4 r4~ 4', 'r1', '', '4 4 2 |', '4 4 2~']) expect(isRhythm(text), text).toBe(false);
    expect(isRhythm('4 4 2 | 1')).toBe(true);
  });

  it('ft_1_39.AC13 makes one item a bar, tapped on one line, or played with its own notes', () => {
    expect(rhythmItems('4 r4 2 | 1').map((i) => i.answer)).toEqual([[TAP_MIDI, TAP_MIDI], [TAP_MIDI]]);
    const played = rhythmItems('4 4 2 | 1', [60, 62, 64, 65]);
    expect(played.map((i) => i.answer)).toEqual([[60, 62, 64], [65]]);
    expect(rhythmQuestion(played[0]!, 60)).toMatchObject({ step: 'play', chart: { notes: [{ midi: 60, tick: 0 }, { midi: 62, tick: 480 }, { midi: 64, tick: 960, dur: 960 }] } });
    expect(rhythmQuestion(played[0]!, 60, true).step).toBe('hear');
  });

  it('never asks the same bar twice in a row', () => {
    const items = lessonItems({ kind: 'rhythm', bars: ['4 4 2', '2 4 4', '1'] }, 'seed', 60).map((i) => JSON.stringify(i.rhythm!.lengths));
    expect(items.every((bar, i) => i === 0 || bar !== items[i - 1])).toBe(true);
    expect(new Set(items).size).toBe(3);
  });
});

describe('a lesson on rhythm (ft_1_39.AC13)', () => {
  it('ft_1_39.AC13 asks its bars one by one through its steps, no key lit and no keyboard under the staff', () => {
    const run = new LessonRun(source, 'seed');
    expect(playedSteps(source).some(keyboardOn)).toBe(false);
    run.next();
    expect(run.step()).toBe('copy');
    expect(run.lit()).toEqual([]);
    expect(run.awaited()).toBeNull();
    // a key is no answer here: the bar is
    expect(run.press(on(60, 0)).verdict).toBe('ignored');
    const names = new Set<string>();
    for (let i = 0; i < 3; i++) {
      names.add(run.barAsked()!);
      expect(run.step()).toBe('copy');
      expect(run.bar(right).verdict).toBe('right');
    }
    expect(names.size).toBe(3);
    expect(run.step()).toBe('pitfall');
  });

  it('ft_1_39.AC13 a bar that does not count is asked again and empties Try\'s clean run', () => {
    const run = runAt('try');
    expect(run.numbered()).toBe(true);
    run.bar(right);
    run.bar(right);
    expect(run.numbered()).toBe(false);
    expect(run.cleanRun()).toBe(2);
    const { rhythm } = run.current()!, before = run.barAsked();
    expect(run.bar(missed)).toEqual({ verdict: 'missed' });
    expect(run.cleanRun()).toBe(0);
    expect(run.current()!.rhythm).toEqual(rhythm);
    expect(run.barAsked()).not.toBe(before);
    // the numbers come back to help
    expect(run.numbered()).toBe(true);
    run.bar(right);
    for (let i = 0; i < LESSON_RULES.rhythmRun; i++) run.bar(right);
    expect(run.step()).toBe('playAlong');
  });

  it('ft_1_39.AC13 the check has no numbers and its medal comes from the bars right the first time', () => {
    const run = runAt('check');
    expect(run.numbered()).toBe(false);
    run.bar(missed);
    while (run.step() === 'check') run.bar(right);
    expect(run.checkScore()).toEqual({ firstTry: 4, of: 5 });
    expect(run.medal()).toBe('silver');
  });

  it('ft_0_10.AC17 a bar is paid once, by its lengths', () => {
    const paid: string[] = [];
    const run = runAt('pitfall', (item) => { paid.push(item); return 1; });
    paid.length = 0;
    run.bar(missed);
    run.bar(right);
    expect(paid).toEqual(['lesson:rests:480-r480-960']);
  });

  it('every bar of the lessons is one the trainer\'s judge counts when it is tapped as written', () => {
    for (const item of [...rhythmItems('4 4 4 4 | 2 2 | 1 | 4. 8 4. 8 | 8 8 8 8 2 | r4 4 4 4 | 2 r2')]) {
      const run = new RhythmRun(rhythmQuestion(item, 72));
      run.key(on(60, 0));
      for (const note of run.question.chart.notes) {
        run.key(on(60, run.transport.timeOfTick(note.tick)!));
        run.key({ ...on(60, run.transport.timeOfTick(note.tick + note.dur)! - 40), kind: 'off' });
      }
      run.advance(run.transport.timeOfTick(1920)! + 1);
      expect(run.counts, run.question.bar.id).toBe(true);
    }
  });

  it('ft_1_39.AC13 the check asks every new sign whatever the draw, and never the same bar twice in a row', () => {
    const signs: [unknown, string, (l: { ticks: number; rest: boolean }) => boolean][] = [
      [noteValues, 'whole note', (l) => l.ticks === 1920], [rests, 'half rest', (l) => l.rest && l.ticks === 960],
      [eighthNotes, 'eighth note', (l) => l.ticks === 240], [dottedNotes, 'dotted half', (l) => l.ticks === 1440], [dottedNotes, 'dotted quarter', (l) => l.ticks === 720],
    ];
    for (const [raw, id, sign] of signs) {
      const [lesson] = loadLessons([raw], loadCatalog(catalogJson), isStringKey);
      for (let seed = 0; seed < 60; seed++) {
        const items = lessonItems(lesson!.check.items, `${seed}`, lesson!.check.count);
        expect(items.some((q) => q.rhythm!.lengths.some(sign)), `${id} ${seed}`).toBe(true);
        const many = lessonItems(lesson!.check.items, `${seed}`, 14).map((q) => JSON.stringify(q.rhythm));
        expect(many.every((bar, i) => bar !== many[i - 1])).toBe(true);
      }
    }
  });

  it('leaves its later reviews to the rhythm trainer: no recall card, and no test item', () => {
    const [lesson] = loadLessons([noteValues], loadCatalog(catalogJson), isStringKey);
    expect(lessonCards(lesson!, '2000-01-01T00:00:00.000Z', 1)).toEqual([]);
    expect(lessonGenerators([lesson!]).size).toBe(0);
  });

  it('refuses a rhythm that does not strike the notes it stands with', () => {
    const wrong = JSON.parse(JSON.stringify(noteValues).replace('[71,71,71]', '[71,71]')) as unknown;
    expect(() => loadLessons([wrong], loadCatalog(catalogJson), isStringKey)).toThrow(/does not strike/);
  });

  const written = (steps: unknown[]) => new LessonRun(lessonSourceSchema.parse({ ...rests, steps }), 'seed');
  const bars = { type: 'staff', notes: [71, 71], marks: [], rhythm: '2 2' }, task = { type: 'task' };

  it('a step with keys or a sound of its own asks those, not the bars before it', () => {
    const run = written([{ kind: 'copy', blocks: [bars, task] }, { kind: 'copy', blocks: [{ type: 'keys', notes: [60] }, task] }, { kind: 'copy', blocks: [task] }]);
    run.bar(right);
    expect([run.barAsked(), run.current()!.answer]).toEqual([null, [60]]);
    run.press(on(60, 0));
    // with nothing of its own it asks the staff before it again
    expect(run.barAsked()).not.toBeNull();
  });

  it('a rhythm that no longer strikes the notes a teacher changed gives way to them', () => {
    const run = written([{ kind: 'playAlong', blocks: [{ ...bars, notes: [60, 62, 64] }, task] }]);
    expect([run.barAsked(), run.current()!.answer]).toEqual([null, [60, 62, 64]]);
  });

  it('a new batch of bars does not open with the bar just asked', () => {
    const items = { kind: 'rhythm' as const, bars: ['4 4 2', '2 4 4', '1'] }, [last] = rhythmItems('1');
    for (let seed = 0; seed < 50; seed++) expect(lessonItems(items, `${seed}`, 1, last!)[0]!.rhythm).not.toEqual(last!.rhythm);
  });
});
