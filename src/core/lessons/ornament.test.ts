import { describe, expect, it } from 'vitest';
import { chartSchema } from '../chart/schema';
import { noteName } from '../chart/pitch';
import type { NoteEvent } from '../judge/types';
import { lessonChart } from './chart';
import { spelledNotes, type StaffWriting } from './parts';
import { performed, wrongOrnamentKeys } from './ornament';
import { doneHeads, wrongPhrase } from './phrase';
import { LessonRun, staffItem } from './run';
import type { LessonSource } from './source';
import { BEAT_MS, soundsOf } from './sounds';
import { onHeads, touchedAs, type KeyHeld } from './touch';
import { spellingToMidi } from '../chart/pitch';

const play = (names: string, staff: StaffWriting) => { const made = performed(spelledNotes(names), staff); return made && { keys: made.written.map(noteName).join(' '), path: made.path, lengths: made.lengths }; };
const staffOf = (names: string, staff: StaffWriting) => ({ notes: spelledNotes(names).map(spellingToMidi), marks: [], names, ...staff });

describe('the keys an ornamented staff is played by', () => {
  it('ft_1_39.AC15 puts the keys of each ornament at its note, spelled in the key, and leaves the rest as written', () => {
    expect(play('C4 E4 D4 C4', { signs: [[1, 'upperMordent']], beats: [1, 1, 1, 1] })).toEqual({ keys: 'C4 E4 F4 E4 D4 C4', path: [0, 1, 1, 1, 2, 3], lengths: [1, 0.125, 0.125, 0.75, 1, 1] });
    expect(play('G4 E4', { signs: [[0, 'lowerMordent']], fifths: 1 })!.keys).toBe('G4 F#4 G4 E4');
    expect(play('E4 C4', { signs: [[0, 'turn']], fifths: 1 })!.keys).toBe('F#4 E4 D4 E4 C4');
    expect(play('D4 C4', { signs: [[0, 'trill']] })!.keys).toBe('D4 E4 D4 E4 D4 E4 D4 C4');
    expect(play('E4 G4', { graces: [[1, 'E4 F4']] })).toEqual({ keys: 'E4 E4 F4 G4', path: [0, 1, 1, 1], lengths: [1, 0.125, 0.125, 0.75] });
    expect(play('C4 E4', { signs: [[0, 'leaning']] })).toBeUndefined();
  });

  it('ft_1_39.AC15 rolls a chord from its lowest note up, and slides over the white keys', () => {
    expect(play('C4 E4 G4 F4', { chords: [3, 1], signs: [[0, 'rolled']], beats: [2, 2] })).toEqual({ keys: 'C4 E4 G4 F4', path: [0, 1, 2, 3], lengths: [0.125, 0.125, 1.75, 2] });
    expect(play('G4 C4', { signs: [[0, 'gliss']], beats: [2, 2] })).toEqual({ keys: 'G4 F4 E4 D4 C4', path: [0, 0, 0, 0, 1], lengths: [1.625, 0.125, 0.125, 0.125, 2] });
  });

  it('refuses ornaments that cannot be played there', () => {
    const wrong = (count: number, staff: StaffWriting) => wrongPhrase(count, staff);
    expect(wrong(2, { signs: [[0, 'trill']] })).toBeNull();
    expect(wrong(2, { signs: [[1, 'trill']] })).toMatch(/no single note after/);
    expect(wrong(2, { signs: [[0, 'rolled']] })).toMatch(/rolled chord of one note/);
    expect(wrong(4, { chords: [3, 1], signs: [[1, 'rolled']] })).not.toBeNull();
    expect(wrong(2, { signs: [[0, 'turn']], graces: [[0, 'C4']] })).toMatch(/two ornaments/);
    expect(wrong(2, { graces: [[2, 'C4']] })).not.toBeNull();
    expect(wrong(3, { signs: [[0, 'leaning']], beats: [1, 2, 1] })).toMatch(/no half/);
    expect(wrong(4, { signs: [[0, 'turn']], repeats: [{ from: 0, to: 0 }] })).toMatch(/written once/);
    expect(wrongOrnamentKeys(spelledNotes('C4 D4'), { signs: [[0, 'trill']] })).toMatch(/own notes/);
    expect(wrongOrnamentKeys(spelledNotes('C4 D4'), { signs: [[0, 'gliss']] })).toMatch(/white keys/);
  });

  it('ft_1_39.AC15 draws them as a chart the staff can read', () => {
    const chart = lessonChart({ ...staffItem(staffOf('C4 E4 G4 A4 G4 F4 E4', { chords: [3, 1, 1, 1, 1], beats: [1, 1, 1, 1, 4], signs: [[0, 'rolled'], [3, 'turn'], [4, 'leaning'], [6, 'courtesy']], graces: [[6, 'D4']] })), played: 0 }, false);
    expect(chartSchema.safeParse(chart).error).toBeUndefined();
    expect(chart.notes.map((n) => n.tick)).toEqual([0, 0, 0, 480, 960, 1440, 1920]);
    expect(chart.notes.slice(0, 3).every((n) => n.rolled)).toBe(true);
    expect(chart.ornaments).toMatchObject([{ tick: 480, kind: 'turn', upper: { midi: 71 }, lower: { midi: 67 } }]);
    expect(chart.graces).toMatchObject([{ tick: 1920, slash: true }]);
    expect([chart.notes[4]!.leaning, chart.notes[6]!.courtesy]).toEqual([true, true]);
  });

  it('turns an ornamented note green with the last of its keys', () => {
    const { path, lengths } = performed(spelledNotes('C4 E4 D4'), { signs: [[1, 'upperMordent']] })!;
    expect([2, 3, 4].map((played) => [...doneHeads({ path, lengths }, played)])).toEqual([[0], [0], [0, 1]]);
  });
});

const key = (midi: number, timeMs: number): NoteEvent => ({ kind: 'on', midi, velocity: 80, timeMs, source: 'test' });
const lesson = (staff: ReturnType<typeof staffOf>): LessonSource => ({ schemaVersion: 2, id: 'trill', version: 1, topic: 'J4', needs: [], steps: [{ kind: 'copy', blocks: [{ type: 'staff', ...staff }, { type: 'task' }] }] });

describe('a trill of the player\'s own length', () => {
  const trill = staffOf('G4 D4 C4', { signs: [[1, 'trill']] });
  const played = (keys: readonly number[]) => { const run = new LessonRun(lesson(trill), 'a'); return keys.map((midi, i) => run.press(key(midi, i * 200)).verdict); };

  it('ft_1_39.AC15 counts one shorter or longer than the lesson\'s, from three keys on', () => {
    expect(played([67, 62, 64, 62, 60])).toEqual(['right', 'right', 'right', 'right', 'right']);
    expect(played([67, 62, 64, 62, 64, 62, 64, 62, 64, 62, 64, 62, 60]).every((verdict) => verdict === 'right')).toBe(true);
    expect(played([67, 62, 60]).at(-1)).toBe('wrong');
    expect(played([67, 62, 64, 62, 65]).at(-1)).toBe('wrong');
  });
});

describe('how fast an ornament goes', () => {
  /** The item as Kiur plays it, `slow` making the quick keys that many times as long. */
  const keysOf = (staff: ReturnType<typeof staffOf>, slow = 1): KeyHeld[] => {
    const item = staffItem(staff);
    let at = 0;
    return item.answer.map((midi, i) => { const length = item.lengths?.[i] ?? item.beats?.[i] ?? 1, ms = length * 600 * (length < 0.5 ? slow : 1), held = { midi, onMs: at, offMs: at + ms, slipped: false }; at += ms; return held; });
  };
  const judged = (staff: ReturnType<typeof staffOf>, slow: number) => { const item = staffItem(staff); return onHeads(item, touchedAs(item, keysOf(staff, slow), true).notes).map((n) => n.paceRight); };

  it('ft_1_39.AC14 asks the keys of an ornament quickly one after another, and says so at its one note', () => {
    const grace = staffOf('C4 E4 D4 C4', { graces: [[1, 'D4']] }), rolled = staffOf('E4 F4 C4 E4 G4 C4', { chords: [1, 1, 3, 1], signs: [[2, 'rolled']], beats: [1, 1, 1, 1] });
    expect(judged(grace, 1)).toEqual([true, true, true, true]);
    expect(judged(grace, 5)).toEqual([true, false, true, true]);
    expect(judged(rolled, 1).every(Boolean)).toBe(true);
    expect(judged(rolled, 5)).toEqual([true, true, false, false, false, true]);
  });

  it('ft_1_39.AC14 asks an appoggiatura to take its time', () => {
    const item = staffItem(staffOf('C4 D4 F4 E4 C4', { signs: [[2, 'leaning']] })), at = (long: number) => {
      const on = [0, 600, 1200, 1200 + long, 2400];
      return touchedAs(item, item.answer.map((midi, i) => ({ midi, onMs: on[i]!, offMs: (on[i + 1] ?? 3000), slipped: false })), true).notes[2]!;
    };
    expect([at(600).paceRight, at(200).paceRight, at(200).slower]).toEqual([true, false, true]);
  });

  it('ft_1_39.AC14 asks the tempo a metronome mark says, and tells which way it was missed', () => {
    const item = staffItem(staffOf('C4 D4 E4 F4 E4 D4', { words: [[0, '♩ = 60']], measure: 'three' })), at = (quarter: number) => touchedAs(item, item.answer.map((midi, i) => ({ midi, onMs: i * quarter, offMs: i * quarter + 400, slipped: false })), true);
    expect([at(1000).right, at(1150).right, at(500).right, at(1500).right]).toEqual([true, true, false, false]);
    expect([at(500).notes[0]!.slower, at(1500).notes[0]!.slower]).toEqual([true, false]);
    // Kiur plays it so too
    expect(soundsOf(item).sounds[1]!.from * BEAT_MS).toBeCloseTo(1000);
  });
});
