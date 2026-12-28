import { atBarStart, inRoadOrder, isJump, type RoadSign } from '../chart/roadMap.ts';
import type { Chart } from '../chart/schema.ts';
import type { BarLayout, RoadGlyph, SystemLayout } from './staffTypes.ts';
import { LETTER } from './words.ts';

/** Staff spaces a line keeps for the row of the signs of the road, over the words, and the middle of the signs over the row's foot. */
export const ROAD_ROOM = 2;
export const ROAD_MIDDLE = 1;
/** The width of a segno or a coda with the clear space beside it, and the clear space between two signs, in staff spaces. */
export const ROAD_SIGN_WIDTH = 2;
const BETWEEN = 0.5;
/** How far the words of a sign are narrowed to stay over the end of a short bar. */
const NARROWEST = 0.6;

/** What is written for a sign of the road: words, a drawn sign, or both. */
const written = (sign: RoadSign): Pick<RoadGlyph, 'text' | 'glyph'> =>
  sign === 'segno' || sign === 'coda' ? { text: '', glyph: sign } : sign === 'toCoda' ? { text: 'To Coda', glyph: 'coda' } : { text: isJump(sign) ? sign : 'Fine' };

/**
 * The signs that send the player around (core_09.AC91), in a row of their own over the top staff: the segno and the coda over
 * the bar line that starts their bar, the others ending at the one that ends theirs; one inside its bar goes by the double bar line there (`partLineAt`, by bar). Where two would touch, the words are
 * narrowed first and the later sign is moved on after that; a drawn sign keeps its size.
 */
export function layoutRoad(chart: Chart, { systems, bars, staffSpace: S, partLineAt }: { systems: readonly SystemLayout[]; bars: readonly BarLayout[]; staffSpace: number; partLineAt: ReadonlyMap<number, number> }): RoadGlyph[] {
  const out: RoadGlyph[] = [];
  for (const { sign, bar: index, upbeat } of inRoadOrder(chart.roadMap ?? [])) {
    const bar = bars.find((b) => b.index === index), system = systems[bar?.system ?? -1], before = out.at(-1);
    if (!bar || system?.road === undefined) continue;
    const { text, glyph } = written(sign), drawn = glyph ? ROAD_SIGN_WIDTH * S : 0, letters = text.length * LETTER * S;
    const from = before?.system === system.index ? before.x + before.width + BETWEEN * S : system.left;
    const inside = upbeat === undefined ? undefined : partLineAt.get(index), left = inside ?? bar.x, right = inside ?? bar.x + bar.width;
    const width = drawn + letters * Math.min(1, Math.max(NARROWEST, (right - from - drawn) / Math.max(letters, 1)));
    out.push({ sign, system: system.index, text, ...(glyph ? { glyph } : {}), x: Math.max(from, atBarStart(sign) ? left - width / 2 : right - width), y: system.road, width });
  }
  // what stands past the end of its line goes back into it, and what is before it with it
  for (let i = out.length - 1; i >= 0; i--) {
    const next = out[i + 1], g = out[i]!;
    g.x = Math.min(g.x, (next?.system === g.system ? next.x - BETWEEN * S : systems[g.system]!.right) - g.width);
  }
  return out;
}
