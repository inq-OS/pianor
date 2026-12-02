import type { InkState, WrittenLabel } from '../pixel/PixelObjects';
import { CAP_HEIGHT, X_HEIGHT } from './glyphs';
import { INKS, letteringAdvance, renderLettering, type Ink, type LetteringPicture } from './lettering';
import { PARCHMENT_SCROLL_TURN } from '../pixel/paint/parchmentScroll';

/**
 * A player's name written on the main menu's scroll in the angled set (d321, ft_1_07): capitals, the first letter full
 * height and the rest smaller, on a line that rises with the scroll's sheet (`PARCHMENT_SCROLL_TURN`), in the scroll's
 * orange-red ink. Under the pointer the name turns deep red and a line of the same ink is drawn under it by hand, rising
 * with it (the pixel font's level line would cross a slanted name).
 */

/** The ink of a name: the scroll's red at rest and for the one switched on (the star marks it), the hover line's deep red under the pointer,
 * faded into the paper when the save cannot be read. */
export const NAME_INKS: Readonly<Record<InkState, Ink>> = {
  rest: INKS.scroll,
  active: INKS.scroll,
  hover: { shadow: 0x1e0a08, edge: 0x2a0610, body: 0xa81c2c, shade: 0x6a0c1a, light: 0xd84a52 },
  disabled: { shadow: null, edge: null, body: 0xb49c76, shade: 0x9a8260, light: 0xc8b48e },
};

/** The capitals' height on the line, in art pixels: a little over the pixel font's, so a name reads at a glance; lines
 * rising side by side never meet, as the scroll's lines are 12 apart. */
export const NAME_CAPS = 8.5;

/** Room between a name's letters, in units of the lettering (a small letter is 5 tall): spread out, so the capitals
 * and the small capitals stand apart on the scroll. */
export const NAME_TRACKING = 1.1;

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
  const unit = Math.min((NAME_CAPS * scale) / CAP_HEIGHT, (room * scale) / Math.max(1, letteringAdvance(name, 'angled', true, NAME_TRACKING) + LEAN_ROOM));
  const write = (ink: Ink) => renderLettering(name, { set: 'angled', xHeight: unit * X_HEIGHT, ink, caps: true, turn: PARCHMENT_SCROLL_TURN, tracking: NAME_TRACKING });
  const label: WrittenLabel = {
    pictures: { rest: write(NAME_INKS.rest), active: write(NAME_INKS.active), hover: underlined(write(NAME_INKS.hover), unit * CAP_HEIGHT, scale), disabled: write(NAME_INKS.disabled) },
    scale,
  };
  cache.set(key, label);
  return label;
}

/** The hover's ink line under a written name, rising with it from its start to its end, a little under the baseline,
 * broken here and there as a quick pen leaves it; the picture grows downward to hold it. */
export function underlined(pic: LetteringPicture, capHeight: number, scale: number): LetteringPicture {
  const drop = capHeight * 0.2,
    thick = Math.max(2, Math.round(scale / 2));
  const extra = Math.ceil(drop + thick + 2);
  const width = pic.width,
    height = pic.height + extra;
  const rgba = new Uint8ClampedArray(width * height * 4);
  rgba.set(pic.rgba);
  const [r, g, b] = [(NAME_INKS.hover.shade >> 16) & 255, (NAME_INKS.hover.shade >> 8) & 255, NAME_INKS.hover.shade & 255];
  const x0 = pic.origin.x - scale,
    x1 = pic.end.x + scale;
  const slope = (pic.end.y - pic.origin.y) / Math.max(1, pic.end.x - pic.origin.x);
  for (let x = Math.max(0, Math.floor(x0)); x < Math.min(width, Math.ceil(x1)); x++) {
    // a gap now and then, as `inkFace` leaves in the pixel font's line
    if (Math.floor((x - x0) / (scale * 9)) % 4 === 3 && (x - x0) % (scale * 9) < scale * 1.5) continue;
    const yc = pic.origin.y + drop + slope * (x - pic.origin.x);
    for (let y = Math.round(yc); y < Math.round(yc) + thick; y++) {
      if (y < 0 || y >= height) continue;
      const o = (y * width + x) * 4;
      if (rgba[o + 3]! > 0) continue;
      rgba.set([r, g, b, 255], o);
    }
  }
  return { ...pic, height, rgba };
}
