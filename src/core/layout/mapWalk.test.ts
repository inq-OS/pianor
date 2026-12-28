import { describe, expect, it } from 'vitest';
import { wayLength } from '../world/ways';
import { MAP_HOUSE, MAP_PLACES } from './keriMap';
import { PIER_HEAD } from './mapBoat';
import { feetOnMap, mapWay, wayFromPier, wayMetres } from './mapWalk';

const ids = Object.keys(MAP_PLACES);

describe('walking on the map of Keri (ft_1_24.AC5)', () => {
  it('ft_1_24.AC5 the paths lead from every place to every other, from stop to stop', () => {
    for (const from of ids) for (const to of ids) {
      if (from === to) continue;
      const way = mapWay(from, to)!;
      expect(way[0], `${from} ${to}`).toEqual(MAP_PLACES[from]!.stop);
      expect(way.at(-1), `${from} ${to}`).toEqual(MAP_PLACES[to]!.stop);
      expect(way.length, `${from} ${to}`).toBeGreaterThan(2);
      expect(wayMetres(way), `${from} ${to}`).toBeGreaterThan(10);
    }
    expect(mapWay('knoll', 'nowhere')).toBeNull();
  });

  it('ft_1_24.AC5 a scene inside a place is walked to at that place; within one place nobody walks', () => {
    const within = (id: string): string | undefined => (id === 'docks-hut' ? 'docks' : undefined);
    expect(mapWay('docks-hut', 'knoll', within)).toEqual(mapWay('docks', 'knoll'));
    expect(mapWay('docks-hut', 'docks', within)).toBeNull();
  });

  it('ft_1_27.AC2 from the pier the way goes over the plaza and down to the warden\'s house', () => {
    const way = wayFromPier(PIER_HEAD), plaza = MAP_PLACES.plaza!.stop;
    expect(way.at(-1)).toEqual(MAP_HOUSE.stop);
    expect(Math.min(...way.map((p) => Math.hypot(p.x - plaza.x, p.y - plaza.y)))).toBeLessThan(10);
    expect(wayLength(way)).toBeGreaterThan(300);
  });

  it('ft_1_24.AC5 the feet start at the one place and end at the other, turned the way they go', () => {
    const way = mapWay('docks', 'crossroads')!;
    expect(feetOnMap(way, 0)).toMatchObject(MAP_PLACES.docks!.stop);
    expect(feetOnMap(way, 1)).toMatchObject(MAP_PLACES.crossroads!.stop);
    expect(feetOnMap(way, 0.6).right).toBe(true);
    expect(feetOnMap(mapWay('crossroads', 'docks')!, 0.4).right).toBe(false);
  });

  it('ft_1_24.AC5 a walker is seen from the side, from behind up the picture and from the front down it', () => {
    const way = [{ x: 0, y: 0 }, { x: 100, y: -10 }, { x: 110, y: -110 }, { x: 210, y: -100 }, { x: 200, y: 0 }];
    expect([0, 0.12, 0.37, 0.62, 0.87, 1].map((part) => feetOnMap(way, part).seen)).toEqual(['side', 'side', 'away', 'side', 'toward', 'toward']);
  });
});
