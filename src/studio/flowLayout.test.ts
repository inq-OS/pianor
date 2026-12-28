// Covers ft_1_43 rule 10: where the steps and the ways of a lesson's flow stand.
import { describe, expect, it } from 'vitest';
import type { Way } from '../core/studio/ways';
import { layoutFlow, STEP } from './flowLayout';

const next = (n: number): Way[] => Array.from({ length: n - 1 }, (_, i) => ({ from: i, to: i + 1, side: 'right' }));

describe('the flow of a lesson', () => {
  it('stands in a row in the steps\' order, a way to the next a level arrow between two boxes', () => {
    const { boxes, ways, w } = layoutFlow(3, next(3));
    expect(new Set(boxes.map((b) => b.y)).size).toBe(1);
    ways.forEach((way, i) => {
      expect(way.points.map((p) => p.y)).toEqual([way.points[0]!.y, way.points[0]!.y]);
      expect(way.points[0]!.x).toBeGreaterThan(boxes[i]!.x + STEP.w);
      expect(way.points[1]!.x).toBe(boxes[i + 1]!.x);
    });
    expect(w).toBeGreaterThan(boxes[2]!.x + STEP.w);
  });

  it('wrong answers go under the row and other right ones over it, no two on one another, all on the board', () => {
    const others: Way[] = [{ from: 2, to: 0, side: 'wrong' }, { from: 3, to: 0, side: 'wrong' }, { from: 1, to: 0, side: 'wrong' }, { from: 3, to: 4, side: 'wrong' }, { from: 3, to: 5, side: 'right' }, { from: 4, to: 3, side: 'right' }];
    const flow = layoutFlow(6, [...next(6), ...others]), level = flow.ways.filter((w) => w.points.length === 4);
    for (const way of level) {
      const y = way.points[1]!.y;
      expect(way.side === 'wrong' ? y > flow.boxes[0]!.y + STEP.h : y < flow.boxes[0]!.y).toBe(true);
      expect(y).toBeGreaterThan(0);
      expect(y).toBeLessThan(flow.h);
    }
    const spans = level.map((w) => ({ y: w.points[1]!.y, low: Math.min(w.points[1]!.x, w.points[2]!.x), high: Math.max(w.points[1]!.x, w.points[2]!.x) }));
    spans.forEach((a, i) => spans.slice(i + 1).forEach((b) => expect(a.y !== b.y || a.high < b.low || b.high < a.low).toBe(true)));
    // each comes in at a place of its own
    const ends = level.map((w) => `${w.points[3]!.x} ${w.points[3]!.y}`);
    expect(new Set(ends).size).toBe(ends.length);
  });
});
