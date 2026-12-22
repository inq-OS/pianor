// Covers ft_Y_21 rule 6 (the snippet's goal slab: gold once the goal is reached).
import { describe, expect, it } from 'vitest';
import { C } from '../ui/pixel/palette';
import { createBitmap } from '../ui/pixel/bitmap';
import { CARRIER_BOB, foldMark, goalPlate, hallwayPoses, SHAKE, shakeOffset, stepDots, tokenPicture, withHome } from './errandsArt';

describe('the goal slab of a snippet row (ft_Y_21)', () => {
  it('ft_Y_21 is dark in ink while the goal is ahead and rimmed in gold once it is reached, at any scale', () => {
    for (const unit of [1, 2]) {
      const ahead = goalPlate(30, 12, false, unit), reached = goalPlate(30, 12, true, unit);
      expect([reached.width, reached.height]).toEqual([30 * unit, 12 * unit]);
      expect(ahead.pixels.includes(C.gold)).toBe(false);
      expect(ahead.pixels.includes(C.goldDark)).toBe(false);
      expect(reached.pixels.includes(C.gold) && reached.pixels.includes(C.goldDark)).toBe(true);
      // the same slab otherwise: only its colours change
      expect(reached.pixels.map((p) => (p === 0 ? 0 : 1)).join()).toBe(ahead.pixels.map((p) => (p === 0 ? 0 : 1)).join());
      // the rim is one art pixel thick whatever the scale, the four corners off
      expect(ahead.pixels[0]).toBe(C.clear);
      expect(ahead.pixels[unit * ahead.width + unit * 3]).toBe(C.umberLight);
    }
  });
});

describe('the painted carrier in the hallway (ft_Y_17.AC3)', () => {
  const frame = { w: 4, h: 6, anchor: { x: 2, y: 5 }, rgba: new Uint8Array(4 * 6 * 4).fill(255) };
  // the hallway shows through the doorway only in its left half
  const mask = createBitmap(10, 10);
  for (let y = 0; y < 10; y++) for (let x = 0; x < 2; x++) mask.pixels[y * 10 + x] = 1;
  const hall = { x: 100, y: 50, frames: [mask] };

  it('ft_Y_17.AC3 stands on its feet, cut to where the hallway shows, and bobs one pixel up in its second pose', () => {
    const { poses, box } = hallwayPoses(frame, { x: 101, y: 57 }, hall);
    expect(box).toEqual({ x: 99, y: 52, w: 4, h: 6 });
    expect(poses.map((p) => p.y)).toEqual([52, 52 - CARRIER_BOB.lift]);
    const seen = (art: { width: number; rgba: ArrayLike<number> }) => [...Array(art.rgba.length / 4).keys()].filter((i) => art.rgba[i * 4 + 3]).map((i) => i % art.width);
    // columns 1 and 2 of the figure lie over the mask's x 100 and 101; the rest is behind the wall
    expect(new Set(seen(poses[0]!.art))).toEqual(new Set([1, 2]));
  });

  it('ft_Y_17.AC5 a token with no painted picture yet (the pizza) still shows on the fine grid, as large as a painted one', () => {
    expect(tokenPicture('pizza').width).toBe(32);
    expect(tokenPicture('ice-cream').width).toBeGreaterThan(16);
    expect(withHome(createBitmap(20, 20), 2).width).toBe(28);
  });
});

describe('the marks of a task of steps on the desk (ft_Y_17.AC37)', () => {
  it('ft_Y_17.AC37 the open mark points down where the closed one points right', () => {
    const closed = foldMark(false), open = foldMark(true);
    expect([open.width, open.height]).toEqual([closed.width, closed.height]);
    // each is the other turned over its diagonal
    for (let y = 0; y < open.height; y++) for (let x = 0; x < open.width; x++) expect(open.pixels[y * open.width + x]).toBe(closed.pixels[x * open.width + y]);
    expect(open.pixels).not.toEqual(closed.pixels);
  });

  it('ft_Y_17.AC37 a dot for each step, filled for each one done', () => {
    const ink = (done: number, total: number) => stepDots(done, total).pixels.filter((p) => p === C.ink).length;
    expect(stepDots(0, 6).width).toBeGreaterThan(stepDots(0, 2).width);
    const more = [0, 1, 2, 3].map((done) => ink(done, 3));
    expect(more).toEqual([...more].sort((a, b) => a - b));
    expect(new Set(more).size).toBe(4);
  });
});

describe('the shake of a locked row\'s box (ft_Y_17.AC23)', () => {
  it('ft_Y_17.AC23 swings to both sides, small, and ends where it began', () => {
    const seen = Array.from({ length: SHAKE.ms }, (_, ms) => shakeOffset(ms));
    expect(Math.max(...seen)).toBeGreaterThan(0.5);
    expect(Math.min(...seen)).toBeLessThan(-0.5);
    expect(Math.max(...seen.map(Math.abs))).toBeLessThanOrEqual(SHAKE.reach);
    expect(shakeOffset(SHAKE.ms)).toBe(0);
  });
});
