// Covers ft_1_39.AC7.
import { describe, expect, it } from 'vitest';
import { lessonTrack, lineMiddle } from './lessonTrack';

describe('the numbered steps of a lesson', () => {
  it('ft_1_39.AC7 gives six steps boxes a finger can press, left of the gear and right of the line', () => {
    const boxes = lessonTrack(320, 6, 180);
    expect(boxes).toHaveLength(6);
    for (const [i, b] of boxes.entries()) {
      expect(b.w).toBeGreaterThanOrEqual(15);
      expect(b.h).toBeGreaterThanOrEqual(15);
      if (i > 0) expect(b.x).toBeGreaterThanOrEqual(boxes[i - 1]!.x + boxes[i - 1]!.w);
    }
    expect(boxes[0]!.x).toBeGreaterThan(180);
    expect(boxes.at(-1)!.x + boxes.at(-1)!.w).toBeLessThanOrEqual(320 - 24);
  });

  it('narrows the boxes beside a long line of the teacher\'s, no less than a number needs', () => {
    const boxes = lessonTrack(320, 6, 230);
    expect(boxes[0]!.x).toBeGreaterThan(230);
    expect(lessonTrack(320, 6, 290)[0]!.w).toBe(8);
  });

  it('a line too long for the middle moves left until the steps fit beside it, never under the Back button', () => {
    expect(lineMiddle(480, 6, 100)).toBe(240);
    for (const width of [200, 260]) {
      const middle = lineMiddle(480, 6, width, 400), boxes = lessonTrack(480, 6, middle + width / 2, 400);
      expect(middle - width / 2).toBeGreaterThanOrEqual(44);
      expect(boxes[0]!.x).toBeGreaterThan(middle + width / 2);
    }
    expect(lineMiddle(320, 6, 260)).toBe(44 + 130);
  });

  it('ends before the pictures left of the gear, so the lost-save sign never lies on a step', () => {
    const boxes = lessonTrack(320, 6, 180, 270);
    expect(boxes.at(-1)!.x + boxes.at(-1)!.w).toBeLessThanOrEqual(270);
    expect(boxes[0]!.x).toBeGreaterThan(180);
  });
});
