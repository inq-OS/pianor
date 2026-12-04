import { describe, expect, it } from 'vitest';
import { centredOffset, fitScale, gapBetween, noteLines, SMALLEST_BUTTON_SCALE, SMALLEST_SCALE } from './fitText';

const chars = (line: string) => line.length * 6;

describe('fitting sharp text to its room', () => {
  it('a value that fits is drawn full size', () => {
    expect(fitScale(100, 100)).toBe(1);
    expect(fitScale(40, 100)).toBe(1);
  });

  it('a value that is too wide is drawn smaller, as small as its room asks, never under the least', () => {
    expect(fitScale(120, 100)).toBeCloseTo(100 / 120);
    expect(fitScale(400, 100)).toBe(SMALLEST_SCALE);
    expect(fitScale(400, 100, SMALLEST_BUTTON_SCALE)).toBe(SMALLEST_BUTTON_SCALE);
  });

  it('a note is broken into lines that fit at its smaller size', () => {
    const { lines, scale } = noteLines('one two three four five six seven eight nine ten', 60, chars);
    expect(scale).toBe(SMALLEST_SCALE);
    expect(lines.length).toBeGreaterThan(1);
    for (const line of lines) expect(chars(line) * scale).toBeLessThanOrEqual(60);
  });

  it('a smaller text keeps the middle of its capitals', () => {
    expect(centredOffset(1)).toBe(0);
    expect(centredOffset(0.8)).toBeCloseTo(0.7);
  });

  it('choices keep their gap while they fit, and close up to stay in the room, never closer than the least', () => {
    expect(gapBetween([20, 20], 100, 9, 3)).toBe(9);
    expect(gapBetween([40, 50], 100, 9, 3)).toBe(9);
    expect(gapBetween([50, 46], 100, 9, 3)).toBe(4);
    expect(gapBetween([60, 60], 100, 9, 3)).toBe(3);
    expect(gapBetween([60], 50, 9, 3)).toBe(9);
  });
});
