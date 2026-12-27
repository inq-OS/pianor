import { describe, expect, it } from 'vitest';
import { C } from '../pixel/palette';
import { RING_PAD, inkRing, writingBox } from './inkShapes';
import { partsBounds, shapeColours } from './shapes';

describe('the ink on a grown-up\'s page (d338)', () => {
  it('draws a box to write in, its ink red while it is the one being written in', () => {
    const quiet = writingBox(60, 12, false), active = writingBox(60, 12, true);
    expect([quiet.width, quiet.height]).toEqual([60, 12]);
    expect([...shapeColours(quiet)]).toEqual([C.ink]);
    expect([...shapeColours(active)]).toEqual([C.redDark]);
  });

  it('rings a word in red, clear of the word and inside its picture', () => {
    const ring = inkRing(40, 11);
    expect([ring.width, ring.height]).toEqual([40 + 2 * RING_PAD, 11 + 2 * RING_PAD]);
    expect([...shapeColours(ring)]).toEqual([C.redDark]);
    const b = partsBounds(ring.parts);
    expect(b.left).toBeGreaterThanOrEqual(0);
    expect(b.top).toBeGreaterThanOrEqual(0);
    expect(b.right).toBeLessThanOrEqual(ring.width);
    expect(b.bottom).toBeLessThanOrEqual(ring.height);
    expect(b.right - b.left).toBeGreaterThan(40);
  });
});
