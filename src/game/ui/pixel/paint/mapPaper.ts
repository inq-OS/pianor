import { ART_DETAIL } from '../../../../core/layout/frame';
import type { Rect } from '../../../../core/layout/rect';
import { offTable, tableUnder } from '../../../../core/layout/table';
import type { SkyPhase } from '../../../../core/sky/skyPhase';
import { createBitmap, type Bitmap } from '../bitmap';
import { paintParchment, PARCHMENT_PALETTE, PARCHMENT_RUNS } from './parchment';
import { PARCHMENT_SHADOW } from './parchmentScroll';

/**
 * The paper of the room's one map (ft_1_62, ft_1_45): the torn sheet the staff is read on (`parchment.ts`, d119), not a new
 * parchment, laid flat as on a table and seen from above at an angle (`core/layout/table.ts`), its foot running off the
 * bottom of the screen. Tucked, a small piece of it shows at the bottom middle; pulled out, a large one over the room's
 * lower middle. What is written on it (the title, the gates, the road) is the application's own look (d338) and is drawn
 * over it by the scenes, through the same plane.
 *
 * The sheet's desk is left out: only the torn skin is painted (place 0, clear, elsewhere), so the room shows round it, and a
 * near-black shadow the size of the sheet falls a little to its lower left on the floor, as the menus' scroll throws its own.
 */

/** How far in from the paper's sides, top and foot the torn edge lies on average, in fine pixels; the foot runs off. */
export const MAP_PAPER_EDGE = { side: 6, top: 5 } as const;
/** How far the shadow falls from the paper, in fine pixels: to the left and down, as the room's lamp at the upper right throws it. */
export const MAP_PAPER_SHADOW = { dx: -2, dy: 3 } as const;
/** The shadow's colours and strength: the menus' scroll's. */
export const MAP_SHADOW = PARCHMENT_SHADOW;
/** The paper's colours by day: the staff's sheet's. */
export const MAP_PAPER_PALETTE: readonly number[] = PARCHMENT_PALETTE;
/**
 * How the room's light falls on the paper at each hour: the share of each of red, green and blue kept. By day it is the
 * staff's sheet; toward night it takes the warm low light of the candles and the stove, so it lies in the room instead of
 * shining out of it, and the ink on it still reads (AX-0: the darkest paper stays far lighter than the ink).
 */
export const MAP_PAPER_LIGHT: Readonly<Record<SkyPhase, readonly [number, number, number]>> = {
  day: [1, 1, 1],
  dawn: [0.95, 0.9, 0.86],
  dusk: [0.92, 0.84, 0.76],
  night: [0.82, 0.72, 0.62],
};

/** The paper's colours at `phase`. */
export function mapPaperPalette(phase: SkyPhase): readonly number[] {
  const [r, g, b] = MAP_PAPER_LIGHT[phase];
  if (r === 1 && g === 1 && b === 1) return MAP_PAPER_PALETTE;
  return MAP_PAPER_PALETTE.map((c) => (Math.round(((c >> 16) & 255) * r) << 16) | (Math.round(((c >> 8) & 255) * g) << 8) | Math.round((c & 255) * b));
}

export interface MapPaper {
  /** The torn sheet in `PARCHMENT_PALETTE`, place 0 where the room shows. */
  picture: Bitmap;
  /** The shadow alone (place 1 where it falls), as big as the picture, laid `MAP_PAPER_SHADOW` from it. */
  shadow: Bitmap;
  palette: readonly number[];
}

/**
 * Paint the map's paper lying on the table in the screen box `drawn` (layout cells; its foot is the near edge, which runs off
 * with no edge): the flat sheet is painted square on, as deep as the flat plan under the box, and each pixel of the box takes
 * the sheet's pixel its flat point lands on, so the torn edges, the dark rim and the clouds lie flat with the paper.
 */
export function paintMapPaper(drawn: Rect): MapPaper {
  const key = `${drawn.x},${drawn.y},${drawn.w},${drawn.h}`;
  const done = painted.get(key);
  if (done) return done;
  const { table, flat } = tableUnder(drawn);
  const fw = drawn.w * ART_DETAIL, fh = Math.ceil(flat.h * ART_DETAIL);
  const sheet = paintParchment({ width: fw, height: fh, desk: { left: MAP_PAPER_EDGE.side, right: MAP_PAPER_EDGE.side, top: MAP_PAPER_EDGE.top, bottom: 0 }, turn: 0 });
  const desk = new Set(PARCHMENT_RUNS.desk);
  const width = drawn.w * ART_DETAIL, height = drawn.h * ART_DETAIL;
  const picture = createBitmap(width, height);
  const shadow = createBitmap(width, height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = offTable(table, drawn.x + (x + 0.5) / ART_DETAIL, drawn.y + (y + 0.5) / ART_DETAIL);
      const u = Math.floor((at.x - flat.x) * ART_DETAIL), v = Math.floor((at.y - flat.y) * ART_DETAIL);
      if (u < 0 || u >= fw || v < 0 || v >= fh) continue;
      const place = sheet.pixels[v * fw + u]!;
      if (desk.has(place)) continue;
      picture.pixels[y * width + x] = place;
      shadow.pixels[y * width + x] = 1;
    }
  }
  const paper = { picture, shadow, palette: MAP_PAPER_PALETTE };
  painted.set(key, paper);
  return paper;
}

/** Papers painted, by size: the room asks for the same one each time it is drawn. */
const painted = new Map<string, MapPaper>();
