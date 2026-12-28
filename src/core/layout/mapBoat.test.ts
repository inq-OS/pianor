import { describe, expect, it } from 'vitest';
import { MAP_MAIN } from './keriMap';
import { boatOnMap, FISHER_BERTHS, fisherBerth, LANDING, landingAt, PIER_HEAD } from './mapBoat';

describe("the teacher's boat on the map (ft_1_27.AC2)", () => {
  it('ft_1_25.AC4 is nearer the pier every day, in the part of the picture every screen shows', () => {
    const far = Array.from({ length: 8 }, (_, day) => boatOnMap(day / 7)).map((at) => {
      expect(at.x + 18).toBeLessThanOrEqual(MAP_MAIN.w);
      return Math.hypot(at.x - PIER_HEAD.x, at.y - PIER_HEAD.y);
    });
    for (let i = 1; i < far.length; i++) expect(far[i]!).toBeLessThan(far[i - 1]! - 5);
    // before her time on her day it still stands off the pier
    expect(boatOnMap(0.99).x).toBeGreaterThan(boatOnMap(1).x + 15);
  });

  it('ft_1_27.AC2 on her day the boat sails in to the pier, then she walks to the house', () => {
    expect(landingAt(0)).toMatchObject({ walked: null, over: false });
    expect(landingAt(LANDING.sail).boat).toEqual(boatOnMap(1));
    expect(Math.hypot(boatOnMap(1).x - PIER_HEAD.x, boatOnMap(1).y - PIER_HEAD.y)).toBeLessThan(30);
    expect(landingAt(LANDING.sail + LANDING.walk / 2)).toEqual({ boat: boatOnMap(1), walked: 0.5, over: false });
    expect(landingAt(LANDING.sail + LANDING.walk + LANDING.end)).toMatchObject({ walked: 1, over: true });
  });
});

describe("the fisherman's boat on the map (ft_1_18.AC2)", () => {
  it('ft_1_18.AC2 lies in every one of its berths in turn, never two days in the same, never where the teacher sails', () => {
    for (const wind of [0, 3]) {
      const days = Array.from({ length: 24 }, (_, day) => fisherBerth(10_000 + day, wind));
      days.slice(1).forEach((berth, i) => expect(berth).not.toBe(days[i]));
      expect(new Set(days).size).toBe(wind === 3 ? FISHER_BERTHS.filter((b) => b.ashore).length : FISHER_BERTHS.length);
    }
    for (const b of FISHER_BERTHS) for (let k = 0; k <= 10; k++) expect(Math.hypot(b.x - boatOnMap(k / 10).x, b.y - boatOnMap(k / 10).y)).toBeGreaterThan(40);
  });

  it('ft_1_18.AC2 is drawn up on the shore in a storm', () => {
    for (let day = 0; day < 9; day++) expect(fisherBerth(day, 3).ashore).toBe(true);
  });
});
