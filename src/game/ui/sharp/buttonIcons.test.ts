import { describe, expect, it } from 'vitest';
import type { Bitmap } from '../pixel/bitmap';
import { ICONS } from '../pixel/iconArt';
import { iconNameOf } from '../pixel/iconId';
import { TOOL_ICONS } from '../pixel/toolArt';
import { BUTTON_ICONS } from './buttonIcons';
import { sharpIcon } from './sharpIcons';
import { partBounds, shapeColours } from './shapes';

/** The icons of the two sets that stay pixel art (d338), with the reason. */
const PIXEL: Record<string, string> = {
  ribbon: 'drawn over a medal, a prize',
  newPlayer: 'on the main menu\'s picture',
  credits: 'on the main menu\'s picture',
};

const ALL: [string, Bitmap][] = [...Object.entries(TOOL_ICONS), ...Object.entries(ICONS)];

describe('the application\'s button icons (d338)', () => {
  it('every icon of the tool and menu sets has a sharp shape, unless it is named as pixel art with its reason', () => {
    const missing = ALL.filter(([, bitmap]) => sharpIcon(iconNameOf(bitmap)?.id ?? '') === null).map(([key]) => key);
    expect(missing.sort()).toEqual(Object.keys(PIXEL).sort());
  });

  it('each shape of this set lies in its pixel icon\'s box and uses only its colours', () => {
    for (const [, bitmap] of ALL) {
      const id = iconNameOf(bitmap)?.id ?? '';
      if (!(id in BUTTON_ICONS)) continue;
      const sharp = sharpIcon(id)!;
      expect([sharp.width, sharp.height], id).toEqual([bitmap.width, bitmap.height]);
      const colours = new Set(bitmap.pixels);
      for (const colour of shapeColours(sharp)) expect(colours.has(colour), `${id} colour ${colour}`).toBe(true);
      for (const part of sharp.parts) {
        const b = partBounds(part);
        expect(Math.min(b.left, b.top), `${id} ${part.kind}`).toBeGreaterThanOrEqual(-0.05);
        expect(b.right, `${id} ${part.kind}`).toBeLessThanOrEqual(sharp.width + 0.05);
        expect(b.bottom, `${id} ${part.kind}`).toBeLessThanOrEqual(sharp.height + 0.05);
      }
    }
  });
});
