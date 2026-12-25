import type { StringKey } from '../../../core/text/strings';
import { createBitmap, type Bitmap } from './bitmap';
import { ICONS } from './iconArt';
import { C } from './palette';

/**
 * What the top left corner button shows (ft_1_20 rule 3): the picture of where a press takes the student. The door leaves
 * (the room to the main menu, the main menu out of the game), the map goes back to the map of Keri from a place on it, and
 * the arrow is one step back everywhere else.
 */
export type CornerSymbol = 'door' | 'map' | 'back';

export const CORNER_LOOKS: Readonly<Record<CornerSymbol, { icon: Bitmap; label: StringKey }>> = {
  door: { icon: ICONS.quit, label: 'corner.door' },
  map: { icon: ICONS.map, label: 'corner.map' },
  back: { icon: ICONS.back, label: 'ui.back' },
};

/** The beetle that reports a bug (ft_1_16), in cream with a dark edge, so it shows on wood, on parchment and on a painted sky. TODO(painter) in ft_1_16. */
export const REPORT_BEETLE: Bitmap = (() => {
  const rows = ['.w..ww..w.', '..w.ww.w..', '...wwww...', '..wwwwww..', 'ww.wwww.ww', '...wwww...', '..wwwwww..', '.w.wwww.w.', 'w...ww...w'];
  const out = createBitmap(rows[0]!.length + 2, rows.length + 2);
  const filled = (x: number, y: number) => rows[y]?.[x] === 'w';
  for (let y = 0; y < out.height; y++) for (let x = 0; x < out.width; x++) {
    const near = filled(x, y - 1) || filled(x - 2, y - 1) || filled(x - 1, y) || filled(x - 1, y - 2);
    out.pixels[y * out.width + x] = filled(x - 1, y - 1) ? C.cream : near ? C.ink : 0;
  }
  return out;
})();
