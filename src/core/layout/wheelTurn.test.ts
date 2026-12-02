// Covers ft_0_16.AC11.
import { describe, expect, it } from 'vitest';
import { WHEEL_IDLE, WHEEL_QUIET_MS, WHEEL_STEP, wheelTurn, type WheelGesture } from './wheelTurn';

/** Feed wheel deltas at the given times; the turns they make, in order. */
function feed(events: readonly { dy: number; at: number }[]): number[] {
  let gesture: WheelGesture = WHEEL_IDLE;
  const turns: number[] = [];
  for (const { dy, at } of events) {
    const step = wheelTurn(gesture, dy, at);
    gesture = step.gesture;
    if (step.turn !== 0) turns.push(step.turn);
  }
  return turns;
}

describe('ft_0_16.AC11 the wheel turns one page per swipe', () => {
  it('turns one page for one notch of a mouse wheel, down to the next page and up to the one before', () => {
    expect(feed([{ dy: 100, at: 0 }])).toEqual([1]);
    expect(feed([{ dy: -100, at: 0 }])).toEqual([-1]);
  });

  it('turns once for a touchpad swipe of many small deltas with its coasting tail', () => {
    const swipe = Array.from({ length: 60 }, (_, i) => ({ dy: 12 - i * 0.18, at: i * 16 }));
    expect(feed(swipe)).toEqual([1]);
  });

  it('waits for enough wheel before turning, so a brush of the touchpad turns nothing', () => {
    expect(feed([{ dy: 4, at: 0 }, { dy: 6, at: 16 }])).toEqual([]);
    expect(feed([{ dy: WHEEL_STEP / 2, at: 0 }, { dy: WHEEL_STEP / 2, at: 16 }])).toEqual([1]);
  });

  it('turns again for a second notch after a short quiet gap', () => {
    expect(feed([{ dy: 100, at: 0 }, { dy: 100, at: WHEEL_QUIET_MS + 1 }])).toEqual([1, 1]);
  });

  it('turns once for a fast spin of notches with no quiet gap between them', () => {
    expect(feed([0, 40, 80, 120, 160].map((at) => ({ dy: 100, at })))).toEqual([1]);
  });

  it('turns back at once when the swipe changes direction', () => {
    expect(feed([{ dy: 100, at: 0 }, { dy: -100, at: 40 }])).toEqual([1, -1]);
  });

  it('ignores a delta of zero (a sideways swipe)', () => {
    expect(feed([{ dy: 0, at: 0 }])).toEqual([]);
  });
});
