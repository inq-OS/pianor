import { describe, expect, it } from 'vitest';
import type { Bitmap } from '../pixel/bitmap';
import { iconNameOf } from '../pixel/iconId';
import { LOCK } from '../pixel/sprites';
import { TOOL_ICONS } from '../pixel/toolArt';
import { ADMIN_ICONS } from './adminIcons';
import { sharpIcon } from './sharpIcons';
import { partBounds, shapeColours } from './shapes';

/** The pixel icons only the admin, teacher and name screens show (d338; the link, key light, trash, learn graph and section icons are the practice set's): each has a sharp icon of its name, in the same box. */
const SWITCHED: readonly Bitmap[] = [
  TOOL_ICONS.head, TOOL_ICONS.teacherHat, TOOL_ICONS.homework, TOOL_ICONS.external, TOOL_ICONS.add, TOOL_ICONS.rename, TOOL_ICONS.move,
  TOOL_ICONS.write, TOOL_ICONS.importFile, TOOL_ICONS.exportFile, TOOL_ICONS.backspace, LOCK,
];

const nameOf = (bitmap: Bitmap): string => {
  const name = iconNameOf(bitmap);
  if (!name) throw new Error(`a ${bitmap.width} x ${bitmap.height} icon has no name`);
  return name.id;
};

describe('the sharp icons of the admin, teacher and name screens (d338)', () => {
  it('every icon those screens show is named and has a sharp icon in its box', () => {
    for (const bitmap of SWITCHED) {
      const id = nameOf(bitmap);
      const sharp = sharpIcon(id);
      expect(sharp, id).not.toBeNull();
      expect([sharp!.width, sharp!.height], id).toEqual([bitmap.width, bitmap.height]);
    }
  });

  it('the set holds exactly those names', () => {
    expect(Object.keys(ADMIN_ICONS).sort()).toEqual(SWITCHED.map(nameOf).sort());
  });

  it('each draws only in its pixel icon\'s colours, so a button tints both alike', () => {
    for (const bitmap of SWITCHED) {
      const id = nameOf(bitmap);
      const pixelColours = new Set(bitmap.pixels);
      for (const colour of shapeColours(sharpIcon(id)!)) expect(pixelColours.has(colour), `${id} colour ${colour}`).toBe(true);
    }
  });

  it('every part stays inside the icon\'s box', () => {
    for (const id of Object.keys(ADMIN_ICONS)) {
      const icon = sharpIcon(id)!;
      expect(icon.parts.length, id).toBeGreaterThan(0);
      for (const part of icon.parts) {
        const b = partBounds(part);
        const slack = 0.05;
        expect(b.left, `${id} ${part.kind}`).toBeGreaterThanOrEqual(-slack);
        expect(b.top, `${id} ${part.kind}`).toBeGreaterThanOrEqual(-slack);
        expect(b.right, `${id} ${part.kind}`).toBeLessThanOrEqual(icon.width + slack);
        expect(b.bottom, `${id} ${part.kind}`).toBeLessThanOrEqual(icon.height + slack);
      }
    }
  });

  it('no two of them look alike', () => {
    const drawn = Object.keys(ADMIN_ICONS).map((id) => JSON.stringify(sharpIcon(id)!.parts));
    expect(new Set(drawn).size).toBe(drawn.length);
  });
});
