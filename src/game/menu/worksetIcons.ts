import type { Workset } from '../../core/progression/worksets';
import { createBitmap, type Bitmap } from '../ui/pixel/bitmap';
import { C } from '../ui/pixel/palette';
import { TOOL_ICONS } from '../ui/pixel/toolArt';

/** A workset's choice (ft_1_65 rule 4), a numeral on a small button: on a book card and on a song page's part row. */
export const WORKSET_ICON: Readonly<Record<Workset, Bitmap>> = { 1: TOOL_ICONS.workset1, 2: TOOL_ICONS.workset2, 3: TOOL_ICONS.workset3 };

/** A workset's numeral drawn solid (ft_1_65 rule 4): a filled box a pixel larger all round, the numeral cut out of it. */
export function solidNumeral(numeral: Bitmap): Bitmap {
  const out = createBitmap(numeral.width + 2, numeral.height + 2);
  out.pixels.fill(C.white);
  numeral.pixels.forEach((p, i) => { if (p !== 0) out.pixels[(Math.floor(i / numeral.width) + 1) * out.width + (i % numeral.width) + 1] = 0; });
  return out;
}
