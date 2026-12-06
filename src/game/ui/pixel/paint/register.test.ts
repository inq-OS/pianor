import { describe, expect, it } from 'vitest';
import { HAT, hatPicture } from '../menuArt';
import { C } from '../palette';
import { RING_PAD, RULING_PALETTE, inkDot, inkField, inkRing, paintRuling } from './register';

/** The teacher's plain pages and the academic hat (d145). */
describe('the teacher\'s pages', () => {
  it('rules its rows straight across both columns but not the gap between them, and its columns down the page', () => {
    const ruling = paintRuling(200, 100, { rows: [40, 60], from: 10, to: 190, gutter: [95, 105], columns: [150], top: 30, bottom: 70 });
    const at = (x: number, y: number) => ruling.pixels[y * 200 + x]!;
    const row = (y: number, from: number, to: number) => Array.from({ length: to - from }, (_, i) => at(from + i, y));
    expect(row(40, 10, 95).every((p) => p === 1)).toBe(true);
    expect(row(40, 106, 191).every((p) => p === 1)).toBe(true);
    expect(row(40, 96, 105).every((p) => p === 0)).toBe(true);
    expect(Array.from({ length: 41 }, (_, i) => at(150, 30 + i)).every((p) => p === 1)).toBe(true);
    expect(at(150, 20)).toBe(0);
    expect(ruling.pixels.every((p) => p < RULING_PALETTE.length)).toBe(true);
  });

  it('draws a box to write in by hand: open corners, its ink red while it is the one being written in', () => {
    const quiet = inkField(60, 24, false), active = inkField(60, 24, true);
    expect({ w: quiet.width, h: quiet.height }).toEqual({ w: 60, h: 24 });
    expect(quiet.pixels[0]).toBe(0);
    expect(quiet.pixels[12 * 60]).toBe(C.ink);
    expect(quiet.pixels[12 * 60 + 30]).toBe(0);
    expect(active.pixels.filter((p) => p === C.redDark).length).toBeGreaterThan(100);
    expect(active.pixels.every((p) => p === 0 || p === C.redDark)).toBe(true);
  });

  it('rings a name in red ink, round and open in the middle', () => {
    const ring = inkRing(40, 16);
    expect(ring.width).toBe(40 + 2 * RING_PAD);
    expect(ring.height).toBe(16 + 2 * RING_PAD);
    expect(ring.pixels.filter((p) => p === C.redDark).length).toBeGreaterThan(60);
    expect(ring.pixels[Math.floor(ring.height / 2) * ring.width + Math.floor(ring.width / 2)]).toBe(0);
    expect(ring.pixels.every((p) => p === 0 || p === C.redDark)).toBe(true);
  });

  it('marks a status with a dot of its colour inside a rim of ink', () => {
    const dot = inkDot(C.purple, 11);
    expect(dot.pixels[5 * 11 + 5]).toBe(C.purple);
    expect(dot.pixels[5 * 11]).toBe(C.ink);
    expect(dot.pixels[0]).toBe(0);
  });
});

describe('the academic hat', () => {
  it('is a dark mortarboard with a gold tassel, its size fitting the scroll\'s head', () => {
    const hat = hatPicture();
    expect({ w: hat.width, h: hat.height }).toEqual(HAT);
    const count = (colour: number) => hat.pixels.filter((p) => p === colour).length;
    expect(count(C.ink)).toBeGreaterThan(20);
    expect(count(C.gold) + count(C.goldDark)).toBeGreaterThan(8);
    expect(count(C.duskLight)).toBeGreaterThan(4);
    // the tassel hangs below the board on the right
    expect(hat.pixels[11 * HAT.w + 14]).toBe(C.gold);
  });
});
