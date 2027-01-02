/** Tick math. Core time is in ticks (PPQ per quarter note), never frames. */

export const PPQ = 480;

/** Ticks of each note length the project names, longest first: the one table of note values. */
export const NOTE_TICKS = {
  // a whole bar of 6/4 and 3/2 (core_09.AC124)
  dottedWhole: 6 * PPQ,
  whole: 4 * PPQ,
  dottedHalf: 3 * PPQ,
  half: 2 * PPQ,
  dottedQuarter: 1.5 * PPQ,
  quarter: PPQ,
  dottedEighth: 0.75 * PPQ,
  eighth: PPQ / 2,
  sixteenth: PPQ / 4,
  // the short and double-dotted lengths of the full scores students import (core_09.AC76)
  doubleDottedHalf: 3.5 * PPQ,
  doubleDottedQuarter: 1.75 * PPQ,
  doubleDottedEighth: 0.875 * PPQ,
  dottedSixteenth: 0.375 * PPQ,
  thirtySecond: PPQ / 8,
} as const;
export type NoteLength = keyof typeof NOTE_TICKS;

/** The name of the length `ticks` long among `allowed` (all named lengths by default), or undefined. */
export function noteLengthOf<L extends NoteLength>(ticks: number, allowed: readonly L[] = Object.keys(NOTE_TICKS) as L[]): L | undefined {
  return allowed.find((length) => NOTE_TICKS[length] === ticks);
}

/** Milliseconds in a minute: BPM is beats per minute, so a beat lasts `MS_PER_MINUTE / bpm`. */
export const MS_PER_MINUTE = 60_000;
/** Milliseconds in a second: the one place the ms-to-seconds factor is written. */
export const MS_PER_SECOND = 1000;

/**
 * The tempo range of a piece, in quarter-note beats per minute: the one source of truth for every BPM limit. The editor's BPM
 * field and the click keys use it as it is; the metronome's safety clamp is worked out from it (`METRONOME_BPM`).
 * Raised from 200 to 500. Frozen migration schemas keep their own old literals on purpose (d064).
 */
export const PIECE_BPM = { min: 30, max: 500 } as const;

/** Milliseconds between quarter-note beats at `bpm`. */
export function msPerBeat(bpm: number): number {
  return MS_PER_MINUTE / bpm;
}

export interface Meter {
  readonly num: number;
  readonly den: number;
  /** How the bar's notes are grouped where the score says so, or not the usual way (core_09.AC99): 3+2+2 in 7/8 is [3, 2, 2]. */
  readonly groups?: number[] | undefined;
  /** Printed as a sign in place of its numbers (core_09.AC102): the C of common time or the C with a stroke of cut time. */
  readonly sign?: MeterSign | undefined;
}

export type MeterSign = 'common' | 'cut';

export interface MeterChange extends Meter {
  readonly tick: number;
}

export interface TempoChange {
  readonly tick: number;
  readonly bpm: number;
}

export interface BarSpan {
  readonly index: number;
  readonly startTick: number;
  readonly endTick: number;
}

/** Length of one bar in ticks. 4/4 is 1920, 3/4 is 1440, 6/8 is 1440. */
export function ticksPerBar(meter: Meter, ppq = PPQ): number {
  return (ppq * 4 * meter.num) / meter.den;
}

/** The meters the game reads (d332), in the order they are offered: the one list the compiler, linter and importers use. */
export const METERS: readonly Meter[] = [
  { num: 4, den: 4 }, { num: 3, den: 4 }, { num: 2, den: 4 }, { num: 2, den: 2 },
  { num: 3, den: 8 }, { num: 6, den: 8 }, { num: 9, den: 8 }, { num: 12, den: 8 },
  { num: 5, den: 4 }, { num: 5, den: 8 }, { num: 7, den: 8 }, { num: 2, den: 8 }, { num: 4, den: 8 },
  { num: 3, den: 2 }, { num: 1, den: 4 }, { num: 4, den: 2 },
  { num: 6, den: 4 }, { num: 9, den: 4 }, { num: 6, den: 16 }, { num: 9, den: 16 }, { num: 12, den: 16 },
];

/** The two meters printed as a sign (core_09.AC102), and how ABC writes each. */
export const METER_SIGNS: readonly { readonly abc: string; readonly meter: Meter & { readonly sign: MeterSign } }[] = [
  { abc: 'C', meter: { num: 4, den: 4, sign: 'common' } }, { abc: 'C|', meter: { num: 2, den: 2, sign: 'cut' } },
];

/** The usual groups of the odd meters (core_09.AC99). AX-3 provisional: 5 as 3+2, 7 as 2+2+3, unless the score writes them. */
const ODD_GROUPS: Readonly<Record<string, readonly number[]>> = { '5/4': [3, 2], '5/8': [3, 2], '7/8': [2, 2, 3] };

/** The uneven groups a bar is felt in, in the meter's own notes, or undefined where every pulse is alike (core_09.AC99). */
export const meterGroups = (meter: Meter): readonly number[] | undefined => meter.groups ?? ODD_GROUPS[meterName(meter)];

/** Whether two meters count and group alike; a sign says the same as its numbers. */
export const sameMeter = (a: Meter, b: Meter): boolean => meterName(a) === meterName(b) && String(meterGroups(a)) === String(meterGroups(b));

/** A meter written with its groups ("3+2+2/8"), which are kept only where they say something the meter's name does not. */
export function groupedMeter(groups: readonly number[], den: number): Meter {
  const num = groups.reduce((a, b) => a + b, 0), plain = { num, den };
  const uneven = groups.length > 1 && new Set(groups).size > 1 && (den >= 8 || meterName(plain) in ODD_GROUPS);
  return uneven && String(groups) !== String(ODD_GROUPS[meterName(plain)]) ? { ...plain, groups: [...groups] } : plain;
}

/** The pulses of a bar, counted from 0, that start a group after the first (core_09.AC99): [2, 4] in 7/8; none in an even meter. */
export function groupPulses(meter: Meter): number[] {
  return groupStarts(meterGroups(meter) ?? [meter.num]).slice(1);
}

/** Where each group starts, in the groups' own notes. */
const groupStarts = (groups: readonly number[]): number[] => groups.map((_, i) => groups.slice(0, i).reduce((a, b) => a + b, 0));

/** "6/8". */
export function meterName(meter: Meter): string {
  return `${meter.num}/${meter.den}`;
}

/** "7/8", or "(3+2+2)/8" where the chart holds its groups (core_09.AC99), or "C|" where it holds a sign, as ABC writes it. */
export const meterText = (meter: Meter): string => METER_SIGNS.find((s) => s.meter.sign === meter.sign)?.abc ?? (meter.groups ? `(${meter.groups.join('+')})/${meter.den}` : meterName(meter));

/** A compound meter: its beat is three of its notes (6/8, 9/8, 12/8, and as well 6/4 and 12/16, core_09.AC123), never 3/8, which counts its three eighths (d332), nor one in uneven groups (2+2+2+3/8). */
export function isCompound(meter: Meter): boolean {
  return meter.groups === undefined && meter.num > 3 && meter.num % 3 === 0;
}

/** Whether a beat is no plain quarter or half that two notes share: a meter in eighths or sixteenths, or one of beats of three (6/4). */
export const hasNoPairs = (meter: Meter): boolean => meter.den > 4 || isCompound(meter);

/** 2/8 and 4/8: their eighths go in pairs (core_09.AC120). */
const inEighthPairs = (meter: Meter): boolean => meter.den === 8 && (meter.num === 2 || meter.num === 4) && meter.groups === undefined;

/**
 * The pulse of a meter in ticks (d332): the beat the click, the count-in, the beat lane and a learning run's pace count. The
 * time signature's own note (a quarter in x/4, a half in 2/2, an eighth in 3/8), or three of them in a compound meter (a
 * dotted quarter in 6/8, 9/8 and 12/8, a dotted half in 6/4, a dotted eighth in 12/16). AX-3 provisional: 3/8, 5/8 and 7/8 count eighths, 2/2, 3/2 and 4/2 halves, 2/8 and 4/8 quarters (so
 * the beat stays the same where they stand among bars of 2/4, core_09.AC120).
 */
export function pulseTicks(meter: Meter, ppq = PPQ): number {
  const note = (ppq * 4) / meter.den;
  return isCompound(meter) ? 3 * note : inEighthPairs(meter) ? 2 * note : note;
}

/** The note a meter counts for a beginner's help on the staff: its own note, an eighth in 6/8 too, but the quarter in 2/8 and 4/8 (core_09.AC120). */
export const helpBeatTicks = (meter: Meter, ppq = PPQ): number => (inEighthPairs(meter) ? ppq : (ppq * 4) / meter.den);

/** The pulses of a whole bar: 4 in 4/4, 2 in 2/2 and 6/8, 3 in 3/8 and 9/8. */
export function pulsesPerBar(meter: Meter, ppq = PPQ): number {
  return Math.max(1, Math.round(ticksPerBar(meter, ppq) / pulseTicks(meter, ppq)));
}

/** One pulse in quarter notes, the metronome's `beatQuarters`: 1 in x/4, 2 in 2/2, 0.5 in 3/8, 1.5 in 6/8, 3 in 6/4, 0.75 in 12/16 (d332). */
export function beatQuarters(meter: Meter, ppq = PPQ): number {
  return pulseTicks(meter, ppq) / ppq;
}

const METER_NOTE: Readonly<Record<number, readonly [string, string]>> = {
  1: ['whole', 'wholes'], 2: ['half', 'halves'], 4: ['beat', 'beats'], 8: ['eighth', 'eighths'], 16: ['sixteenth', 'sixteenths'],
};

/** How many of the time signature's own note `ticks` is: quarters in x/4, eighths in x/8, halves in 2/2 (for authors' messages). */
export function meterNotes(ticks: number, meter: Meter, ppq = PPQ): number {
  return Math.round((ticks / ((ppq * 4) / meter.den)) * 1000) / 1000;
}

/** `ticks` counted in the time signature's own note, for an author: "3 beats" in 4/4, "5 eighths" in 6/8, "1 half" in 2/2. */
export function inMeterNotes(ticks: number, meter: Meter, ppq = PPQ): string {
  const count = meterNotes(ticks, meter, ppq);
  const [one, many] = METER_NOTE[meter.den] ?? ['note', 'notes'];
  return `${count} ${count === 1 ? one : many}`;
}

/**
 * The beam group of a meter in ticks (d332, core_09.AC71): eighths and shorter notes are beamed inside it. The quarter in x/4
 * (6/4 too) and in x/2, where 4/4 and 2/2 join the plain eighths of a half bar (`eighthBeamTicks`), three eighths in x/8 (3/8, 6/8, 9/8, 12/8), three sixteenths in x/16, as printed music beams them, two in 2/8 and 4/8. 5/8 and 7/8 have
 * groups of unlike length instead (`beamStarts`).
 */
export function beamTicks(meter: Meter, ppq = PPQ): number {
  return meter.den >= 8 && meter.num % 3 === 0 ? (ppq * 4 * 3) / meter.den : meter.den <= 4 || inEighthPairs(meter) ? ppq : (ppq * 4) / meter.den;
}

/** The half bar whose four plain eighths share one beam, in ticks (core_09.AC40): in 4/4 and 2/2; undefined where eighths stay in their `beamTicks`. */
export function eighthBeamTicks(meter: Meter, ppq = PPQ): number | undefined {
  return (meter.num === 4 && meter.den === 4) || (meter.num === 2 && meter.den === 2) ? ppq * 2 : undefined;
}

/** Where the beam groups of a bar in uneven eighths start, in ticks (core_09.AC99): 0, 480 and 960 in 7/8; undefined where all are `beamTicks` long. */
export function beamStarts(meter: Meter, ppq = PPQ): number[] | undefined {
  const groups = meter.den >= 8 ? meterGroups(meter) : undefined;
  return groups && groupStarts(groups).map((at) => (at * ppq * 4) / meter.den);
}

/**
 * The length of one whole bar of a piece, from its (first) meter, never from `bars[0]`, which is short when the piece starts
 * with a pick-up (d120, core_09.AC22).
 */
export function fullBarTicks(meterMap: readonly MeterChange[], ppq = PPQ): number {
  const meter = meterMap[0];
  if (!meter) throw new Error('meterMap must not be empty');
  return ticksPerBar(meter, ppq);
}

/** The length of a piece's pick-up in ticks: a first bar shorter than a whole bar, when more bars follow; else 0 (d120, core_09.AC22). */
export function pickupTicks(bars: readonly BarSpan[], meterMap: readonly MeterChange[], ppq = PPQ): number {
  const first = bars[0];
  if (!first || bars.length < 2) return 0;
  const length = first.endTick - first.startTick;
  return length < fullBarTicks(meterMap, ppq) ? length : 0;
}

/**
 * The number a printed score gives a piece's first bar (d120, core_09.AC25): 0 for a pick-up, so the first full bar is 1,
 * else 1. Every bar number shown to people is `printedBar` (`shortBars.ts`), never the chart's 0-based index plus one.
 */
export function firstPrintedBar(chart: { readonly bars: readonly BarSpan[]; readonly meterMap: readonly MeterChange[]; readonly ppq?: number }): 0 | 1 {
  return pickupTicks(chart.bars, chart.meterMap, chart.ppq ?? PPQ) > 0 ? 0 : 1;
}

/** The meter in force at `tick`: the last entry of the meter map at or before it (core_09.AC78). */
export function meterAt(meterMap: readonly MeterChange[], tick: number): MeterChange {
  let found = meterMap[0];
  if (!found) throw new Error('meterMap must not be empty');
  for (const m of meterMap) if (m.tick <= tick) found = m;
  return found;
}

/** Bars (0-based index) for `barCount` bars following a meter map. Meter changes must fall on bar lines. */
export function buildBars(meterMap: readonly MeterChange[], barCount: number, ppq = PPQ): BarSpan[] {
  const bars: BarSpan[] = [];
  let tick = 0;
  let meterIndex = 0;
  for (let index = 0; index < barCount; index++) {
    while (meterIndex + 1 < meterMap.length && meterMap[meterIndex + 1]!.tick <= tick) meterIndex++;
    const meter = meterMap[meterIndex];
    if (!meter) throw new Error('meterMap must not be empty');
    const endTick = tick + ticksPerBar(meter, ppq);
    bars.push({ index, startTick: tick, endTick });
    tick = endTick;
  }
  return bars;
}

/** Index of the bar containing `tick`, or -1 when outside all bars. Binary search; `bars` must be sorted. */
export function barIndexAtTick(bars: readonly BarSpan[], tick: number): number {
  let lo = 0;
  let hi = bars.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const bar = bars[mid]!;
    if (tick < bar.startTick) hi = mid - 1;
    else if (tick >= bar.endTick) lo = mid + 1;
    else return mid;
  }
  return -1;
}

/** Milliseconds from tick 0 to `tick`, following the tempo map (bpm counts quarter notes). */
export function tickToMs(tempoMap: readonly TempoChange[], tick: number, ppq = PPQ): number {
  if (tempoMap.length === 0) throw new Error('tempoMap must not be empty');
  let ms = 0;
  for (let i = 0; i < tempoMap.length; i++) {
    const seg = tempoMap[i]!;
    if (seg.tick >= tick) break;
    const next = tempoMap[i + 1];
    const end = next && next.tick < tick ? next.tick : tick;
    ms += ((end - seg.tick) * MS_PER_MINUTE) / (seg.bpm * ppq);
  }
  return ms;
}

/** Inverse of `tickToMs`, rounded to the nearest tick. */
export function msToTick(tempoMap: readonly TempoChange[], ms: number, ppq = PPQ): number {
  if (tempoMap.length === 0) throw new Error('tempoMap must not be empty');
  let elapsed = 0;
  for (let i = 0; i < tempoMap.length; i++) {
    const seg = tempoMap[i]!;
    const msPerTick = MS_PER_MINUTE / (seg.bpm * ppq);
    const next = tempoMap[i + 1];
    const segMs = next ? (next.tick - seg.tick) * msPerTick : Infinity;
    if (ms - elapsed < segMs) return Math.round(seg.tick + (ms - elapsed) / msPerTick);
    elapsed += segMs;
  }
  throw new Error('unreachable');
}
