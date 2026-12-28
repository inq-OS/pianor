import { inkBox, type LetteredPicture } from './fit';
import type { Stroke } from './glyphs';
import { INKS, letteringAdvance, letteringStrokes, paintStrokes, SETS, setTransform } from './lettering';
import { X_HEIGHT } from './glyphs';

/**
 * The island's name on the travel map's scroll (ft_1_18.AC2): written as the names on the main menu's scroll are (d321, the
 * `angled` set in the scroll's ink), with a pen flourish under it. The name of a place is the same in every language, so
 * it is no string.
 */
export const MAP_NAME = 'Keri';

/** Under the letters, in the lettering's units: a line that swells and rolls over at its end, and a shorter one under it. */
const FLOURISH: readonly Stroke[] = [
  { smooth: true, taper: 'both', weight: 0.62, pts: [[0.2, -1.9], [3.4, -3.2], [8.4, -3], [14, -2.3], [19.4, -2.4], [23, -3.5], [24.8, -2.7], [23.9, -1.5], [22.7, -2.1]] },
  { smooth: true, taper: 'both', weight: 0.42, pts: [[6.6, -4.6], [10.4, -4.5], [14.4, -4], [18, -4.3]] },
];

const kept = new Map<number, LetteredPicture>();
/** The name painted with small letters `xHeight` screen pixels tall; its line starts at the picture's `origin`. */
export function mapName(xHeight: number): LetteredPicture {
  const had = kept.get(xHeight);
  if (had) return had;
  const set = SETS.angled;
  const picture = paintStrokes([...letteringStrokes(MAP_NAME, 'angled'), ...FLOURISH], { unit: xHeight / X_HEIGHT, pen: set.pen, turn: setTransform(set.lean, set.turn), endUnits: [letteringAdvance(MAP_NAME), 0], ink: INKS.scroll });
  const made: LetteredPicture = { key: `lettering:map-name:${xHeight}`, picture, ink: inkBox(picture) };
  kept.clear();
  kept.set(xHeight, made);
  return made;
}
