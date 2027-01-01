import { PRESS_RULES } from './pressRules';
import { describe, expect, it } from 'vitest';
import { SentTwice, VIRTUAL_SOURCE, type NoteEvent } from '.';

const key = (midi: number, timeMs: number, over: Partial<NoteEvent> = {}): NoteEvent => ({ kind: 'on', midi, velocity: 80, timeMs, source: 'midi', ...over });

describe('one press sent twice by a real keyboard (ft_0_08, ft_1_75)', () => {
  it('the same key again within a moment is not a second press, also when it goes on bouncing', () => {
    const twice = new SentTwice();
    expect([0, 20, 40, 100].map((ms) => twice.again(key(64, ms)))).toEqual([false, true, true, true]);
    expect(twice.again(key(64, 100 + PRESS_RULES.doubleMs))).toBe(false);
  });

  it('another key, a key let go and a later press are heard', () => {
    const twice = new SentTwice();
    expect(twice.again(key(62, 0))).toBe(false);
    expect(twice.again(key(60, 10))).toBe(false);
    expect(twice.again(key(60, 20, { kind: 'off', velocity: 0 }))).toBe(false);
    expect(twice.again(key(60, 20, { velocity: 0 }))).toBe(false);
    expect(twice.again(key(60, 30))).toBe(true);
  });

  it('a shorter time is kept where the music repeats the key fast', () => {
    const twice = new SentTwice();
    twice.again(key(60, 0));
    expect(twice.again(key(60, PRESS_RULES.bounceMs), PRESS_RULES.bounceMs)).toBe(false);
  });

  it('a fast repeat is heard by its time from the press itself, not from the bounce that followed it', () => {
    const twice = new SentTwice();
    expect([0, 15, 42].map((ms) => twice.again(key(60, ms), 28))).toEqual([false, true, false]);
  });

  it('a key that goes on bouncing past a short time is still one press', () => {
    const twice = new SentTwice();
    expect([0, 12, 24, 36].map((ms) => twice.again(key(60, ms), 28))).toEqual([false, true, true, true]);
    expect(twice.again(key(60, 69), 28)).toBe(false);
  });

  it('keys that cannot bounce are always heard', () => {
    const twice = new SentTwice();
    twice.again(key(60, 0, { source: VIRTUAL_SOURCE }));
    expect(twice.again(key(60, 5, { source: VIRTUAL_SOURCE }))).toBe(false);
  });
});
