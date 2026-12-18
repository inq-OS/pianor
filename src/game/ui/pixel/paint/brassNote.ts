import { createBitmap, type Bitmap } from '../bitmap';

/**
 * Where the player stands on the tucked map (ft_1_62 rule 5, the maintainer's call): a small sixteenth note of brass, its
 * head standing on the next stage, its stem up and its two flags (the tail) out to the right. Standing, it is painted
 * square on, never laid on the table as the inked stages are; in the totem's colours (`TOTEM_PALETTE`: 1 the outline,
 * 13 to 15 the brass, dark to light), so it takes the room's light as the totem does (`totemPalette`). Pure data.
 */

/** The note's size in fine pixels; its head's middle `foot` pixels in from the left, and `stand` its rows below the stage's middle, so it stands on the stage. */
export const BRASS_NOTE = { w: 19, h: 30, foot: 6, stand: 3 } as const;

const OUTLINE = 1, DARK = 13, MID = 14, LIGHT = 15;
/** The flags, row by row down from where each leaves the stem: the columns each covers, counted out from the stem's right side. */
const FLAGS: Readonly<Record<'upper' | 'lower', readonly (readonly [number, number])[]>> = {
  upper: [[0, 1], [0, 2], [1, 3], [2, 4], [3, 5], [4, 5], [5, 5]],
  lower: [[0, 1], [0, 2], [1, 3], [2, 4], [3, 5], [4, 6], [5, 6], [5, 6], [5, 6], [5, 5]],
};

let painted: Bitmap | null = null;

/** Paint the note once: `BRASS_NOTE.w` by `BRASS_NOTE.h` fine pixels in `TOTEM_PALETTE`, its head on the bottom rows. */
export function paintBrassNote(): Bitmap {
  if (painted) return painted;
  const { w, h } = BRASS_NOTE;
  const out = createBitmap(w, h);
  const set = (x: number, y: number, place: number): void => {
    if (x >= 1 && y >= 1 && x < w - 1 && y < h - 1) out.pixels[y * w + x] = place;
  };
  // the head: an oval tilted up to the right, lit at its upper left
  const hx = BRASS_NOTE.foot, hy = h - 5.5, tilt = -0.35;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = x + 0.5 - hx, dy = y + 0.5 - hy;
      const u = dx * Math.cos(tilt) + dy * Math.sin(tilt), v = -dx * Math.sin(tilt) + dy * Math.cos(tilt);
      const d = (u / 4.4) ** 2 + (v / 2.9) ** 2;
      if (d > 1) continue;
      set(x, y, u + v < -2.2 ? LIGHT : u + v > 1.6 ? DARK : MID);
    }
  }
  // the stem, two pixels broad, up from the head's right side: its left lit
  const sx = hx + 3, top = 2;
  for (let y = top; y < hy - 1; y++) { set(sx, y, LIGHT); set(sx + 1, y, MID); }
  // the two flags (the tail), out from the stem to the right and down, lit on their top; the lower bends down to a tip
  for (const [start, flag] of [[top, FLAGS.upper], [top + 6, FLAGS.lower]] as const) {
    flag.forEach(([from, to], row) => {
      for (let x = from; x <= to; x++) set(sx + 2 + x, start + row, x === to ? DARK : row < 2 ? LIGHT : MID);
    });
  }
  // the outline round it all
  const body = out.pixels.slice();
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (body[y * w + x] !== 0) continue;
      const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
        const nx = x + dx!, ny = y + dy!;
        return nx >= 0 && ny >= 0 && nx < w && ny < h && body[ny * w + nx] !== 0;
      });
      if (near) out.pixels[y * w + x] = OUTLINE;
    }
  }
  painted = out;
  return out;
}
