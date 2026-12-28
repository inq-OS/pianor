/**
 * Where a lesson's flow stands on the desk (ft_1_43 rule 10): its steps as boxes in a row, in their own order, so the row reads
 * as the steps along the foot do; a way on to the next step is a short arrow between them, any other way after a right answer
 * goes over the row and every way after a wrong one under it, each in a lane of its own so that no two lie on one another. Pure: no DOM.
 */
import type { Way } from '../core/studio/ways';

/** A step's box, its head over its picture, and the diamond that stands out of its right side. */
export const STEP = { w: 214, h: 154, head: 28, gap: 62, diamond: 17 } as const;
const MARGIN = 24;
const LANE = 26;
/** The room between the ends of two ways at one side of a box. */
const END_GAP = 22;

export interface FlowWay extends Way { readonly points: readonly { readonly x: number; readonly y: number }[] }
export interface Flow { readonly boxes: readonly { readonly x: number; readonly y: number }[]; readonly ways: readonly FlowWay[]; readonly w: number; readonly h: number }

/** The lanes of `ways`: a short one nearest the row, each in the first lane where nothing lies in its way. */
function lanesOf(ways: readonly Way[]): Map<Way, number> {
  const lanes: Way[][] = [], span = ({ from, to }: Way) => [Math.min(from, to), Math.max(from, to)] as const;
  const lane = new Map<Way, number>();
  for (const way of [...ways].sort((a, b) => Math.abs(a.to - a.from) - Math.abs(b.to - b.from))) {
    const [low, high] = span(way);
    let at = lanes.findIndex((held) => held.every((other) => { const [l, h] = span(other); return high < l || h < low; }));
    if (at < 0) at = lanes.push([]) - 1;
    lanes[at]!.push(way);
    lane.set(way, at);
  }
  return lane;
}

/** `asks`: whether a step has the diamond, from whose tips its ways leave. */
export function layoutFlow(steps: number, ways: readonly Way[], asks: (i: number) => boolean = () => true): Flow {
  const next = (way: Way) => way.side === 'right' && way.to === way.from + 1;
  const over = lanesOf(ways.filter((w) => w.side === 'right' && !next(w))), under = lanesOf(ways.filter((w) => w.side === 'wrong'));
  const rows = (lanes: Map<Way, number>) => (lanes.size === 0 ? 0 : LANE * (Math.max(...lanes.values()) + 1) + 10);
  const top = MARGIN + rows(over), left = (i: number) => MARGIN + i * (STEP.w + STEP.gap), middle = top + STEP.h / 2;
  const ends = new Map<string, number>();
  return {
    boxes: Array.from({ length: steps }, (_, i) => ({ x: left(i), y: top })),
    ways: ways.map((way): FlowWay => {
      const out = asks(way.from) ? STEP.diamond : 0, tip = left(way.from) + STEP.w + out;
      if (next(way)) return { ...way, points: [{ x: tip, y: middle }, { x: left(way.to), y: middle }] };
      const up = way.side === 'right', key = `${way.to}${way.side}`, nth = ends.get(key) ?? 0;
      ends.set(key, nth + 1);
      // it leaves from the diamond's own corner and comes in on the box's left part
      const from = { x: left(way.from) + STEP.w - (out ? 0 : 26), y: out ? middle + (up ? -out : out) : top }, lane = (up ? over : under).get(way)!;
      const y = up ? top - 14 - LANE * lane : top + STEP.h + 18 + LANE * lane, x = left(way.to) + 26 + END_GAP * nth;
      return { ...way, points: [from, { x: from.x, y }, { x, y }, { x, y: up ? top : top + STEP.h }] };
    }),
    w: left(steps) - STEP.gap + STEP.diamond + MARGIN,
    h: top + STEP.h + rows(under) + MARGIN,
  };
}
