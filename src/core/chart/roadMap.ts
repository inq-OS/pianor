import type { Chart } from './schema.ts';
import { pickupTicks, type BarSpan } from './time.ts';

/**
 * The signs that send the player around a piece (core_09.AC91, AC92). A jump (D.C., D.S.), *Fine* and *To Coda* stand at the
 * end of their bar, the segno and the coda at its start. A sign with `upbeat` stands inside its bar, that many ticks before
 * the end: in a piece with a pick-up the parts change there, and what is left of the bar is the next part's own pick-up (core_09.AC115).
 */
export const ROAD_SIGNS = ['segno', 'coda', 'toCoda', 'fine', 'D.C.', 'D.C. al Fine', 'D.C. al Coda', 'D.S.', 'D.S. al Fine', 'D.S. al Coda'] as const;
export type RoadSign = (typeof ROAD_SIGNS)[number];
export type RoadMark = NonNullable<Chart['roadMap']>[number];

type Repeats = Chart['repeats'];
type BarRange = [first: number, last: number];

export const isJump = (sign: RoadSign): boolean => sign.startsWith('D.');
export const atBarStart = (sign: RoadSign): boolean => sign === 'segno' || sign === 'coda';

/** The decorations of the signs in ABC (the standard's names), and the sign each one is. */
export const ABC_ROAD_SIGNS: Readonly<Record<string, RoadSign>> = {
  segno: 'segno', coda: 'coda', dacoda: 'toCoda', fine: 'fine',
  'D.C.': 'D.C.', dacapo: 'D.C.', 'D.C.alfine': 'D.C. al Fine', 'D.C.alcoda': 'D.C. al Coda',
  'D.S.': 'D.S.', 'D.S.alfine': 'D.S. al Fine', 'D.S.alcoda': 'D.S. al Coda',
};
export const abcRoadSign = (sign: RoadSign): string => `!${Object.keys(ABC_ROAD_SIGNS).find((name) => ABC_ROAD_SIGNS[name] === sign)!}!`;

/** The signs of a piece in the order they stand: at one bar line, what ends the bar before what starts the next. */
export const inRoadOrder = (signs: readonly RoadMark[]): RoadMark[] =>
  [...signs].sort((a, b) => a.bar - b.bar || placeOf(a) - placeOf(b) || Number(atBarStart(a.sign)) - Number(atBarStart(b.sign)) || ROAD_SIGNS.indexOf(a.sign) - ROAD_SIGNS.indexOf(b.sign));

/** The tick a sign stands at. */
export function roadTick({ sign, bar, upbeat }: RoadMark, bars: readonly BarSpan[]): number {
  const { startTick, endTick } = bars[bar]!;
  return upbeat !== undefined ? endTick - upbeat : atBarStart(sign) ? startTick : endTick;
}

/** Where a sign stands, counted in bars from the start of the piece: a bar line is a whole number, a place inside bar n is n and a half. */
const placeOf = ({ sign, bar, upbeat }: RoadMark): number => bar + (upbeat !== undefined ? 0.5 : atBarStart(sign) ? 0 : 1);
const isInside = (place: number): boolean => !Number.isInteger(place);

/** The places the signs send the player between: back from `jump` to `to`, then on to `stop`, and from there to the coda, if one is asked for. */
interface Road {
  jump: number;
  to: number;
  stop: number;
  coda?: number;
}

/** The road the signs ask for, or what is wrong with them. A plain D.C. or D.S. ends at the *Fine* or leaves for the coda that is written. */
function readRoad(signs: readonly RoadMark[], barCount: number): Road | string {
  const find = (sign: RoadSign) => {
    const mark = signs.find((s) => s.sign === sign);
    return mark && placeOf(mark);
  };
  const jumps = signs.filter((s) => isJump(s.sign));
  if (jumps.length !== 1 || new Set(signs.map((s) => s.sign)).size !== signs.length) return 'a piece takes one D.C. or D.S., and each of the signs it needs once';
  const { sign } = jumps[0]!, jump = placeOf(jumps[0]!);
  const segno = find('segno'), fine = find('fine'), toCoda = find('toCoda'), coda = find('coda');
  if (sign.startsWith('D.S.') !== (segno !== undefined)) return segno === undefined ? `${sign} needs a segno to go back to` : `a segno needs a D.S., not ${sign}`;
  if ((toCoda === undefined) !== (coda === undefined)) return 'a To Coda and the coda go together';
  if (fine !== undefined && toCoda !== undefined) return 'a piece ends at a Fine or in a coda, not both';
  if (sign.endsWith('Fine') && fine === undefined) return `${sign} needs a Fine`;
  if (sign.endsWith('Coda') && coda === undefined) return `${sign} needs a To Coda and a coda`;
  const to = segno ?? 0, stop = fine ?? toCoda ?? jump;
  if (jump <= to || stop <= to || stop > jump || (stop === jump && (fine ?? toCoda) !== undefined)) return `${sign} must stand after the signs it goes back to`;
  if (coda !== undefined && coda !== jump) return `the coda must start right after the bar of ${sign}`;
  if (coda === undefined && jump !== barCount) return `${sign} must stand at the end of the piece, or right before the coda`;
  // the beats go on over a jump: from inside a bar on to the inside of another (or the pick-up), as from the short last bar
  const goesOn = (from: number, on: number) => (isInside(from) ? isInside(on) || on === 0 : !isInside(on) || from === barCount);
  if (!goesOn(jump, to) || (coda !== undefined && !goesOn(stop, coda))) return `${sign} joins two parts of bars that make no whole bar`;
  return { jump, to, stop, ...(coda === undefined ? {} : { coda }) };
}

/** The last bar played, whole or in part, by a player who stops at `place`. */
const lastBarTo = (place: number): number => Math.ceil(place) - 1;

/** What is wrong with the signs inside bars (core_09.AC115), or undefined: they stand as long before a bar line as the pick-up, and no note or tuplet lies over one. */
export function upbeatProblem({ bars, meterMap, ppq, notes, tuplets, roadMap }: Pick<Chart, 'bars' | 'meterMap' | 'ppq' | 'notes' | 'tuplets' | 'roadMap'>): string | undefined {
  const pickup = pickupTicks(bars, meterMap, ppq);
  for (const mark of roadMap ?? []) {
    const bar = bars[mark.bar];
    if (mark.upbeat === undefined || !bar) continue;
    if (mark.upbeat !== pickup || bar.endTick - bar.startTick <= pickup) return 'a sign inside a bar stands as long before the end of the bar as the pick-up lasts';
    const at = roadTick(mark, bars);
    if (notes.some((n) => n.tick < at && n.tick + n.dur > at)) return 'a note sounds over a sign inside a bar';
    if (tuplets?.some((t) => t.startTick < at && t.endTick >= at)) return 'a tuplet lies over a sign inside a bar';
  }
  return undefined;
}

/** What is wrong with the signs of a piece of `barCount` bars, or undefined when they can be played. No signs are fine. */
export function roadProblem(signs: readonly RoadMark[], repeats: Repeats, barCount: number): string | undefined {
  if (signs.length === 0) return undefined;
  if (signs.some((s) => s.bar < 0 || s.bar >= barCount)) return 'a sign stands outside the bars';
  const road = readRoad(signs, barCount);
  if (typeof road === 'string') return road;
  for (const { startBar, endBar, endings } of repeats ?? []) {
    if (road.jump > startBar && road.jump < (endings?.second.endBar ?? endBar) + 1) return 'a D.C. or D.S. cannot stand inside a repeat';
    const skipped = (bar: number) => endings !== undefined && bar >= endings.first.startBar && bar <= endings.first.endBar;
    if (skipped(Math.floor(road.to)) || (road.stop !== road.jump && skipped(lastBarTo(road.stop)))) return 'a first ending is not played again after a D.C. or D.S., so no sign can stand in it';
  }
  return undefined;
}

/** Bars `from` to `to` in play order, each repeat played twice: with endings the second pass takes the second one (core_09.AC46). */
function withRepeats(repeats: Repeats, from: number, to: number): BarRange[] {
  const out: BarRange[] = [];
  let next = from;
  for (const r of [...(repeats ?? [])].filter((x) => x.startBar >= from && x.endBar <= to).sort((a, b) => a.startBar - b.startBar)) {
    const e = r.endings;
    if (e) {
      out.push([next, r.endBar], [r.startBar, e.first.startBar - 1], [e.second.startBar, e.second.endBar]);
      next = e.second.endBar + 1;
      continue;
    }
    out.push([next, r.endBar], [r.startBar, r.endBar]);
    next = r.endBar + 1;
  }
  out.push([next, to]);
  return out;
}

/** Bars `from` to `to` played once, as after a D.C. or D.S.: no repeat again, of two endings the second. */
function withoutRepeats(repeats: Repeats, from: number, to: number): BarRange[] {
  const out: BarRange[] = [];
  let next = from;
  for (const { endings } of [...(repeats ?? [])].sort((a, b) => a.startBar - b.startBar)) {
    if (!endings || endings.first.startBar < next || endings.first.endBar > to) continue;
    out.push([next, endings.first.startBar - 1]);
    next = endings.second.startBar;
  }
  out.push([next, to]);
  return out;
}

/** A stretch of the written piece played without a jump: its bars, and its ticks, which leave out a part of the first or the last bar where a sign stands inside it. */
export interface PlayedStretch {
  firstBar: number;
  lastBar: number;
  startTick: number;
  endTick: number;
}

type Written = Pick<Chart, 'bars' | 'repeats' | 'roadMap'> & Partial<Pick<Chart, 'notes'>>;

/**
 * Whether the last bar is a whole one that ends with the very notes of the pick-up: the way back has its pick-up there, so a D.C.
 * goes to the first full bar (Gurlitt Op. 82 No. 45). A whole last bar that ends otherwise goes back to the pick-up.
 */
function endsOnPickup(bars: Chart['bars'], notes: Chart['notes'] = []): boolean {
  const [pickup, full] = bars, last = bars.at(-1)!;
  if (!pickup || !full || pickup.endTick >= full.endTick - full.startTick || last.endTick - last.startTick < full.endTick - full.startTick) return false;
  const from = (start: number, end: number) => notes.filter((n) => n.tick >= start && n.tick < end).map((n) => `${n.track} ${n.midi} ${n.tick - start} ${n.dur}`).sort().join();
  const upbeat = from(0, pickup.endTick);
  return upbeat !== '' && upbeat === from(last.endTick - pickup.endTick, last.endTick);
}

/** The written stretches in the order they are played: the repeats, and the way the signs of the road send the player (core_09.AC92). */
export function playedStretches({ bars, repeats, roadMap, notes }: Written): PlayedStretch[] {
  const upbeat = roadMap?.find((s) => s.upbeat !== undefined)?.upbeat ?? 0;
  const road = roadMap?.length ? readRoad(roadMap, bars.length) : undefined;
  /** The bars from one place to another in play order, the first and the last cut where the place is inside them. */
  const way = (from: number, to: number, order: typeof withRepeats): PlayedStretch[] => {
    const out = order(repeats, Math.floor(from), lastBarTo(to)).filter(([a, b]) => a <= b)
      .map(([firstBar, lastBar]) => ({ firstBar, lastBar, startTick: bars[firstBar]!.startTick, endTick: bars[lastBar]!.endTick }));
    if (isInside(from)) out[0]!.startTick = bars[out[0]!.firstBar]!.endTick - upbeat;
    if (isInside(to)) out.at(-1)!.endTick -= upbeat;
    return out;
  };
  if (!road || typeof road === 'string') return way(0, bars.length, withRepeats);
  return [
    ...way(0, road.jump, withRepeats),
    ...way(road.to === 0 && endsOnPickup(bars, notes) ? 1 : road.to, road.stop, withoutRepeats),
    ...(road.coda === undefined ? [] : way(road.coda, bars.length, withRepeats)),
  ];
}

/** The bars of `playedStretches`. */
export const playedRanges = (chart: Written): [number, number][] => playedStretches(chart).map(({ firstBar, lastBar }) => [firstBar, lastBar]);
