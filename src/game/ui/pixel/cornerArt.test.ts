import { describe, expect, it } from 'vitest';
import { t } from '../../../core/text/strings';
import { CORNER_LOOKS, type CornerSymbol } from './cornerArt';
import { ICONS } from './iconArt';

describe('the top left corner shows where Back goes (ft_1_20 rule 3)', () => {
  const kinds: CornerSymbol[] = ['door', 'map', 'back'];

  it('ft_1_20.AC30 the door, the map and the arrow are three different pictures, each with its own tooltip', () => {
    const icons = kinds.map((kind) => CORNER_LOOKS[kind].icon);
    const labels = kinds.map((kind) => t(CORNER_LOOKS[kind].label));
    expect(new Set(icons).size).toBe(3);
    expect(new Set(labels).size).toBe(3);
    for (const label of labels) expect(label).not.toBe('');
  });

  it('ft_1_20.AC30 the door is the one that leaves the game on the main menu, so the room and the main menu share it', () => {
    expect(CORNER_LOOKS.door.icon).toBe(ICONS.quit);
  });
});
