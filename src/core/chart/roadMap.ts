import type { Chart } from './schema.ts';

/**
 * The signs that send the player around a piece (core_09.AC91, AC92). A jump (D.C., D.S.), *Fine* and *To Coda* stand at the
 * end of their bar, the segno and the coda at its start.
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
  [...signs].sort((a, b) => a.bar - b.bar || Number(atBarStart(b.sign)) - Number(atBarStart(a.sign)) || ROAD_SIGNS.indexOf(a.sign) - ROAD_SIGNS.indexOf(b.sign));

/** Where the signs send the player: back from the end of bar `jump` to bar `to`, then on to the end of bar `stop`, and from there to the coda, if one is asked for. */
interface Road {
  jump: number;
  to: number;
  stop: number;
  coda?: number;
}

/** The road the signs ask for, or what is wrong with them. A plain D.C. or D.S. ends at the *Fine* or leaves for the coda that is written. */
function readRoad(signs: readonly RoadMark[], barCount: number): Road | string {
  const barOf = (sign: RoadSign) => signs.find((s) => s.sign === sign)?.bar;
  const jumps = signs.filter((s) => isJump(s.sign));
  if (jumps.length !== 1 || new Set(signs.map((s) => s.sign)).size !== signs.length) return 'a piece takes one D.C. or D.S., and each of the signs it needs once';
  const { sign, bar: jump } = jumps[0]!;
  const segno = barOf('segno'), fine = barOf('fine'), toCoda = barOf('toCoda'), coda = barOf('coda');
  if (sign.startsWith('D.S.') !== (segno !== undefined)) return segno === undefined ? `${sign} needs a segno to go back to` : `a segno needs a D.S., not ${sign}`;
  if ((toCoda === undefined) !== (coda === undefined)) return 'a To Coda and the coda go together';
  if (fine !== undefined && toCoda !== undefined) return 'a piece ends at a Fine or in a coda, not both';
  if (sign.endsWith('Fine') && fine === undefined) return `${sign} needs a Fine`;
  if (sign.endsWith('Coda') && coda === undefined) return `${sign} needs a To Coda and a coda`;
  const to = segno ?? 0, stop = fine ?? toCoda ?? jump;
  if (jump < to || (stop !== jump && (stop < to || stop > jump)) || (stop === jump && (fine ?? toCoda) !== undefined)) return `${sign} must stand after the signs it goes back to`;
  if (coda !== undefined && coda !== jump + 1) return `the coda must start right after the bar of ${sign}`;
  if (coda === undefined && jump !== barCount - 1) return `${sign} must stand at the end of the piece, or right before the coda`;
  return { jump, to, stop, ...(coda === undefined ? {} : { coda }) };
}

/** What is wrong with the signs of a piece of `barCount` bars, or undefined when they can be played. No signs are fine. */
export function roadProblem(signs: readonly RoadMark[], repeats: Repeats, barCount: number): string | undefined {
  if (signs.length === 0) return undefined;
  if (signs.some((s) => s.bar < 0 || s.bar >= barCount)) return 'a sign stands outside the bars';
  const road = readRoad(signs, barCount);
  if (typeof road === 'string') return road;
  for (const { startBar, endBar, endings } of repeats ?? []) {
    if (road.jump >= startBar && road.jump < (endings?.second.endBar ?? endBar)) return 'a D.C. or D.S. cannot stand inside a repeat';
    const skipped = (bar: number) => endings !== undefined && bar >= endings.first.startBar && bar <= endings.first.endBar;
    if (skipped(road.to) || (road.stop !== road.jump && skipped(road.stop))) return 'a first ending is not played again after a D.C. or D.S., so no sign can stand in it';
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

/** The written bar ranges in the order they are played: the repeats, and the way the signs of the road send the player (core_09.AC92). */
export function playedRanges({ bars, repeats, roadMap }: Pick<Chart, 'bars' | 'repeats' | 'roadMap'>): [number, number][] {
  const last = bars.length - 1;
  const road = roadMap?.length ? readRoad(roadMap, bars.length) : undefined;
  const ranges = !road || typeof road === 'string' ? withRepeats(repeats, 0, last) : [
    ...withRepeats(repeats, 0, road.jump),
    ...withoutRepeats(repeats, road.to, road.stop),
    ...(road.coda === undefined ? [] : withRepeats(repeats, road.coda, last)),
  ];
  return ranges.filter(([a, b]) => a <= b);
}
