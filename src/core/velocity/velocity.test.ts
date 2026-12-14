import { describe, expect, it } from 'vitest';
import { KEYBOARD_VELOCITY, keyboardLoudness, loudnessOf, measureTouch, NOTHING_SEEN, scaleVelocity, seeVelocity } from './velocity';

describe('key touch layers (core_23)', () => {
  it('core_23.AC1 maps a velocity onto the keyboard model\'s own softest and hardest press, clamped', () => {
    const ez = KEYBOARD_VELOCITY['ez-220'];
    expect(keyboardLoudness(ez.soft, 'ez-220')).toBe(0);
    expect(keyboardLoudness(ez.loud, 'ez-220')).toBe(1);
    expect(keyboardLoudness(63, 'ez-220')).toBe(0.5);
    expect(keyboardLoudness(1, 'ez-220')).toBe(0);
    expect(keyboardLoudness(127, 'ez-220')).toBe(1);
    expect(keyboardLoudness(64, 'unknown')).toBeCloseTo(0.5, 2);
  });

  it('core_23.AC2 uses the player\'s measured range once there is one, the keyboard\'s before', () => {
    const child = { soft: 20, loud: 72 };
    expect(loudnessOf(20, 'ez-220', child)).toBe(0);
    expect(loudnessOf(72, 'ez-220', child)).toBe(1);
    expect(loudnessOf(46, 'ez-220', child)).toBe(0.5);
    expect(loudnessOf(72, 'ez-220', null)).toBe(keyboardLoudness(72, 'ez-220'));
    expect(loudnessOf(0, 'ez-220', child)).toBe(0);
  });

  it('a range with no span gives 0 below its top and 1 at it', () => {
    expect(scaleVelocity(40, { soft: 50, loud: 50 })).toBe(0);
    expect(scaleVelocity(50, { soft: 50, loud: 50 })).toBe(1);
  });

  it('core_23.AC3 measures a player from the medians of their soft and loud presses, and refuses too few or too close', () => {
    const soft = [22, 18, 20, 21, 90, 19, 20, 23];
    const loud = [70, 74, 72, 5, 71, 73, 72, 75];
    expect(measureTouch(soft, loud)).toEqual({ ok: true, range: { soft: 21, loud: 72 } });
    expect(measureTouch([20, 20, 20], loud)).toEqual({ ok: false, reason: 'too-few' });
    expect(measureTouch([40, 41, 42, 40, 41], [45, 46, 44, 45, 46])).toEqual({ ok: false, reason: 'too-close' });
    // releases are not presses
    expect(measureTouch([0, 0, 0, 0, 0, 20], loud)).toEqual({ ok: false, reason: 'too-few' });
  });

  it('keeps the softest and hardest press seen, ignoring releases', () => {
    const seen = [30, 0, 12, 99, 50].reduce(seeVelocity, NOTHING_SEEN);
    expect(seen).toEqual({ presses: 4, soft: 12, loud: 99 });
  });
});
