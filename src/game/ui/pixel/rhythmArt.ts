import { fromAscii } from './bitmap';
import { nameIcons } from './iconId';
import { C } from './palette';

/** The rhythm trainer's own pictures on the strip (ft_1_78). A sharp screen draws the sharp one of its name (d338). */
export const RHYTHM_ICONS = nameIcons('rhythm', {
  numbers: fromAscii(['.w..www.www', 'ww....w...w', '.w..www..ww', '.w..w.....w', 'www.www.www'], { w: C.white }),
  /** How long a rhythm is: three bar lines on a staff's line. */
  bars: fromAscii(['w....w....w', 'w....w....w', 'wwwwwwwwwww', 'w....w....w', 'w....w....w'], { w: C.white }),
} as const);
