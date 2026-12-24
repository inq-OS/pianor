import { describe, expect, it } from 'vitest';
import { chartWith } from '../../../tests/helpers/charts';
import type { JudgeEvent } from '../judge/types';
import { HOLD_RULES } from './hold';
import { HeldKeys, stripeFills } from './heldStripes';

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
    const at = (nowMs: number, beatMs: number | null = null) => stripeFills(chart, ['correct', 'pending', 'pending'], { key: (n) => keys.of(n), nowMs, beatMs })[0]!;
    keys.key(on(60, 1000));
    keys.judged([right(0, 60)]);
    expect(at(1000)).toBe(0);
    expect(at(1000 + full(1))).toBeCloseTo(0.5);
    // to a click twice as slow it is half as far
    expect(at(1000 + full(1), HOLD_RULES.beatMs * 2)).toBeCloseTo(0.25);
    keys.key(off(60, 1000 + full(1)));
    expect(at(99_000)).toBeCloseTo(0.5);
    // played again (a loop's next lap) it starts anew, and held its length it is whole
    keys.key(on(60, 100_000));
    keys.judged([right(0, 60)]);
    expect(at(100_000)).toBe(0);
    expect(at(100_000 + full(2))).toBe(1);
  });

  it('ft_1_61.AC29 a right note whose key was not heard here (a pass picked up again) has its stripe whole', () => {
    expect(stripeFills(chart, ['correct', 'correct', 'pending'], { key: () => undefined, nowMs: 0, beatMs: null })).toEqual([1, 1, 0]);
  });

  it('ft_1_61.AC29 a tied note fills on into the next head, whose own turn never comes', () => {
    const tied = chartWith([{ tick: 0, dur: 960, midi: 60, tieNext: true }, { tick: 960, dur: 480, midi: 60 }, { tick: 1440, dur: 480, midi: 64 }]);
    const fills = (beats: number) => stripeFills(tied, ['correct', 'pending', 'pending'], { key: () => ({ pressMs: 0, releaseMs: null }), nowMs: full(beats), beatMs: null });
    expect(fills(1).map((f) => Math.round(f * 100) / 100)).toEqual([0.5, 0, 0]);
    expect(fills(2.5).map((f) => Math.round(f * 100) / 100)).toEqual([1, 0.5, 0]);
    expect(stripeFills(tied, ['correct', 'pending', 'pending'], null)).toEqual([1, 1, 0]);
  });
});
