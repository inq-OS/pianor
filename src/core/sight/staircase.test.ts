// Covers ft_1_49.AC6: the staircase steps up at the line, down under it, and never locks a frame.
import { describe, expect, it } from 'vitest';
import rulesJson from '../../../content/trainer/sight.json';
import { parseSightRules, rulesFor } from './rules';
import { heldFrame, nextFrame, startFrame, type Frame, type FrameResult } from './staircase';

const rules = parseSightRules(rulesJson);
const MAX_LEVEL = 7;
const start = startFrame(rules);
const run = (frame: Frame, rightOnTime: number, pulse = 1): FrameResult => ({ frame, rightOnTime, pulse });
const at = (frame: Frame, shares: readonly number[]) => shares.map((s) => run(frame, s));

describe('the First sight staircase', () => {
  it('ft_1_58.AC17 goes to twelve bars in a blues alone, and back to eight in any other focus', () => {
    const eight: Frame = { level: 6, bars: 8, bpm: 65, climb: 1 }, blues = rulesFor(rules, 'style-blues');
    expect(nextFrame(eight, at(eight, [1, 1, 1]), blues, MAX_LEVEL).frame).toEqual({ ...eight, bars: 12, climb: 2 });
    expect(nextFrame(eight, at(eight, [1, 1, 1]), rulesFor(rules, 'style-cool'), MAX_LEVEL).frame.bars).toBe(8);
    expect(heldFrame({ ...eight, bars: 12 }, blues).bars).toBe(12);
    const cut = heldFrame({ ...eight, bars: 12, climb: 2 }, rulesFor(rules, 'any'));
    expect(cut).toEqual(eight);
    expect(nextFrame(cut, at(cut, [1, 1, 1]), rules, MAX_LEVEL).frame).toEqual({ level: 7, bars: 8, bpm: 60, climb: 0 });
    expect(nextFrame(cut, at(cut, [1, 1, 1]), blues, MAX_LEVEL).frame).toEqual({ ...eight, bars: 12, climb: 2 });
  });

  it('starts at the frame of the rules', () => {
    expect(start).toEqual({ level: 1, bars: 4, bpm: 60, climb: 0 });
  });

  it('steps up after 3 of the latest 5 at the line: the tempo, then the longer passage, then the next level', () => {
    const one = nextFrame(start, at(start, [0.95, 0.5, 0.92, 1]), rules, MAX_LEVEL);
    expect(one).toEqual({ frame: { level: 1, bars: 4, bpm: 65, climb: 1 }, step: 'up' });
    const two = nextFrame(one.frame, at(one.frame, [1, 1, 1]), rules, MAX_LEVEL);
    expect(two).toEqual({ frame: { level: 1, bars: 8, bpm: 65, climb: 2 }, step: 'up' });
    const three = nextFrame(two.frame, at(two.frame, [1, 1, 1]), rules, MAX_LEVEL);
    expect(three).toEqual({ frame: { level: 2, bars: 4, bpm: 60, climb: 0 }, step: 'up' });
  });

  it('goes on from a kept frame of a length no passage has any more with the longer one, and from the start with none kept', () => {
    expect(heldFrame({ level: 2, bars: 5, bpm: 65, climb: 2 }, rules)).toEqual({ level: 2, bars: 8, bpm: 65, climb: 2 });
    expect(heldFrame({ level: 2, bars: 4, bpm: 65, climb: 1 }, rules)).toEqual({ level: 2, bars: 4, bpm: 65, climb: 1 });
    expect(heldFrame(undefined, rules)).toEqual(start);
  });

  it('needs the pulse kept too', () => {
    const history = [run(start, 1, 0.9), run(start, 1, 0.9), run(start, 1, 0.9)];
    expect(nextFrame(start, history, rules, MAX_LEVEL).step).toBeNull();
  });

  it('counts only passages at this frame, and only the latest 5', () => {
    const other = { ...start, bpm: 80 };
    expect(nextFrame(start, [...at(start, [1, 1]), ...at(other, [1, 1, 1])], rules, MAX_LEVEL).step).toBeNull();
    expect(nextFrame(start, at(start, [1, 1, 1, 0.7, 0.7, 0.7, 0.7, 0.7]), rules, MAX_LEVEL).step).toBeNull();
  });

  it('steps down after 3 of the latest 5 under 60 %, the exact way back', () => {
    const up = { level: 2, bars: 4, bpm: 60, climb: 0 as const };
    const down = nextFrame(up, at(up, [0.5, 0.9, 0.3, 0.59]), rules, MAX_LEVEL);
    expect(down).toEqual({ frame: { level: 1, bars: 8, bpm: 65, climb: 2 }, step: 'down' });
    expect(nextFrame(down.frame, at(down.frame, [0.1, 0.1, 0.1]), rules, MAX_LEVEL).frame).toEqual({ level: 1, bars: 4, bpm: 65, climb: 1 });
  });

  it('ft_1_49.AC6 in passages like a piece only the tempo and the length move, up and down, inside the limits', () => {
    const step = (frame: Frame, share: number) => nextFrame(frame, at(frame, [share, share, share]), rules, MAX_LEVEL, 'piece').frame;
    const frames = [start];
    for (let i = 0; i < 4; i++) frames.push(step(frames.at(-1)!, 1));
    expect(frames.map((f) => [f.level, f.bars, f.bpm])).toEqual([[1, 4, 60], [1, 4, 65], [1, 8, 65], [1, 4, 70], [1, 8, 70]]);
    let top = start;
    for (let i = 0; i < 80; i++) top = step(top, 1);
    expect(top).toMatchObject({ level: 1, bars: rules.bars.max });
    expect(top.bpm).toBeLessThanOrEqual(rules.bpm.max);
    expect(nextFrame(top, at(top, [1, 1, 1]), rules, MAX_LEVEL, 'piece').step).toBeNull();
    let low: Frame = { ...top, level: 3 };
    for (let i = 0; i < 80; i++) low = step(low, 0);
    expect(low).toMatchObject({ level: 3, bars: rules.bars.min, bpm: rules.bpm.min });
  });

  it('ft_1_49.AC6 a chosen long passage gets slower, then shorter, down to the easiest frame, like a piece or not', () => {
    for (const climbing of ['piece', 'level'] as const) {
      let frame: Frame = { level: 1, bars: rules.bars.max, bpm: 50, climb: 0 };
      for (let i = 0; i < 6; i++) frame = nextFrame(frame, at(frame, [0, 0, 0]), rules, MAX_LEVEL, climbing).frame;
      expect(frame).toMatchObject({ level: 1, bars: rules.bars.min, bpm: rules.bpm.min });
    }
  });

  it('ft_1_49.AC6 after a step only the passages played since count, so one good passage does not step back', () => {
    const higher: Frame = { ...start, bpm: 65, climb: 1 };
    const before = [...at(start, [1, 1, 1]), ...at(higher, [0, 0, 0])];
    expect(nextFrame(higher, before, rules, MAX_LEVEL)).toEqual({ frame: start, step: 'down' });
    expect(nextFrame(start, [...before, ...at(start, [0.8])], rules, MAX_LEVEL).step).toBeNull();
    expect(nextFrame(start, [...before, ...at(start, [1, 1, 1])], rules, MAX_LEVEL).step).toBe('up');
  });

  it('keeps a frame the student set: a step goes from it and stays inside the limits', () => {
    const chosen: Frame = { level: 7, bars: 8, bpm: 144, climb: 0 };
    const up = nextFrame(chosen, at(chosen, [1, 1, 1]), rules, MAX_LEVEL);
    expect(up.frame.bpm).toBeLessThanOrEqual(rules.bpm.max);
    expect(up.frame.bars).toBeLessThanOrEqual(rules.bars.max);
    expect(up.frame.level).toBe(7);
    // at the fastest tempo the tempo step is skipped: the longer passage, and the next level stays inside the limits
    const fastest: Frame = { level: 2, bars: 4, bpm: rules.bpm.max, climb: 0 };
    const bar = nextFrame(fastest, at(fastest, [1, 1, 1]), rules, MAX_LEVEL);
    expect(bar.frame).toEqual({ level: 2, bars: 8, bpm: rules.bpm.max, climb: 2 });
    const level = nextFrame(bar.frame, at(bar.frame, [1, 1, 1]), rules, MAX_LEVEL).frame;
    expect(level.level).toBe(3);
    expect(level.bpm).toBeGreaterThanOrEqual(rules.bpm.min);
    expect(level.bpm).toBeLessThanOrEqual(rules.bpm.max);
    const low: Frame = { level: 1, bars: 4, bpm: 40, climb: 0 };
    expect(nextFrame(low, at(low, [0, 0, 0]), rules, MAX_LEVEL)).toEqual({ frame: low, step: null });
  });
});
