import { fromAscii, type Bitmap } from './bitmap';
import { nameIcons } from './iconId';
import { C } from './palette';

/**
 * The pictures of a beat lane's bubble (core_13 rule 10): where it runs (above the staff or between two), each kind of its
 * dots (the dotted line, the click's beats, a note of the top staff over its dot, one of the bottom staff under its dot),
 * the wave's height and width, the dots and the wave as groups of those, its place up or down, the blink, a new lane and the next lane; and the two other helpers of the
 * beat, the moving line and the frame lit on the first beat, each struck through while off. White on the bubble, the part each one tunes
 * in gold. Original, a few pixels each; each fits a bubble option (10 rows at most). Named `lane.<id>` (`iconId.ts`): a sharp
 * screen draws the sharp icon of that name (d338).
 */
export type LaneIconId = 'above' | 'between' | 'ghost' | 'beat' | 'top' | 'bottom' | 'height' | 'reach' | 'move' | 'blink' | 'add' | 'next' | 'dots' | 'wave' | 'line' | 'lineOff' | 'flash' | 'flashOff';

const LEGEND = { w: C.white, g: C.goldLight, d: C.dim, r: C.red } as const;

const ICONS: Readonly<Record<LaneIconId, readonly string[]>> = {
  // a staff of three lines, the lane over it
  above: ['g.g.g.g.g.g.g', '.............', '.............', 'wwwwwwwwwwwww', '.............', 'wwwwwwwwwwwww', '.............', 'wwwwwwwwwwwww'],
  // two lines of a staff above and below, the lane between
  between: ['wwwwwwwwwwwww', '.............', 'wwwwwwwwwwwww', '.............', 'g.g.g.g.g.g.g', '.............', 'wwwwwwwwwwwww', '.............', 'wwwwwwwwwwwww'],
  // the dotted line
  ghost: ['.............', '.............', '.............', 'g.g.g.g.g.g.g', '.............', '.............'],
  // the click's beats, bigger dots on the dotted line
  beat: ['gg...gg...gg.', 'gg...gg...gg.', '..d.d..d.d..d'],
  // a note of the top staff over its dot
  top: ['....w...', '....w...', '....w...', '.www....', 'wwww....', '.ww.....', '........', '.gg.....', '.gg.....'],
  // a note of the bottom staff under its dot
  bottom: ['.gg.....', '.gg.....', '........', '.www....', 'wwww....', '.ww.w...', '....w...', '....w...', '....w...'],
  // a tall wave over the lane, an arrow up its side
  height: ['g......w......', 'g.....w.w.....', 'g....w...w....', 'g....w...w....', 'g...w.....w...', 'g..w.......w..', 'g.w.........w.', 'ww...........w'],
  // a wide wave, an arrow along its foot
  reach: ['.....www.....', '...ww...ww...', '..w.......w..', '.w.........w.', 'w...........w', '.............', 'g...........g', 'ggggggggggggg', 'g...........g'],
  // a lane whose dots grow from faint to strong: how strong each kind is
  dots: ['.........ggg.', '....ww..ggggg', 'd.d.ww..ggggg', '........ggggg', '.........ggg.'],
  // the wave alone, over its lane
  wave: ['......w......', '.....w.w.....', '....w...w....', '...w.....w...', 'ww.........ww', '.............', 'g.g.g.g.g.g.g'],
  // the lane with an arrow up and an arrow down
  move: ['......g......', '.....ggg.....', '....g.g.g....', '......g......', 'w.w.w.w.w.w.w', '......g......', '....g.g.g....', '.....ggg.....', '......g......'],
  // a note with light round its head
  blink: ['g......w..', '..g....w..', '.......w..', 'g..www.w..', '..wwwwww..', '..wwwww..g', '...www....', 'g.......g.', '...g..g...'],
  // the lanes, the next one lit, an arrow down to it
  next: ['w.w.w.w.w.w.w', '..........g..', '..........g..', 'g.g.g.g..ggg.', '..........g..', 'w.w.w.w.w.w.w'],
  // a lane and a plus
  add: ['.........g...', '.........g...', '.......ggggg.', '.........g...', '.........g...', '.............', 'w.w.w.w.w.w.w'],
  // a staff with the moving line through it
  line: ['......g......', 'wwwwwwgwwwwww', '......g......', 'wwwwwwgwwwwww', '......g......', 'wwwwwwgwwwwww', '......g......', 'wwwwwwgwwwwww', '......g......'],
  lineOff: ['......g.....r', 'wwwwwwgwwwrrw', '......g..rr..', 'wwwwwwgrrwwww', '......rr.....', 'wwwrrwgwwwwww', '..rr..g......', 'rrwwwwgwwwwww', 'r.....g......'],
  // a staff in its lit frame
  flash: ['ggggggggggggg', 'g...........g', 'g.wwwwwwwww.g', 'g...........g', 'g.wwwwwwwww.g', 'g...........g', 'g.wwwwwwwww.g', 'g...........g', 'ggggggggggggg'],
  flashOff: ['ggggggggggggr', 'g.........rrg', 'g.wwwwwwwrr.g', 'g......rr...g', 'g.wwwrrrwww.g', 'g...rr......g', 'g.rrwwwwwww.g', 'grr.........g', 'rgggggggggggg'],
};

export const LANE_ICONS: Readonly<Record<LaneIconId, Bitmap>> = nameIcons('lane', Object.fromEntries(Object.entries(ICONS).map(([id, rows]) => [id, fromAscii(rows, LEGEND)])) as Record<LaneIconId, Bitmap>);
