/**
 * Bars shorter than their meter (core_09.AC21, AC116). A part of a piece may start with a pick-up, and its last bar then lacks
 * those beats: the whole piece, or a repeated part whose signs stand inside a printed bar, which the chart holds as two short
 * bars with the signs between them. Pure.
 */
import type { Chart } from './schema.ts';
import { firstPrintedBar, meterAt, pulseTicks, ticksPerBar } from './time.ts';

/** The bars by their lengths and the signs that part them. */
export interface PartedBars {
  /** Per bar: its length, a whole bar's and a pulse's in its meter, in ticks. */
  readonly bars: readonly { readonly length: number; readonly whole: number; readonly pulse: number }[];
  readonly repeats?: Chart['repeats'];
  readonly roadMap?: Chart['roadMap'];
  /** What lies before the first bar where the bars do not tell (`Chart.leadBefore`). */
  readonly leadBefore?: number;
}

type Timed = Pick<Chart, 'bars' | 'meterMap'> & Partial<Pick<Chart, 'ppq' | 'repeats' | 'roadMap' | 'leadBefore'>>;

export const partedBars = ({ bars, meterMap, ppq, repeats, roadMap, leadBefore }: Timed): PartedBars => ({
  bars: bars.map((b) => {
    const meter = meterAt(meterMap, b.startTick);
    return { length: b.endTick - b.startTick, whole: ticksPerBar(meter, ppq), pulse: pulseTicks(meter, ppq) };
  }),
  ...(repeats ? { repeats } : {}), ...(roadMap ? { roadMap } : {}), ...(leadBefore === undefined ? {} : { leadBefore }),
});

/** The bars a part of the piece starts with: its first, those at a repeat's start or after its end, and those after or at a sign of the road. A second ending starts none. */
function partStarts({ bars, repeats = [], roadMap = [] }: PartedBars): Set<number> {
  const starts = [0, ...repeats.flatMap((r) => [r.startBar, (r.endings?.second.endBar ?? r.endBar) + 1])];
  for (const { sign, bar, upbeat } of roadMap) if (upbeat === undefined && sign !== 'toCoda') starts.push(sign === 'segno' || sign === 'coda' ? bar : bar + 1);
  return new Set(starts.filter((b) => b < bars.length));
}

/** The short bars that hold the last beats of a bar (a part's pick-up) and those that hold its first ones (a part's end). */
function sides(parted: PartedBars): { starts: Set<number>; ups: Set<number>; ends: Set<number> } {
  const { bars, repeats = [] } = parted, starts = partStarts(parted), last = bars.length - 1;
  const closes = new Set([last, ...[...starts].map((b) => b - 1), ...repeats.map((r) => r.endBar)]);
  const isShort = (b: number) => bars[b] !== undefined && bars[b].length < bars[b].whole;
  const ups = new Set([...starts].filter((b) => isShort(b) && (closes.has(b) ? b === 0 && last > 0 : true)));
  return { starts, ups, ends: new Set([...closes].filter((b) => isShort(b) && !ups.has(b))) };
}

/**
 * The short bars that do not fit, in order: every short bar must make a whole one with another (in the meter of the earlier one), the end of a part with its own
 * pick-up, with an earlier one (a repeat may start after it) or with the next part's, and where the music goes from one part to the next the beat must go on.
 * The first pick-up may also have its rest before a Fine inside a bar, where a D.S. goes back to a sign after it.
 */
export function misfitBars(parted: PartedBars): number[] {
  const { bars, repeats = [], roadMap = [] } = parted, { starts, ups, ends } = sides(parted), last = bars.length - 1;
  const closing = [...new Set([last, ...[...starts].map((b) => b - 1).filter((b) => b >= 0)])].sort((a, b) => a - b);
  const seams = closing.filter((b) => b < last).map((b) => [b, b + 1] as const);
  const loops = repeats.flatMap((r) => [[r.endBar, r.startBar] as const]);
  const pairs = [...seams, ...loops, ...repeats.flatMap((r) => (r.endings ? [[r.endings.second.endBar, r.startBar] as const] : [])), ...[...starts].flatMap((b) => closing.filter((e) => e > b).map((e) => [e, b] as const))];
  const fine = roadMap.find((s) => s.sign === 'fine'), back = roadMap.some((s) => s.sign === 'segno' && s.bar > 0);
  const fits = new Set(pairs.filter(([e, s]) => ends.has(e) && ups.has(s) && bars[e]!.length + bars[s]!.length === bars[e]!.whole).flat());
  if (back && ups.has(0) && fine?.upbeat === bars[0]!.length) fits.add(0);
  const out = new Set(bars.flatMap((b, i) => (b.length < b.whole && !fits.has(i) ? [i] : [])));
  const played = [...seams, ...loops, ...(roadMap.some((s) => s.sign.startsWith('D.C.')) ? [[last, 0] as const] : [])];
  for (const [e, s] of played) {
    // a pick-up and the last bar of the whole piece make one bar whatever a repeat inside it does
    if (!(ends.has(e) && e < last) && !(ups.has(s) && s > 0)) continue;
    const beats = (ends.has(e) ? bars[e]!.length : 0) + (ups.has(s) ? bars[s]!.length : 0);
    if (beats % bars[e]!.pulse !== 0) for (const b of [e, s]) if (ends.has(b) || ups.has(b)) out.add(b);
  }
  // the piece ends as it goes back into its last repeat: a whole bar there leaves the pick-up over
  for (const r of repeats) if ((r.endings?.second.endBar ?? r.endBar) === last && ups.has(r.startBar) && bars[last]!.length === bars[last]!.whole) out.add(r.startBar);
  return [...out].sort((a, b) => a - b);
}

/**
 * Per bar the ticks of its meter that lie before it: what a pick-up lacks, at the start of the piece or of a part inside it, and
 * what stands before the second half of a bar cut in two; 0 for a bar that starts at its first beat.
 */
export function leadsOf(parted: PartedBars): number[] {
  const { bars, repeats = [], leadBefore } = parted, { ups, starts } = sides(parted);
  // two short bars at the start with no sign between them: alone, or with the shorter one first, a pick-up and the bar that ends
  // its part; the longer one first with more after them, a bar cut in two
  const pair = !starts.has(1) && leadBefore === undefined && (bars.length === 2 || bars[0]!.length < (bars[1]?.length ?? 0));
  const second = new Set(repeats.flatMap((r) => (r.endings ? [r.endings.second.startBar] : [])));
  const out: number[] = [];
  bars.forEach(({ length, whole }, i) => {
    if (i === 0 && leadBefore !== undefined) return void out.push(leadBefore);
    const before = bars[i - 1];
    // the part before it lacks what this one holds, and is no second part itself
    // two bars of one repeat with no sign between them are no halves
    const held = !starts.has(i) && repeats.some((r) => r.startBar < i && r.endBar >= i);
    const half = before !== undefined && !(pair && i === 1) && !held && !second.has(i) && out[i - 1] === 0 && before.whole === whole && before.length + length === whole;
    out.push(half || (i > 0 && ups.has(i)) ? whole - length : 0);
  });
  // a first bar cut in two is no pick-up
  if (leadBefore === undefined && ups.has(0) && out[1] === 0) out[0] = bars[0]!.whole - bars[0]!.length;
  return out;
}

/** The leads of each chart, kept while the chart is: every section cut from it asks for them, and a chart is never changed once made. */
const leadsKept = new WeakMap<Timed, readonly number[]>();

export function barLeads(chart: Timed): readonly number[] {
  const known = leadsKept.get(chart) ?? leadsOf(partedBars(chart));
  leadsKept.set(chart, known);
  return known;
}

/**
 * The number a printed score gives each bar (d120, core_09.AC25, AC116): a pick-up is 0 and the first full bar 1; a pick-up
 * inside the piece has the number of the bar before it, as the second half of that bar.
 */
export function numbersOf(leads: readonly number[]): number[] {
  let number = leads[0]! > 0 ? -1 : 0;
  return leads.map((lead, i) => (i > 0 && lead > 0 ? number : ++number));
}

/** The printed number of every bar of a chart. */
export const printedNumbers = (chart: Timed): number[] => numbersOf(barLeads(chart));

/** The printed number of chart bar `index` (0-based). */
export const printedBar = (chart: Timed, index: number): number => printedNumbers(chart)[index] ?? index + firstPrintedBar(chart);

/** How the bars of a piece are numbered: by the number of its first bar (0 for a pick-up) where they count straight on, or each by its own. */
export type BarNumbering = 0 | 1 | readonly number[];

export const numberIn = (numbering: BarNumbering, index: number): number => (typeof numbering === 'number' ? index + numbering : numbering[index] ?? index + (numbering[0] ?? 1));

/** The chart's bars that printed bars `first` to `last` are, 0-based, a pick-up inside the piece with the bar after it; undefined for a number the piece does not have. */
export function barsNumbered(numbers: readonly number[], first: number, last: number): { first: number; last: number } | undefined {
  const from = numbers.indexOf(first), to = numbers.indexOf(last);
  if (from < 0 || to < from) return undefined;
  return { first: from > 1 && numbers[from - 1] === numbers[from - 2] ? from - 1 : from, last: to };
}
