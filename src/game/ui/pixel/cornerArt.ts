import type { StringKey } from '../../../core/text/strings';
import type { Bitmap } from './bitmap';
import { ICONS } from './iconArt';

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
