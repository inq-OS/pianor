import { describe, expect, it } from 'vitest';
import keri from '../../../content/world/keri.json';
import { wayLength } from '../world/ways';
import { distance, loadWorld, onLand } from '../world/world';
import { wholePlaces } from '../world/openScenes';
import { keriMapPlan } from './keriMap';
import { feetOnMap, mapWay } from './mapWalk';

const world = loadWorld(keri), plan = keriMapPlan(world), ids = wholePlaces(world.scenes ?? []).map((s) => s.id);

describe('walking on the map of Keri (ft_1_24.AC5)', () => {
  it('ft_1_24.AC5 the paths lead from every scene to every other, on land but for a jetty, and never far round', () => {
    for (const from of ids) for (const to of ids) {
      if (from === to) continue;
      const way = mapWay(plan, from, to)!, straight = distance(way[0]!, way.at(-1)!), long = wayLength(way);
      if (straight > 5) expect(way.length, `${from} ${to}`).toBeGreaterThan(2);
      expect(long, `${from} ${to}`).toBeLessThan(3 * straight + 1);
      const wet = Array.from({ length: 101 }, (_, i) => plan.view.toWorld(feetOnMap(plan, way, i / 100).x, feetOnMap(plan, way, i / 100).y)).filter((q) => !onLand(plan.map.world, q));
      expect(wet.length, `${from} ${to}`).toBeLessThan(from.startsWith('docks') || to.startsWith('docks') ? 30 : 1);
    }
    expect(mapWay(plan, 'knoll', 'nowhere')).toBeNull();
  });

  it('ft_1_24.AC5 the feet start at the one place and end at the other, turned the way they go', () => {
    const way = mapWay(plan, 'knoll', 'plaza')!, start = feetOnMap(plan, way, 0), end = feetOnMap(plan, way, 1);
    expect(start).toMatchObject(plan.view.toScreen(way[0]!));
    expect(end.x).toBeGreaterThan(start.x);
    expect(feetOnMap(plan, way, 0.6).right).toBe(true);
    expect(feetOnMap(plan, mapWay(plan, 'plaza', 'knoll')!, 0.4).right).toBe(false);
  });
});
