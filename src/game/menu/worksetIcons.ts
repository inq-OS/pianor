import type { Workset } from '../../core/progression/worksets';
import { createBitmap, type Bitmap } from '../ui/pixel/bitmap';
import { iconNameOf, nameIcon } from '../ui/pixel/iconId';
import { C } from '../ui/pixel/palette';
import { TOOL_ICONS } from '../ui/pixel/toolArt';

/** A workset's choice (ft_1_65 rule 4), a numeral on a small button: on a book card and on a song page's part row. */
export const WORKSET_ICON: Readonly<Record<Workset, Bitmap>> = { 1: TOOL_ICONS.workset1, 2: TOOL_ICONS.workset2, 3: TOOL_ICONS.workset3 };

/** A workset's numeral drawn solid (ft_1_65 rule 4): a filled box a pixel larger all round, the numeral cut out of it. */
export function solidNumeral(numeral: Bitmap): Bitmap {
  const out = createBitmap(numeral.width + 2, numeral.height + 2);
  out.pixels.fill(C.white);
  numeral.pixels.forEach((p, i) => { if (p !== 0) out.pixels[(Math.floor(i / numeral.width) + 1) * out.width + (i % numeral.width) + 1] = 0; });
  const name = iconNameOf(numeral);
  return name ? nameIcon(out, `${name.id}.solid`) : out;
}

/** How far the ribbon slides down when a piece is put in: it hangs lower from then on, as a bookmark pushed into the book. */
export const RIBBON_SLIDE = 3;

/**
 * Put a piece into workset `n` at one press (ft_1_65 rule 7): the ribbon with a plus, then that workset's numeral; with
 * `inside`, the numeral drawn solid (the piece is in it, a press takes it out) and the ribbon slid down by `slide` rows.
 */
export function worksetAddIcon(n: Workset, inside = false, slide = inside ? RIBBON_SLIDE : 0): Bitmap {
  const ribbon = TOOL_ICONS.toWorkset, numeral = inside ? solidNumeral(WORKSET_ICON[n]) : WORKSET_ICON[n];
  const out = createBitmap(ribbon.width + 2 + numeral.width, Math.max(ribbon.height, numeral.height) + RIBBON_SLIDE);
  ribbon.pixels.forEach((p, i) => { out.pixels[(Math.floor(i / ribbon.width) + slide) * out.width + (i % ribbon.width)] = p; });
  const dy = Math.ceil((out.height - numeral.height) / 2);
  numeral.pixels.forEach((p, i) => { out.pixels[(Math.floor(i / numeral.width) + dy) * out.width + ribbon.width + 2 + (i % numeral.width)] = p; });
  return nameIcon(out, `worksetAdd.${n}.${inside ? 'in' : 'out'}.${slide}`);
}
