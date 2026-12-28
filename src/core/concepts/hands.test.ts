// Covers core_22.AC20: the hands ladder's finder, read once with the estimator's motions.
import { describe, expect, it } from 'vitest';
import { chartFromAbc, chartWith } from '../../../tests/helpers/charts';
import { findThings, itemOfThing, parseLadder, playsTogether, recordItemsOf, thingsByPlace } from './index';

const things = (abc: string) => new Set(findThings(chartFromAbc(abc), 'hands').map((f) => f.thing));
const two = (right: string, left: string) => `V:RH clef=treble\nV:LH clef=bass\nV:RH\n${right}\nV:LH\n${left}`;

describe('what a passage holds of the hands ladder (core_22.AC20)', () => {
  it('core_22.AC20 both hands play together only where they sound at once: not in one hand\'s chords, nor by turns', () => {
    const together = (abc: string) => playsTogether(chartFromAbc(abc));
    expect(together(two('C4 |]', 'C,4 |]'))).toBe(true);
    expect(together(two('C4 |]', 'z4 |]'))).toBe(false);
    expect(together(two('[CEG]4 |]', 'z4 |]'))).toBe(false);
    expect(together(two('C2 z2 |]', 'z2 C,2 |]'))).toBe(false);
  });

  it('core_22.AC20 names the hand of every note, by its track', () => {
    expect(things('C D E F |')).toEqual(new Set(['right hand']));
    expect(things(two('C D E F |', 'z4 |'))).toEqual(new Set(['right hand']));
    expect(things(two('z4 |', 'C, D, E, F, |'))).toEqual(new Set(['left hand']));
  });

  it('core_22.AC20 a key two voices of one hand share is not two keys at once', () => {
    const chart = chartWith([{ tick: 0, dur: 480, midi: 60 }, { tick: 0, dur: 1920, midi: 60 }, { tick: 480, dur: 480, midi: 62 }]);
    chart.notes[1]!.voice = 2;
    const shared = new Set(findThings(chart, 'hands').map((f) => f.thing));
    expect(shared.has('two at once')).toBe(false);
    expect(shared.has('two voices')).toBe(true);
  });

  it('core_22.AC20 the hands by turns: one hand plays while the other is silent, right after the other alone', () => {
    expect(things(two('C D E F | z4 |', 'z4 | G, F, E, D, |'))).toEqual(new Set(['right hand', 'left hand', 'hands by turns']));
    expect(things(two('C D z2 |', 'z2 G, F, |')).has('hands by turns')).toBe(true);
  });

  it('core_22.AC20 reads how the hands move: together one way, over a held or struck-again note, different ways, two rhythms', () => {
    expect(things(two('C D E F |', 'C, D, E, F, |')).has('hands parallel')).toBe(true);
    expect(things(two('C D E F |', 'C, D, E, F, |')).has('hands contrary')).toBe(false);
    expect(things(two('C D E F |', 'C,4 |')).has('hands over held')).toBe(true);
    // the left hand strikes its note again while the right moves: oblique, the held note's level
    const struck = things(two('C D E F |', 'C, C, C, C, |'));
    expect(struck.has('hands over held')).toBe(true);
    expect(struck.has('hands contrary')).toBe(false);
    expect(things(two('C D E F |', 'G, F, E, D, |')).has('hands contrary')).toBe(true);
    expect(things(two('C2 D E |', 'C, D, E,2 |')).has('hands two rhythms')).toBe(true);
  });

  it('core_22.AC20 counts the keys one hand presses at once and a second voice in one hand', () => {
    expect(things('[CE] [DF] [EG] [DF] |')).toEqual(new Set(['right hand', 'two at once']));
    expect(things('[CEG]2 [CEG]2 |').has('three at once')).toBe(true);
    expect(things('[CEGc]2 [CEGc]2 |').has('four at once')).toBe(true);
    expect(things('[CEGce]4 |').has('four at once')).toBe(true);
    expect(things('c4 & E2 G2 |').has('two voices')).toBe(true);
  });

  it('core_22.AC20 keeps each thing at the note that holds it, and a hands thing is a record item', () => {
    const chart = chartFromAbc(two('C D E F | z4 |', 'z4 | G, F, E, D, |'));
    const byNote = thingsByPlace(chart, 'hands').notes;
    const firstLeft = chart.notes.findIndex((n) => n.midi === 55);
    expect(byNote.get(firstLeft)).toContain('hands by turns');
    expect(itemOfThing('hands over held')).toBe('hands:over-held');
    const ladder = parseLadder({ schemaVersion: 1, id: 'hands', kind: 'hands', title: 'Hands', status: 'drafted', sources: [{ id: 's', name: 'n', what: 'w' }], levels: [{ level: 1, adds: 'a', sources: ['s'], rule: { kind: 'hands', things: ['two at once'] } }] });
    expect(recordItemsOf(ladder.levels[0]!.rule)).toEqual(['hands:two-at-once']);
  });
});
