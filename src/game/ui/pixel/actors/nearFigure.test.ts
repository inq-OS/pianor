import { describe, expect, it } from 'vitest';
import type { P, Shape } from './figureModel';
import { isSmall, nearTone } from './nearFigure';

/** A person larger than life size is drawn in flat tones with folds (d144). */

const sleeve = (x: number, y: number): Shape => ({ kind: 'cap', z: 5, mat: 'top', a: [x, y], b: [x + 6, y - 14], r1: 4, r2: 3 });
const coat = (x: number, y: number): Shape => ({ kind: 'poly', z: 4, mat: 'top', pts: [[x, y], [x + 16, y], [x + 18, y - 30], [x - 2, y - 30]] });
const places: P[] = Array.from({ length: 600 }, (_, i) => [(i % 20) - 2, -Math.floor(i / 20)]);
const tones = (s: Shape, x: number, y: number, v = 0.6, under = false): number[] => places.map(([px, py]) => nearTone(s, x + px, y + py, v, under));

describe('the tones of a person near the viewer', () => {
  it('draws cloth in two tones, the lighter and its folds', () => {
    for (const make of [sleeve, coat]) expect([...new Set(tones(make(20, 60), 20, 60))].sort()).toEqual([2, 3]);
  });

  it('lets the folds go with the body as it moves, so they do not crawl over it', () => {
    for (const make of [sleeve, coat]) expect(tones(make(27, 58), 27, 58)).toEqual(tones(make(20, 60), 20, 60));
  });

  it('lays a darker tone where one thing lies on another, and never leaves the ramp', () => {
    expect(new Set(tones(coat(20, 60), 20, 60, 0.6, true))).toEqual(new Set([1]));
    expect(Math.min(...tones({ ...coat(20, 60), shift: -3 }, 20, 60))).toBe(0);
  });

  it('leaves a button or a stick its old shading', () => {
    expect(isSmall({ kind: 'ell', z: 9, mat: 'trim', c: [0, 0], rx: 1, ry: 1 })).toBe(true);
    expect(isSmall(sleeve(0, 0))).toBe(false);
  });
});
