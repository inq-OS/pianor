import { afterEach, describe, expect, it } from 'vitest';
import type { NoteEvent } from '../judge/types';
import { RELEASES } from '../judge/timing';
import { LessonRun } from './run';
import type { LessonSource } from './source';
import { showsBars, touchedAs, type KeyHeld, howTouched } from './touch';
import type { LessonItem } from './lesson';

type Phrase = Pick<LessonItem, 'answer' | 'slurs' | 'signs' | 'beats' | 'hairpins' | 'words'>;
/** The phrase played a quarter of 600 ms, each key held for a share of its time, the slot after a fermata as long as given. */
function played({ answer, beats = answer.map(() => 1) }: Phrase, holds: readonly number[], loud?: readonly number[], slots = beats): KeyHeld[] {
  let at = 0;
  return answer.map((midi, i) => {
    const key = { midi, onMs: at, offMs: at + holds[i]! * beats[i]! * 600, ...(loud ? { loudness: loud[i]! } : {}), slipped: false };
    at += slots[i]! * 600;
    return key;
  });
}
const rights = (item: Phrase, holds: readonly number[], loud?: readonly number[]) => touchedAs(item, played(item, holds, loud), true).notes.map((n) => n.heldRight && n.loudRight);

describe('how a phrase is touched', () => {
  const slurred: Phrase = { answer: [60, 62, 64, 65, 67, 69], slurs: [[0, 2], [3, 5]] };

  it('ft_1_39.AC14 joins the notes under a slur and lifts after it', () => {
    expect(rights(slurred, [1.1, 1, 0.8, 1.05, 1, 0.9])).toEqual([true, true, true, true, true, true]);
    expect(rights(slurred, [0.8, 1, 0.8, 1.05, 1, 0.9])).toEqual([false, true, true, true, true, true]);
    // held on into the next slur
    expect(rights(slurred, [1.1, 1, 1.1, 1.05, 1, 0.9])).toEqual([true, true, false, true, true, true]);
  });

  it('ft_1_39.AC14 takes notes as joined over a gap hardly heard, and the bar over a gap heard says too short', () => {
    // 600 ms a note: gaps of 50 and of 70 ms
    expect(rights(slurred, [1 - 50 / 600, 1, 0.8, 1 - 70 / 600, 1, 0.9])).toEqual([true, true, true, false, true, true]);
  });

  it('ft_1_39.AC14 lets a dotted note go early and holds a plain one beside it', () => {
    const dotted: Phrase = { answer: [60, 62, 64, 65], signs: [[0, 'staccato'], [1, 'staccato'], [3, 'staccato']] };
    expect(rights(dotted, [0.3, 0.5, 0.9, 0.3])).toEqual([true, true, true, true]);
    expect(rights(dotted, [0.3, 0.8, 0.3, 0.9])).toEqual([true, false, false, false]);
  });

  it('ft_1_39.AC14 holds a fermata past its length, by the pace of the other notes', () => {
    const held: Phrase = { answer: [60, 62, 64, 65], signs: [[1, 'fermata'], [3, 'fermata']] };
    const at = (long: number, last: number) => touchedAs(held, played(held, [0.9, long, 0.9, last], undefined, [1, long + 0.1, 1, 1]), true).notes.map((n) => n.heldRight);
    expect(at(2, 2)).toEqual([true, true, true, true]);
    expect(at(1, 2)).toEqual([true, false, true, true]);
    expect(at(2, 1)).toEqual([true, true, true, false]);
  });

  it('ft_1_39.AC14 strikes an accented note harder than the plain ones', () => {
    const accents: Phrase = { answer: [60, 62, 64, 65], signs: [[0, 'accent'], [2, 'accent']] }, held = [0.9, 0.9, 0.9, 0.9];
    expect(rights(accents, held, [0.7, 0.5, 0.65, 0.45])).toEqual([true, true, true, true]);
    expect(rights(accents, held, [0.7, 0.5, 0.5, 0.45])).toEqual([true, true, false, true]);
    // a plain note as loud as an accented one
    expect(rights(accents, held, [0.7, 0.5, 0.65, 0.68])[3]).toBe(false);
  });

  it('ft_1_39.AC14 holds a tenuto in full, a wedge shorter than a dot, a portato apart but not short', () => {
    const line: Phrase = { answer: [60, 62, 64, 65], signs: [[0, 'tenuto'], [1, 'staccatissimo'], [2, 'staccato']] };
    expect(rights(line, [0.98, 0.15, 0.45, 0.9])).toEqual([true, true, true, true]);
    expect(rights(line, [0.5, 0.45, 0.45, 0.9])).toEqual([false, false, true, true]);
    const apart: Phrase = { answer: [60, 62, 64, 65], slurs: [[0, 3]], signs: [[0, 'staccato'], [1, 'staccato'], [2, 'staccato'], [3, 'staccato']] };
    expect(rights(apart, [0.75, 0.75, 0.75, 0.75])).toEqual([true, true, true, true]);
    expect(rights(apart, [0.2, 1.1, 0.75, 0.75])).toEqual([false, false, true, true]);
  });

  it('ft_1_39.AC14 hears a hairpin by its second half against its first, and marks that half with the way it was to go', () => {
    const swell: Phrase = { answer: [60, 62, 64, 65], hairpins: [[0, 3, 'crescendo']] }, held = [0.9, 0.9, 0.9, 0.9];
    expect(rights(swell, held, [0.4, 0.5, 0.48, 0.6])).toEqual([true, true, true, true]);
    const flat = touchedAs(swell, played(swell, held, [0.5, 0.51, 0.5, 0.51]), true).notes;
    expect(flat.map((n) => [n.loudRight, n.louder])).toEqual([[true, false], [true, false], [false, true], [false, true]]);
    const fall: Phrase = { ...swell, hairpins: [[0, 3, 'diminuendo']] };
    expect(rights(fall, held, [0.4, 0.5, 0.48, 0.6])).toEqual([true, true, false, false]);
    expect(rights(fall, held)).toEqual([true, true, true, true]);
  });

  it('ft_1_39.AC14 hears the soft after an fp against the notes before it', () => {
    const fp: Phrase = { answer: [60, 62, 64, 65, 67], signs: [[2, 'fp']] }, held = [0.9, 0.9, 0.9, 0.9, 0.9];
    expect(rights(fp, held, [0.6, 0.6, 0.85, 0.4, 0.42])).toEqual([true, true, true, true, true]);
    expect(rights(fp, held, [0.6, 0.6, 0.85, 0.6, 0.6])).toEqual([true, true, true, false, false]);
    expect(rights({ ...fp, signs: [[0, 'fp']] }, held, [0.85, 0.6, 0.6, 0.6, 0.6])).toEqual([true, true, true, true, true]);
  });

  it('ft_1_39.AC14 hears a rit., an accel. and a tempo against the pace before the first of them', () => {
    const answer = [60, 62, 64, 65, 67, 69, 71, 72, 74], held = answer.map(() => 0.9);
    const paces = (words: Phrase['words'], slots: readonly number[]) => touchedAs({ answer, ...(words ? { words } : {}) }, played({ answer }, held, undefined, [...slots]), false).notes.map((n) => (n.paceRight ? '.' : n.slower ? '<' : '>')).join('');
    const back: Phrase['words'] = [[3, 'rit.'], [6, 'a tempo']];
    expect(paces(back, [1, 1, 1, 1.1, 1.3, 1.5, 1, 1, 1])).toBe('.........');
    expect(paces(back, [1, 1, 1, 1, 1, 1, 1, 1, 1])).toBe('....<<...');
    expect(paces(back, [1, 1, 1, 1.1, 1.3, 1.5, 1.5, 1.5, 1])).toBe('.......>.');
    expect(paces([[3, 'accel.']], [1, 1, 1, 0.9, 0.8, 0.8, 0.7, 0.7, 1])).toBe('.........');
    expect(paces([[3, 'accel.']], [1, 1, 1, 1, 1, 1.2, 1.2, 1.2, 1])).toContain('>');
    // a tempo after a rit. that was already back at the first pace has nothing to come back from
    expect(paces([[3, 'accel.'], [6, 'rit.'], [9, 'a tempo']], [1, 1, 1, 0.8, 0.7, 0.7, 0.8, 0.98, 0.98], ).includes('<')).toBe(false);
    // a rit. after an accel. is slower than that, not than the start
    expect(paces([[3, 'accel.'], [6, 'rit.']], [1, 1, 1, 0.8, 0.7, 0.7, 0.8, 0.95, 1])).toBe('.........');
  });

  it('asks nothing a keyboard cannot tell', () => {
    const accents: Phrase = { answer: [60, 62], signs: [[1, 'accent']] };
    expect(touchedAs(accents, played(accents, [0.9, 0.9]), true).right).toBe(true);
    expect(touchedAs(accents, played(accents, [0.9, 0.9], [0.5, 0.5]), true).right).toBe(true);
    expect(touchedAs(slurred, played(slurred, [0.2, 0.2, 0.2, 0.2, 0.2, 0.2]), false).right).toBe(true);
  });

  it('says nothing of a pause to read, a note before a wrong key, or the same key again', () => {
    const pause = played(slurred, [1.1, 0.5, 0.8, 1.1, 1.1, 0.9], undefined, [1, 4, 1, 1, 1, 1]);
    expect(touchedAs(slurred, pause, true).notes[1]!.heldRight).toBe(true);
    const slipped = played(slurred, [1.1, 0.5, 0.8, 1.1, 1.1, 0.9]);
    slipped[1]!.slipped = true;
    expect(touchedAs(slurred, slipped, true).right).toBe(true);
    // neither its hold nor its loudness, which the others are not measured by either
    const accents: Phrase = { answer: [60, 62, 64, 65], signs: [[0, 'accent'], [2, 'accent']] };
    const searched = played(accents, [0.9, 0.9, 0.9, 0.9], [0.4, 0.5, 0.65, 0.45]);
    expect(touchedAs(accents, searched, true).right).toBe(false);
    searched[0]!.slipped = true;
    expect(touchedAs(accents, searched, true).right).toBe(true);
    const again: Phrase = { answer: [60, 60, 62], slurs: [[0, 2]] };
    expect(rights(again, [0.7, 1.1, 0.9])).toEqual([true, true, true]);
  });
});

const phrase = (notes: string) => ({ notes, signs: [[3, 'staccato' as const]] as [number, 'staccato'][] });
const source: LessonSource = { schemaVersion: 2, id: 'dots', version: 1, topic: 'I3', needs: [], steps: [
  { kind: 'show', blocks: [{ type: 'staff', notes: [60, 62, 64, 65], marks: [], signs: [[0, 'staccato']] }] },
  { kind: 'copy', blocks: [{ type: 'task' }] },
  { kind: 'check', blocks: [{ type: 'task', count: 2, items: { kind: 'read', touch: true, of: [phrase('C4 D4 E4 F4'), phrase('E4 D4 C4 E4')] } }] },
] };
const key = (kind: 'on' | 'off', midi: number, timeMs: number): NoteEvent => ({ kind, midi, velocity: kind === 'on' ? 80 : 0, timeMs, source: 'test' });

describe('a lesson that asks a touch', () => {
  afterEach(() => { RELEASES.told = true; });
  /** Plays the item asked from `at`, each key held `hold(i)` of its 500 ms; what the last event made of it. */
  function play(run: LessonRun, at: number, hold: (i: number) => number) {
    const { answer } = run.current()!, events = answer.flatMap((midi, i) => [key('on', midi, at + i * 500), key('off', midi, at + (i + hold(i)) * 500)]).sort((a, b) => a.timeMs - b.timeMs);
    return events.map((event) => run.press(event)).filter((result) => result.verdict !== 'ignored').at(-1)!;
  }

  it('ft_1_39.AC14 asks a phrase again whose touch is wrong, shows how each note went until it is begun again, and counts it once right', () => {
    const run = new LessonRun(source, 'a');
    run.next();
    expect(play(run, 0, () => 0.9)).toEqual({ verdict: 'missed' });
    expect(run.touched()!.map((n) => n.heldRight)).toEqual([false, true, true, true]);
    expect(run.current()!.played).toBe(0);
    run.press(key('on', 60, 5000));
    expect(run.touched()).toBeNull();
    run.press(key('off', 60, 5150));
    [62, 64, 65].forEach((midi, i) => { run.press(key('on', midi, 5500 + i * 500)); run.press(key('off', midi, 5950 + i * 500)); });
    expect(run.step()).toBe('check');
  });

  it('ft_1_39.AC14 waits for the last key to come up where that is asked, and a next key ends it too', () => {
    const run = new LessonRun(source, 'a');
    run.startAt(2);
    const { answer } = run.current()!;
    answer.forEach((midi, i) => { run.press(key('on', midi, i * 500)); if (i < 3) run.press(key('off', midi, i * 500 + 450)); });
    expect(run.current()!.played).toBe(4);
    expect(run.awaited()?.key).toBe(answer[3]);
    expect(run.press(key('off', answer[3]!, 1650))).toMatchObject({ verdict: 'right', itemDone: true });
    const next = run.current()!.answer;
    next.forEach((midi, i) => { run.press(key('on', midi, 9000 + i * 500)); if (i < 3) run.press(key('off', midi, 9000 + i * 500 + 450)); });
    expect(run.press(key('on', 60, 12000))).toEqual({ verdict: 'missed' });
    // asked again with a miss: no gold
    expect(play(run, 20000, (i) => (i === 3 ? 0.3 : 0.9))).toMatchObject({ stepDone: true });
    expect(run.checkScore()).toEqual({ firstTry: 1, of: 2 });
  });

  it('counts the notes alone where nothing tells when a key comes up', () => {
    RELEASES.told = false;
    const run = new LessonRun(source, 'a');
    run.startAt(2);
    const results = run.current()!.answer.map((midi, i) => run.press(key('on', midi, i * 500)));
    expect(results.at(-1)).toMatchObject({ itemDone: true });
  });
});

it('ft_1_39.AC12 a touched note off the asked pace alone is told from one held or struck wrong (d384)', () => {
  const right = { heldRight: true, loudRight: true, paceRight: true };
  expect(howTouched(right, false)).toBe('correct');
  expect(howTouched({ ...right, paceRight: false }, false)).toBe('offPace');
  expect(howTouched({ ...right, paceRight: false }, true)).toBe('correct');
  expect(howTouched({ ...right, paceRight: false, heldRight: false }, false)).toBe('wrong');
  expect(howTouched({ ...right, loudRight: false }, true)).toBe('wrong');
});

it('ft_1_39.AC23 room for bars over the notes is kept where holds or loudness are asked, not for the pace alone', () => {
  const plain: Phrase = { answer: [60, 62, 64, 65] };
  expect(showsBars({ ...plain, words: [[0, '♩ = 120']] })).toBe(false);
  expect(showsBars({ ...plain, slurs: [[0, 3]] })).toBe(true);
  expect(showsBars({ ...plain, signs: [[1, 'staccato']] })).toBe(true);
  expect(showsBars({ ...plain, signs: [[1, 'accent']] })).toBe(true);
  expect(showsBars({ ...plain, hairpins: [[0, 3, 'crescendo']] })).toBe(true);
});
