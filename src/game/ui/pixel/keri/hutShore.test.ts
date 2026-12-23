import { describe, expect, it } from 'vitest';
import { BOULDER, docksPlan, docksProject, LAMP, TOWER_EAVES, TOWER_FLOOR } from '../../../../core/layout/docks.ts';
import { docksPalette, docksRuns } from './docksPicture.ts';
import { paintFairyFar } from './hutFairyFar.ts';
import { paintHutShore, type HutPart } from './hutShore.ts';
import { EAVES, FLOOR } from './hutTimber.ts';

describe('the docks hut seen from the shore', () => {
  const { fine: { w, h } } = docksPlan(), F = docksRuns(), seen = new Map<HutPart, { x: number; y: number }[]>();
  const runs = { stone: F.stone!, straw: F.thatch!, wood: F.wood!, moss: F.bush! };
  const own = new Set(Object.values(runs).flat());
  let strange = 0;
  paintHutShore((part, x, y, c) => { seen.set(part, [...(seen.get(part) ?? []), { x, y }]); if (!own.has(c)) strange++; }, w, h, runs, docksPalette('day'), -0.35);
  const middle = (part: HutPart): number => seen.get(part)!.reduce((sum, p) => sum + p.x, 0) / seen.get(part)!.length;

  it('is the hut of the hut\'s own scenes: the same floor and eaves', () => {
    expect(TOWER_FLOOR).toBeCloseTo(FLOOR, 5);
    expect(TOWER_EAVES).toBeCloseTo(EAVES, 5);
  });
  it('stands on the boulder, over the horizon, in the docks\' own colours', () => {
    expect(strange).toBe(0);
    expect(Math.abs(middle('hut') - docksProject(BOULDER.x, FLOOR, BOULDER.z).x)).toBeLessThan(12);
    expect(Math.max(...seen.get('hut')!.map((p) => p.y))).toBeLessThan(docksPlan().horizon + 8);
  });
  it('has the stone fairy at the boulder\'s left, her firepan out over the walk', () => {
    expect(middle('fairy')).toBeLessThan(middle('rock') - 30);
    expect(LAMP.x).toBeLessThan(BOULDER.x - BOULDER.r);
    let left = 99, iron = 99;
    paintFairyFar((x, _y, _light, of) => { left = Math.min(left, x); if (of === 'iron') iron = Math.min(iron, x); });
    expect(iron).toBe(left);
  });
});
