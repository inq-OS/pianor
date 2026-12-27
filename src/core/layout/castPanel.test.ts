import { describe, expect, it } from 'vitest';
import { castPanel } from './castPanel';
import { frameCorners } from './frame';
import { rectRight, type Rect } from './rect';

const apart = (a: Rect, b: Rect) => rectRight(a) <= b.x || rectRight(b) <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;

describe('the panel of who is in a scene (ft_Y_20.AC9)', () => {
  for (const [width, count] of [[320, 3], [320, 14], [480, 20]] as const) it(`ft_Y_20.AC9 holds ${count} faces and the way back, apart and on the screen, at width ${width}`, () => {
    const corner = frameCorners(width).settings, { box, faces, undo } = castPanel(width, corner, count), all = [...faces, undo];
    expect(faces).toHaveLength(count);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(rectRight(box)).toBeLessThanOrEqual(width);
    expect(box.y).toBeGreaterThanOrEqual(corner.y + corner.h);
    for (const [i, r] of all.entries()) {
      expect(r.x >= box.x && r.y >= box.y && rectRight(r) <= rectRight(box) && r.y + r.h <= box.y + box.h).toBe(true);
      for (const other of all.slice(i + 1)) expect(apart(r, other)).toBe(true);
    }
  });
});
