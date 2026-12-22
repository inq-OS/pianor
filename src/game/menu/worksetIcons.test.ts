import { describe, expect, it } from 'vitest';
import type { Bitmap } from '../ui/pixel/bitmap';
import { TOOL_ICONS } from '../ui/pixel/toolArt';
import { RIBBON_SLIDE, worksetAddIcon } from './worksetIcons';

/** The first row of the icon's ribbon (its left part) with ink in it. */
function ribbonTop(icon: Bitmap): number {
  const width = TOOL_ICONS.toWorkset.width;
  return Math.floor(icon.pixels.findIndex((p, i) => p !== 0 && i % icon.width < width) / icon.width);
}

describe('the score screen\'s workset button (ft_1_65.AC8)', () => {
  it('hangs its ribbon lower once the piece is in, in a picture of the same size, so the press reads as put in', () => {
    const out = worksetAddIcon(1), inside = worksetAddIcon(1, true);
    expect(ribbonTop(inside) - ribbonTop(out)).toBe(RIBBON_SLIDE);
    expect(ribbonTop(worksetAddIcon(1, true, 0))).toBe(ribbonTop(out));
    expect(inside.height).toBe(out.height);
  });
});
