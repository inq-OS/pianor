import type { Rect } from '../../core/layout/rect';
import type { Bitmap } from '../ui/pixel/bitmap';
import { drawnText, measure, renderText } from '../ui/pixel/font';
import { C } from '../ui/pixel/palette';
import { nameRibbon } from '../ui/pixel/rankArt';

/** Where the name sits on the shield: its row from the shield's top, the widest name the band holds, how far up a ribbon hangs. */
const SHIELD_NAME = { top: 5, width: 36, ribbonUp: 12 } as const;

/**
 * The player's name in gold letters on the room's rank shield (ft_1_20.AC13), on the fine grid of the shield's own pixels
 * (d110), so it reads as painted on it: the pictures to lay and where (fine pixels of the main area, `shield` too), each
 * named for the tests. A name too long for the shield's band is never cut: it is written whole on a ribbon hung over the
 * shield's point, kept on a screen `screenWidth` fine pixels wide. The room and the map over it both write it.
 */
export function shieldName(name: string, shield: Rect, screenWidth: number): { picture: Bitmap; x: number; y: number; name: string }[] {
  const drawn = drawnText(name);
  const letters = renderText(drawn, { color: C.goldLight, shadow: C.ink });
  if (measure(drawn) <= SHIELD_NAME.width) return [{ picture: letters, x: shield.x + Math.floor((shield.w - letters.width) / 2), y: shield.y + SHIELD_NAME.top, name: 'shieldName' }];
  const { ribbon, at } = nameRibbon(letters);
  const x = Math.max(0, Math.min(screenWidth - ribbon.width, shield.x + Math.floor((shield.w - ribbon.width) / 2)));
  const y = shield.y + shield.h - SHIELD_NAME.ribbonUp;
  return [{ picture: ribbon, x, y, name: 'shieldRibbon' }, { picture: letters, x: x + at.x, y: y + at.y, name: 'shieldName' }];
}
