import { describe, expect, it } from 'vitest';
import keri from '../../../content/world/keri.json';
import { loadWorld, onLand } from '../world/world';
import { wayLength } from '../world/ways';
import { keriMapPlan } from './keriMap';
import { boatOnMap, LANDING, landingAt, QUAY_HEAD } from './mapBoat';
import { feetOnMap, wayFromQuay } from './mapWalk';

const plan = keriMapPlan(loadWorld(keri));

describe("the teacher's boat on the map (ft_1_27.AC2)", () => {
  it('ft_1_25.AC4 is nearer the southern quay every day, on the sea, in the part of the picture every screen shows', () => {
    const { middle } = plan;
    const far = Array.from({ length: 8 }, (_, day) => boatOnMap(day / 7)).map((at) => {
      expect(onLand(plan.map.world, plan.view.toWorld(at.x, at.y))).toBe(false);
      expect(at.x - 20).toBeGreaterThan(middle.x);
      expect(at.y + 6).toBeLessThan(middle.y + middle.h);
      return Math.hypot(at.x - QUAY_HEAD.x, at.y - QUAY_HEAD.y);
    });
    for (let i = 1; i < far.length; i++) expect(far[i]!).toBeLessThan(far[i - 1]! - 5);
    // before her time on her day it still stands off the quay
    expect(boatOnMap(0.99).x).toBeLessThan(boatOnMap(1).x - 30);
  });

  it('ft_1_27.AC2 on her day the boat sails in, then she walks from the quay to the house along the paths', () => {
    expect(landingAt(0)).toMatchObject({ walked: null, over: false });
    expect(landingAt(LANDING.sail).boat).toEqual(boatOnMap(1));
    expect(landingAt(LANDING.sail + LANDING.walk / 2)).toEqual({ boat: boatOnMap(1), walked: 0.5, over: false });
    expect(landingAt(LANDING.sail + LANDING.walk + LANDING.end)).toMatchObject({ walked: 1, over: true });
    const way = wayFromQuay(plan, QUAY_HEAD), end = feetOnMap(plan, way, 1);
    expect(feetOnMap(plan, way, 0).x).toBeCloseTo(QUAY_HEAD.x);
    expect(end.x / 2).toBeGreaterThan(plan.house.x);
    expect(end.x / 2).toBeLessThan(plan.house.x + plan.house.w);
    expect(way.length).toBeGreaterThan(5);
    expect(wayLength(way)).toBeGreaterThan(100);
  });
});
