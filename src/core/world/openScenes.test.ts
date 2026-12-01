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

  it('ft_Y_18.AC4 is open to a power user, as every scene there is', () => {
    const scenes = [...SCENES, { id: 'terrace', closed: true }];
    expect(openScenes(scenes, true)).toEqual(scenes.map((s) => s.id));
  });
});
