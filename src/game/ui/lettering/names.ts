import type { InkState, WrittenLabel } from '../pixel/PixelObjects';
import { CAP_HEIGHT, X_HEIGHT } from './glyphs';
import { INKS, letteringAdvance, renderLettering, type Ink } from './lettering';

/**
 * A player's name written on the main menu's scroll in the angled set (d321, ft_1_07): capitals, the first letter full
 * height and the rest smaller, leaning on a line that runs level with the scroll's lines, in the scroll's orange-red ink.
 */

/** The ink of a name: the scroll's red at rest and for the one switched on (the star marks it), the hover line's deep red under the pointer,
 * faded into the paper when the save cannot be read. */
export const NAME_INKS: Readonly<Record<InkState, Ink>> = {
  rest: INKS.scroll,
  active: INKS.scroll,
  hover: { shadow: 0x1e0a08, edge: 0x2a0610, body: 0xa81c2c, shade: 0x6a0c1a, light: 0xd84a52 },
  disabled: { shadow: null, edge: null, body: 0xb49c76, shade: 0x9a8260, light: 0xc8b48e },
};

/** The capitals' height on the line, in art pixels: a little over the pixel font's, so a name reads at a glance; with the
 * hover's line under it, it fills the scroll's line (12). */
export const NAME_CAPS = 8.5;

/** What a line takes past its advance, in units: the capitals' lean and the shadow beside them. */
const LEAN_ROOM = 5;

/** The names written at the screen's present zoom; a new zoom (the window resized) starts it afresh. */
const cache = new Map<string, WrittenLabel>();
let cachedScale = 0;

/** `name` written for a line `room` art pixels long at `scale` screen pixels an art pixel: smaller only if it would not fit, never cut. */
export function writtenName(name: string, room: number, scale: number): WrittenLabel {
  if (scale !== cachedScale) {
    cache.clear();
    cachedScale = scale;
  }
  const key = `${name}\u0000${room}`;
  const known = cache.get(key);
  if (known) return known;
  // a unit of the lettering in screen pixels: the capitals NAME_CAPS art pixels tall, or less where the name is long
  const unit = Math.min((NAME_CAPS * scale) / CAP_HEIGHT, (room * scale) / Math.max(1, letteringAdvance(name, 'angled', true) + LEAN_ROOM));
  const write = (ink: Ink) => renderLettering(name, { set: 'angled', xHeight: unit * X_HEIGHT, ink, caps: true, turn: 0 });
  const label: WrittenLabel = {
    pictures: { rest: write(NAME_INKS.rest), active: write(NAME_INKS.active), hover: write(NAME_INKS.hover), disabled: write(NAME_INKS.disabled) },
    scale,
  };
  cache.set(key, label);
  return label;
}
