import { describe, expect, it } from 'vitest';
import { MAP_NAME_AT } from '../../../core/layout/keriMap';
import { MAP_NAME, mapName } from './mapName';

describe("the island's name on the map's scroll (ft_1_18.AC2)", () => {
  it('ft_1_18.AC2 is painted at the asked size once, with a flourish under its letters, and keeps to the parchment', () => {
    const zoom = 3, name = mapName(Math.round(MAP_NAME_AT.xHeight * zoom)), { ink, picture } = name;
    expect(MAP_NAME).toBe('Keri');
    expect(mapName(Math.round(MAP_NAME_AT.xHeight * zoom))).toBe(name);
    // under the line only the flourish hangs, for these letters have no tails
    expect(ink.bottom - picture.origin.y).toBeGreaterThan(8 * zoom);
    // the sheet is about seventy fine pixels wide
    expect(ink.right - ink.left).toBeLessThan(74 * zoom);
    expect(ink.right - ink.left).toBeGreaterThan(50 * zoom);
  });
});
