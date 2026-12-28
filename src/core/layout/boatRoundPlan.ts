/**
 * Where the parts of "The boat round" stand (ft_1_86 rule 5): the fisherman stays seen over one sheet with the whole page, a
 * strip along its top for the rings, one a phrase of the round. Pure; screen pixels.
 */
import { ringRow, type Ring } from './lastWordPlan.ts';
import type { Rect } from './rect.ts';

export interface BoatRoundPlan { readonly sheet: Rect; readonly staff: Rect; readonly rings: readonly Ring[] }

/** Shares of the area's height: where the sheet begins, higher for a page of three lines, and the strip in it. */
const SHARE = { top: 0.33, topOfThree: 0.25, strip: 0.055 } as const;

export function boatRoundPlan(area: Rect, phrases: number, group = phrases, lines = 2): BoatRoundPlan {
  const top = Math.round(area.y + area.h * (lines > 2 ? SHARE.topOfThree : SHARE.top)), strip = Math.round(area.h * SHARE.strip);
  const sheet: Rect = { x: area.x, y: top, w: area.w, h: area.y + area.h - top };
  return { sheet, staff: { ...sheet, y: top + strip, h: sheet.h - strip }, rings: ringRow(sheet, strip, phrases, group) };
}
