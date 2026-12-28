import { describe, expect, it } from 'vitest';
import { castSceneOf, openScenes, reachableExits } from './openScenes';

const SCENES = [{ id: 'knoll' }, { id: 'harbour' }, { id: 'spit' }];

describe('which scenes are open (ft_1_19)', () => {
  it('ft_1_19.AC2 a scene not marked closed is open to every player: no level opens or locks a scene (d113)', () => {
    expect(openScenes(SCENES)).toEqual(['knoll', 'harbour', 'spit']);
    expect(openScenes(SCENES, false)).toEqual(['knoll', 'harbour', 'spit']);
  });
});

describe('a closed scene', () => {
  it('stays closed to every player but a power user', () => {
    const scenes = [...SCENES, { id: 'terrace', closed: true }];
    expect(openScenes(scenes)).toEqual(['knoll', 'harbour', 'spit']);
  });

  it('ft_Y_20.AC4 is open to a power user, as every scene there is', () => {
    const scenes = [...SCENES, { id: 'terrace', closed: true }];
    expect(openScenes(scenes, true)).toEqual(scenes.map((s) => s.id));
  });
});

describe('a scene that is a part of another', () => {
  const scenes = (closed: boolean) => [{ id: 'knoll' }, { id: 'docks', closed }, { id: 'docks-hut', within: 'docks' }];

  it('opens and closes with the place it is a part of', () => {
    expect(openScenes(scenes(false))).toEqual(['knoll', 'docks', 'docks-hut']);
    expect(openScenes(scenes(true))).toEqual(['knoll']);
    expect(openScenes(scenes(true), true)).toEqual(['knoll', 'docks', 'docks-hut']);
  });

  it('has the characters of the place it is a part of; any other scene has its own', () => {
    expect(castSceneOf(scenes(false), 'docks-hut')).toBe('docks');
    expect(castSceneOf(scenes(false), 'knoll')).toBe('knoll');
    expect(castSceneOf(scenes(false), 'unknown')).toBe('unknown');
  });
});

describe('Keri as shipped', () => {
  it('opens to players only the scenes the maintainer confirmed: the knoll, the docks with their hut, the crossroads, the plaza with the lighthouse\'s foot and the pier with its platform and the look down from its rocks; the way under the water waits for the diving gear', async () => {
    const { loadWorld } = await import('./world');
    const keri = loadWorld((await import('../../../content/world/keri.json')).default);
    expect(openScenes(keri.scenes ?? [])).toEqual(['knoll', 'docks', 'docks-hut', 'docks-hut-inside', 'lighthouse-foot', 'lighthouse-back', 'crossroads', 'plaza', 'pier', 'pier-platform', 'pier-down']);
  });
});

describe('the ways out of a scene (ft_1_24 exits)', () => {
  const exits = [{ to: 'room' }, { to: 'map' }, { to: 'crossroads' }, { to: 'docks' }];
  const world = [{ id: 'knoll' }, { id: 'crossroads' }, { id: 'docks', closed: true }];

  it('ft_1_24.AC9 a way to a closed scene is not shown until the maintainer opens it (d113); the room, the map and open scenes are', () => {
    expect(reachableExits(exits, world).map((e) => e.to)).toEqual(['room', 'map', 'crossroads']);
  });

  it('ft_Y_20.AC4 a power user sees the way to a closed scene too', () => {
    expect(reachableExits(exits, world, true).map((e) => e.to)).toEqual(['room', 'map', 'crossroads', 'docks']);
  });
});
