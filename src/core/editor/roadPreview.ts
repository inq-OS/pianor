/**
 * The signs of the way back shown on the staff as it is laid out now, before they are written or taken away (d286,
 * core_09.AC118). Pure: it reads the layout the view draws.
 */
import { atBarStart, isJump, type RoadMark, type RoadSign } from '../chart/roadMap';
import { ROAD_MIDDLE } from '../layout/roadSigns';
import type { StaffLayout } from '../layout/staff';
import type { RoadEdit } from './road';
import { barBoxes } from './staff';

/** A sign to come: the bar line it goes to (`x`, from `y1` to `y2`) and the middle of its row. */
export interface RoadGhost {
  sign: RoadSign;
  x: number;
  y1: number;
  y2: number;
  row: number;
  /** Where the sign ends, left of its line, as what ends a bar does, and clear of a coda over the same line; the segno and the coda stand over theirs. */
  right?: number;
}

/** How far over the top staff the row stands on a line that has none yet, in staff spaces: over the bar numbers. */
const NEW_ROW = 3;
/** Half a coda's width and the gap beside it, in staff spaces. */
const CODA_HALF = 1.2;

/** The signs that come and the boxes of those that go, on `page`; one of a bar the piece has yet to grow stands at the end of its last bar. */
export function roadPreview(layout: StaffLayout, { added, gone }: Pick<RoadEdit, 'added' | 'gone'>, page: number): { added: RoadGhost[]; gone: { x: number; y: number; width: number; height: number }[] } {
  const lastBar = layout.bars.length - 1, S = layout.staffSpace;
  const ghost = ({ sign, bar }: RoadMark): RoadGhost[] => {
    const past = bar > lastBar, at = Math.min(bar, lastBar), box = barBoxes(layout, { from: at, to: at })[0];
    const system = layout.systems[layout.bars[at]?.system ?? -1];
    if (!box || !system || box.page !== page) return [];
    const starts = atBarStart(sign), x = starts && !past ? box.x1 : box.x2, codaThere = isJump(sign) && added.some((m) => m.sign === 'coda');
    return [{ sign, x, y1: box.y1, y2: box.y2, row: system.road ?? system.topLineY - (NEW_ROW + ROAD_MIDDLE) * S, ...(starts ? {} : { right: x - (codaThere ? CODA_HALF * S : 0) }) }];
  };
  const goes = (layout.road ?? []).filter((r) => gone.some((m) => m.sign === r.sign) && layout.systems[r.system]?.page === page);
  return { added: added.flatMap(ghost), gone: goes.map((r) => ({ x: r.x, y: r.y - S, width: r.width, height: 2 * S })) };
}
