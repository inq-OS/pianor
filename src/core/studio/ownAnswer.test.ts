// Covers core_17 rule 11 on the desk (ft_1_43 rule 10): the answer of the teacher's own question.
import { describe, expect, it } from 'vitest';
import { noteName } from '../chart/pitch';
import type { AskedKeys, LessonSource } from '../lessons/source';
import { answerNames, askOwn, dropLast, isTogether, playAnswer, pressAnswer, setTogether, strikeKeys } from './ownAnswer';

const one: AskedKeys = { notes: [60], chords: [1], anyOctave: true };
const play = (ask: AskedKeys, ...keys: [number, boolean][]) => keys.reduce((now, [midi, joined], i) => playAnswer(now, midi, i === 0, joined), ask);

describe('the answer of the teacher\'s own question', () => {
  it('is pressed together, a key in or out, or one after another', () => {
    const chord = [67, 63].reduce(pressAnswer, one);
    expect(chord).toEqual({ notes: [60, 63, 67], chords: [3], anyOctave: true });
    expect(pressAnswer(chord, 63).notes).toEqual([60, 67]);
    expect(pressAnswer(one, 60)).toBe(one);
    const tune = [62, 60].reduce(pressAnswer, setTogether(one, false));
    expect(strikeKeys(tune)).toEqual([[60], [62], [60]]);
    expect([isTogether(chord), isTogether(tune)]).toEqual([true, false]);
    expect(setTogether(tune, true)).toEqual({ notes: [60, 62], chords: [2], anyOctave: true });
    expect(strikeKeys(dropLast(tune))).toEqual([[60], [62]]);
    expect(dropLast(one)).toBe(one);
  });

  it('is played in anew: keys close together one strike, others one after another', () => {
    expect(play(one, [48, false], [51, true], [55, true])).toEqual({ notes: [48, 51, 55], chords: [3], anyOctave: true });
    expect(strikeKeys(play(one, [48, false], [52, true], [55, false]))).toEqual([[48, 52], [55]]);
    expect(play(one, [48, false], [50, false])).toEqual({ notes: [48, 50], anyOctave: true });
  });

  it('writes a minor chord\'s third as a third', () => {
    const names = (...notes: number[]) => answerNames({ notes }).map(noteName);
    expect(names(60, 63, 67)).toEqual(['C4', 'Eb4', 'G4']);
    expect(names(57, 61, 64)).toEqual(['A3', 'C#4', 'E4']);
    expect(names(66)).toEqual(['F#4']);
  });

  it('starts from the step\'s own notes and takes the place of other questions', () => {
    const lesson = (blocks: LessonSource['steps'][number]['blocks']): LessonSource => ({ schemaVersion: 2, id: 'mine', version: 1, topic: 'D1', needs: [], steps: [{ kind: 'copy', blocks }] });
    const items = { kind: 'step', semitones: 1, direction: 'up' } as const;
    expect(askOwn(lesson([{ type: 'task', items, count: 3 }]), 0, 0).steps[0]!.blocks).toEqual([{ type: 'task', ask: { notes: [60], chords: [1] } }]);
    expect(askOwn(lesson([{ type: 'keys', notes: [60, 64] }, { type: 'task' }]), 0, 1).steps[0]!.blocks[1]).toEqual({ type: 'task', ask: { notes: [60, 64], chords: [2] } });
    expect(askOwn(lesson([{ type: 'sound', notes: [60, 62, 60], shown: false }, { type: 'task' }]), 0, 1).steps[0]!.blocks[1]).toEqual({ type: 'task', ask: { notes: [60, 62, 60] } });
    expect(askOwn(lesson([{ type: 'staff', notes: [60, 62], marks: [] }, { type: 'task' }]), 0, 1).steps[0]!.blocks[1]).toEqual({ type: 'task', ask: { notes: [60, 62] } });
  });
});

it('a line turned into a chord and back keeps the notes it repeats, unless the chord was changed', () => {
  const line = { notes: [64, 62, 60, 62, 64] }, chord = setTogether(line, true);
  expect(chord).toEqual({ notes: [60, 62, 64], chords: [3] });
  expect(setTogether(chord, false, line)).toEqual(line);
  expect(setTogether(pressAnswer(chord, 67), false, line)).toEqual({ notes: [60, 62, 64, 67] });
  expect(setTogether(chord, false)).toEqual({ notes: [60, 62, 64] });
});
