import { describe, expect, it } from 'vitest';
import { NAME_INKS, writtenName } from './names';

/** The width of what is painted in a picture, in its pixels. */
function inked(pic: { width: number; height: number; rgba: Uint8ClampedArray | Uint8Array }): number {
  let left = Infinity,
    right = -Infinity;
  for (let y = 0; y < pic.height; y++)
    for (let x = 0; x < pic.width; x++)
      if (pic.rgba[(y * pic.width + x) * 4 + 3]! > 0) {
        left = Math.min(left, x);
        right = Math.max(right, x);
      }
  return right - left + 1;
}

describe("players' names written on the main menu's scroll (d321, ft_1_07)", () => {
  it('writes a name in every ink, and a long name smaller so it fits its line whole, never cut', () => {
    const scale = 6,
      room = 72;
    const short = writtenName('Tuvi', room, scale);
    for (const ink of Object.keys(NAME_INKS) as (keyof typeof NAME_INKS)[]) expect(inked(short.pictures[ink])).toBeGreaterThan(0);
    const long = writtenName('Maximilian Kaspar', room, scale);
    // the long name is written smaller than the short one's capitals would make it, and the ink stays on its line
    expect(inked(long.pictures.rest)).toBeLessThanOrEqual(room * scale);
    expect(inked(writtenName('Maximilian Kaspar', 4 * room, scale).pictures.rest)).toBeGreaterThan(room * scale);
  });

  it('rises with the scroll, and under the pointer draws its own line of ink rising with it', () => {
    const name = writtenName('Pääsu', 72, 6);
    const rest = name.pictures.rest,
      hover = name.pictures.hover;
    // the line rises to the right: its end stands higher in the picture than its start
    expect(rest.origin.y - rest.end.y).toBeGreaterThan(0);
    // the hover's picture holds a line of ink under the name
    expect(hover.height).toBeGreaterThan(rest.height);
  });
});
