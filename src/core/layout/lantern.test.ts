import { describe, expect, it } from 'vitest';
import { bearing } from '../world/world';
import { LANTERN, LANTERN_PICTURE, lanternGround, lanternPlan } from './lantern';
import { ART_DETAIL } from './frame';

const plan = lanternPlan();
const { w: W, h: H } = plan.fine;
const eye = { x: LANTERN.eye.east, y: LANTERN.eye.north }, tower = { x: 0, y: 0 };

describe('the lantern over Keri: the plan of the main menu\'s picture (ft_1_07)', () => {
  it('the picture is the whole screen: no band lies under the main menu (no lower section)', () => {
    expect(plan.fine).toEqual({ w: LANTERN_PICTURE.w * ART_DETAIL, h: LANTERN_PICTURE.h * ART_DETAIL });
    expect(W).toBe(640);
    expect(H).toBe(360);
  });

  it('the horizon is where the viewer\'s eye is, never on the middle row (art-direction rule 21)', () => {
    expect(plan.horizon / H).toBeGreaterThan(0.35);
    expect(plan.horizon / H).toBeLessThan(0.65);
    expect(plan.horizon).not.toBe(H / 2);
  });

  it('the viewer hangs in the air a few metres from the lantern, at its height, and looks south-west past it over the sea', () => {
    expect(Math.hypot(eye.x - tower.x, eye.y - tower.y)).toBeGreaterThan(3);
    expect(Math.hypot(eye.x - tower.x, eye.y - tower.y)).toBeLessThan(12);
    expect(LANTERN.overSea).toBeGreaterThan(25);
    expect(LANTERN.heading).toBeGreaterThan(200);
    expect(LANTERN.heading).toBeLessThan(240);
    // the lighthouse itself stands ahead and to the right of where the viewer looks, where the painter puts the lantern
    const turn = ((bearing(eye, tower) - LANTERN.heading + 540) % 360) - 180;
    expect(turn).toBeGreaterThan(5);
    expect(turn).toBeLessThan(40);
    expect(Math.abs(W / 2 + LANTERN.lens * Math.tan((turn * Math.PI) / 180) - plan.lantern.x)).toBeLessThan(12);
  });

  it('a pixel under the horizon is a place on the water: nearer the viewer lower down, along the way they look in the middle column', () => {
    const near = lanternGround(W / 2, H - 1)!, far = lanternGround(W / 2, plan.horizon + 20)!;
    const off = (p: { x: number; y: number }) => Math.hypot(p.x - eye.x, p.y - eye.y);
    expect(off(near)).toBeLessThan(off(far));
    expect(off(near)).toBeGreaterThan(20);
    expect(bearing(eye, far)).toBeCloseTo(LANTERN.heading, 4);
    expect(lanternGround(100, plan.horizon)).toBeNull();
    expect(lanternGround(100, plan.horizon - 20)).toBeNull();
  });

  it('the lantern stands whole in the picture from its gallery to the top of its dome, right of the middle, where it stays, and takes most of its height: grand', () => {
    const { x, floor, ring, top } = plan.lantern;
    expect(x - ring).toBeGreaterThan(W / 2);
    expect(x + ring).toBeLessThan(W);
    expect(top).toBeGreaterThanOrEqual(2);
    expect(floor).toBeLessThan(H);
    expect(floor - top).toBeGreaterThan(H * 0.7);
    // the eye is at the height of its glass: the horizon crosses the panes
    expect(plan.horizon).toBeGreaterThan(plan.lantern.glass.top);
    expect(plan.horizon).toBeLessThan(plan.lantern.glass.bottom);
    // the light sits in the glass
    expect(plan.light.y).toBeGreaterThan(plan.lantern.glass.top);
    expect(plan.light.y).toBeLessThan(plan.lantern.glass.bottom);
    expect(Math.abs(plan.light.x - x)).toBeLessThan(ring / 4);
  });
});
