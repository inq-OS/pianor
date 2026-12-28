/**
 * Where the parts of bars traded with a character stand (ft_1_93): the character stays seen over one sheet, a strip along
 * its top for the rings, one for each of the student's turns, then the character's line and the student's. Pure; screen pixels.
 */
import { boatRoundPlan } from './boatRoundPlan.ts';
import type { Ring } from './lastWordPlan.ts';
import type { Rect } from './rect.ts';

export interface TradePlan { readonly sheet: Rect; readonly game: Rect; readonly answer: Rect; readonly rings: readonly Ring[] }

export function tradePlan(area: Rect, answers: number): TradePlan {
  const { sheet, staff, rings } = boatRoundPlan(area, answers);
  const h = Math.floor(staff.h / 2);
  return { sheet, rings, game: { ...staff, h }, answer: { ...staff, y: staff.y + h, h } };
}
