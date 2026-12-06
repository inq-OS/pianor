import { describe, expect, it } from 'vitest';
import { openScenes } from './openScenes';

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

describe('Keri as shipped', () => {
  it('opens to players only the scenes the maintainer confirmed: the knoll and the crossroads', async () => {
    const { loadWorld } = await import('./world');
    const keri = loadWorld((await import('../../../content/world/keri.json')).default);
    expect(openScenes(keri.scenes ?? [])).toEqual(['knoll', 'crossroads']);
    expect(openScenes(keri.scenes ?? [], true)).toEqual(['knoll', 'docks', 'crossroads']);
  });
});
