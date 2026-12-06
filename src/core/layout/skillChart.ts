import type { SkillValue } from '../progression/skillChart';
import type { Rect } from './rect';

/**
 * The skill chart's picture (ft_1_47 rules 2 and 5): a radar of the axes of `skillChart`, laid out in whole art pixels so
 * the game draws it and a test checks it. The solid shape is each axis's best value, the dotted ring the current one;
 * an axis without evidence sits at the centre. Pure: no engine, no DOM.
 */

export interface Point {
  x: number;
  y: number;
}

export interface RadarAxis {
  axis: SkillValue['axis'];
  /** The spoke from the centre to the rim. */
  spoke: Point;
  /** Where the best and the current value stand on the spoke. */
  best: Point;
  now: Point;
  /** The axis's symbol (a box of `SKILL_SYMBOL` art pixels) outside the rim, and the side its number is written on. */
  symbol: Rect;
  side: 'left' | 'right';
}

export interface RadarLayout {
  /** The whole picture's size, symbols and numbers included, in art pixels. */
  w: number;
  h: number;
  centre: Point;
  radius: number;
  axes: RadarAxis[];
  /** The two guide rings at half and full value. */
  rings: Point[][];
}

/** The size of a symbol, and the gap between the rim and it. */
export const SKILL_SYMBOL = 10;
const GAP = 3;
/** The room the number beside a symbol takes (two digits and a gap) on each side. */
export const SKILL_NUMBER_ROOM = 16;

/** The first axis stands at the top; the rest follow clockwise, evenly. */
function angleOf(i: number, count: number): number {
  return -Math.PI / 2 + (2 * Math.PI * i) / count;
}

/**
 * The radar of `values` with the given rim radius. The picture is as wide as the rim and two symbols with their numbers
 * and as high as the rim and two symbols, with the centre in the middle.
 */
export function radarLayout(values: readonly SkillValue[], radius: number): RadarLayout {
  const n = values.length;
  const reach = radius + GAP + SKILL_SYMBOL;
  const w = 2 * (reach + SKILL_NUMBER_ROOM);
  const h = 2 * reach;
  const centre = { x: w / 2, y: h / 2 };
  const at = (i: number, r: number): Point => ({ x: Math.round(centre.x + r * Math.cos(angleOf(i, n))), y: Math.round(centre.y + r * Math.sin(angleOf(i, n))) });
  const axes = values.map((v, i): RadarAxis => {
    const mid = at(i, radius + GAP + SKILL_SYMBOL / 2);
    return {
      axis: v.axis,
      spoke: at(i, radius),
      best: at(i, (radius * (v.best ?? 0)) / 100),
      now: at(i, (radius * (v.now ?? 0)) / 100),
      symbol: { x: mid.x - SKILL_SYMBOL / 2, y: mid.y - SKILL_SYMBOL / 2, w: SKILL_SYMBOL, h: SKILL_SYMBOL },
      side: mid.x < centre.x ? 'left' : 'right',
    };
  });
  const ring = (share: number) => values.map((_, i) => at(i, radius * share));
  return { w, h, centre, radius, axes, rings: [ring(0.5), ring(1)] };
}
