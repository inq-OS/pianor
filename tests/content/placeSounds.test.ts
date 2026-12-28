import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ambientPlace } from '../../src/core/sound/ambience';

describe('the sounds of the places (ft_1_40)', () => {
  it('ft_1_40.AC1 ft_1_41.AC2 every scene of the island has its sounds and so its music: nobody stands in a silent place', () => {
    const scenes = readdirSync('content/scenes').filter((file) => file.endsWith('.json')).map((file) => file.replace('.json', ''));
    expect(scenes.filter((id) => ambientPlace(id) === null)).toEqual([]);
  });
});
