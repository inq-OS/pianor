import { describe, expect, it } from 'vitest';
import { chartWith } from '../../../tests/helpers/charts';
import { sliceChart } from '../chart';
import type { JudgeEvent } from '../judge/types';
import { HOLD_RULES } from './hold';
import { HeldKeys, stripeBeat, stripeFills } from './heldStripes';

const chart = chartWith([{ tick: 0, dur: 960, midi: 60 }, { tick: 960, dur: 480, midi: 62 }, { tick: 1440, dur: 480, midi: 64 }]);
const on = (midi: number, timeMs: number) => ({ midi, kind: 'on' as const, velocity: 80, timeMs });
const off = (midi: number, timeMs: number) => ({ midi, kind: 'off' as const, velocity: 0, timeMs });
const right = (noteIndex: number, midi: number): JudgeEvent => ({ type: 'NoteJudged', v: 2, timeMs: 0, verdict: 'correct', midi, noteIndex, stepIndex: noteIndex, bar: 0, firstTry: true, intervalErrorMs: 0, hints: { noteNames: false, fingers: false } });
const full = (beats: number) => beats * HOLD_RULES.beatMs * HOLD_RULES.fullAt;

describe('the stripes of the pieces\' staff (ft_1_61 rule 16)', () => {
  it('ft_1_61.AC29 are pale until their note is right, then whole at once', () => {
    expect(stripeFills(chart, ['correct', 'pending', 'missed'], null)).toEqual([1, 0, 0]);
  });

  it('ft_1_61.AC29 with holding on fill while the key is down, by the note\'s length, and stay where it came up', () => {
    const keys = new HeldKeys();
    const at = (nowMs: number) => stripeFills(chart, ['correct', 'pending', 'pending'], keys, nowMs)[0]!;
    keys.key(on(60, 1000));
    keys.judged([right(0, 60)]);
    expect(at(1000)).toBe(0);
    expect(at(1000 + full(1))).toBeCloseTo(0.5);
    keys.key(off(60, 1000 + full(1)));
    expect(at(99_000)).toBeCloseTo(0.5);
    // a click switched on later does not move it
    keys.beatMs = HOLD_RULES.beatMs * 2;
    expect(at(99_000)).toBeCloseTo(0.5);
    // played again it starts anew, to that click half as fast, and held its length it is whole
    keys.key(on(60, 100_000));
    keys.judged([right(0, 60)]);
    expect(at(100_000)).toBe(0);
    expect(at(100_000 + full(2))).toBeCloseTo(0.5);
    expect(at(100_000 + full(4))).toBe(1);
  });

  it('ft_1_61.AC29 a right note whose key was not heard here (a pass picked up again) has its stripe whole', () => {
    expect(stripeFills(chart, ['correct', 'correct', 'pending'], new HeldKeys())).toEqual([1, 1, 0]);
  });

  it('ft_1_61.AC29 a tied note fills on into the next head, whose own turn never comes', () => {
    const tied = chartWith([{ tick: 0, dur: 960, midi: 60, tieNext: true }, { tick: 960, dur: 480, midi: 60 }, { tick: 1440, dur: 480, midi: 64 }]);
    const keys = new HeldKeys();
    keys.key(on(60, 0));
    keys.judged([right(0, 60)]);
    const fills = (beats: number) => stripeFills(tied, ['correct', 'pending', 'pending'], keys, full(beats)).map((f) => Math.round(f * 100) / 100);
    expect(fills(1)).toEqual([0.5, 0, 0]);
    expect(fills(2.5)).toEqual([1, 0.5, 0]);
    expect(stripeFills(tied, ['correct', 'pending', 'pending'], null)).toEqual([1, 1, 0]);
  });

  it('ft_1_61.AC29 a unison of the two hands, one key, fills both its stripes alike', () => {
    const unison = chartWith([{ tick: 0, dur: 960, midi: 60 }, { tick: 0, dur: 960, midi: 60, track: 'lh' }]);
    const keys = new HeldKeys();
    keys.key(on(60, 0));
    keys.judged([right(0, 60)]);
    expect(stripeFills(unison, ['correct', 'correct'], keys, full(1)).map((f) => Math.round(f * 100) / 100)).toEqual([0.5, 0.5]);
  });

  it('ft_1_61.AC29 a run that starts on a note tied from the bar before asks it, so its stripe is painted', () => {
    const piece = chartWith([{ tick: 0, dur: 1920, midi: 60, tieNext: true }, { tick: 1920, dur: 960, midi: 60 }, { tick: 2880, dur: 960, midi: 62 }]);
    const run = sliceChart(piece, 1, 1);
    expect(stripeFills(run, run.notes.map(() => 'correct'), null)).toEqual([1, 1]);
  });

  it('ft_1_61.AC29 fill at the clock of the run, a silent one\'s too, else at the click, else at no set beat', () => {
    expect(stripeBeat({ clock: 100, click: null })).toBe(600);
    expect(stripeBeat({ clock: 100, click: 900 })).toBe(600);
    expect(stripeBeat({ clock: null, click: 900 })).toBe(900);
    expect(stripeBeat({ clock: null, click: null })).toBeNull();
  });

  it('ft_1_61.AC29 fill with the key that plays the note on a piano too short for it', () => {
    const keys = new HeldKeys((midi) => midi - 12);
    keys.key(on(48, 0));
    keys.judged([right(0, 60)]);
    keys.key(off(48, full(1)));
    expect(stripeFills(chart, ['correct', 'pending', 'pending'], keys, 5000)[0]).toBeCloseTo(0.5);
  });
});
