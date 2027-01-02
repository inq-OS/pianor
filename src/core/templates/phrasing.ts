/**
 * Phrasing and loudness of a made tune (core_21 rule 44): a slur over every two bars, lifted where a finger must lift, and
 * a swell to the highest note and away from it. Signs change what is seen and heard, never what the judge awaits. Pure.
 */
import type { Chart } from '../chart';

/** One note of a tune as it sounds: the top of its onset, ties joined. `last` is where its last written note starts. */
export interface LineNote {
  readonly tick: number;
  readonly dur: number;
  readonly midi: number;
  readonly bar: number;
  readonly last: number;
}

/** The tune of one track's first voice: the top note of each onset, a tied note one with what it is tied to. */
export function lineOf(chart: Pick<Chart, 'notes'>, track: string): LineNote[] {
  const tops = new Map<number, Chart['notes'][number]>();
  for (const n of chart.notes) if (n.track === track && n.voice === 1 && n.midi > (tops.get(n.tick)?.midi ?? -1)) tops.set(n.tick, n);
  const line: (LineNote & { tied: boolean })[] = [];
  for (const n of [...tops.values()].sort((a, b) => a.tick - b.tick)) {
    const before = line.at(-1);
    const tied = n.tieNext === true;
    if (before?.tied && before.midi === n.midi && before.tick + before.dur === n.tick) line[line.length - 1] = { ...before, dur: before.dur + n.dur, last: n.tick, tied };
    else line.push({ tick: n.tick, dur: n.dur, midi: n.midi, bar: n.bar, last: n.tick, tied });
  }
  return line.map(({ tick, dur, midi, bar, last }) => ({ tick, dur, midi, bar, last }));
}

type Slur = NonNullable<Chart['slurs']>[number];
type Direction = NonNullable<Chart['directions']>[number];

/** The bars under one slur, as the old books' short tunes have it. */
export const SLUR_BARS = 2;

/** The line cut where a slur ends: every `SLUR_BARS` bars, at a rest, and before a note struck again. */
export function slurGroups(line: readonly LineNote[]): LineNote[][] {
  const groups: LineNote[][] = [];
  for (const n of line) {
    const group = groups.at(-1);
    const before = group?.at(-1);
    const on = before && before.midi !== n.midi && before.tick + before.dur === n.tick && Math.floor(before.bar / SLUR_BARS) === Math.floor(n.bar / SLUR_BARS);
    if (on) group!.push(n);
    else groups.push([n]);
  }
  return groups;
}

/** `AX-3 provisional:` a tune swells over a climb or a fall of this many half steps or more, */
export const SWELL_LEAST = 5;
/** over this many notes or more, the highest one counted, */
export const SWELL_NOTES = 3;
/** and over no more bars than this: nine in ten wedges of the old books are this long or shorter. */
export const SWELL_LONGEST = 1.5;

/** The swell to a tune's highest note and away from it, inside the slur that holds it, as far as the line goes one way. */
export function swellsOf(groups: readonly (readonly LineNote[])[], barTicks: number, track: string): Direction[] {
  const highest = Math.max(...groups.flat().map((n) => n.midi));
  const group = groups.find((g) => g.some((n) => n.midi === highest));
  if (!group) return [];
  const peak = group.findIndex((n) => n.midi === highest);
  const top = group[peak]!;
  const longest = barTicks * SWELL_LONGEST;
  const endOf = (n: LineNote) => n.tick + n.dur;
  let first = peak;
  while (first > 0 && group[first - 1]!.midi < group[first]!.midi && top.tick - group[first - 1]!.tick <= longest) first--;
  let end = peak;
  while (end + 1 < group.length && group[end + 1]!.midi < group[end]!.midi && endOf(group[end + 1]!) - top.tick <= longest) end++;
  const climbs = peak - first + 1 >= SWELL_NOTES && highest - group[first]!.midi >= SWELL_LEAST;
  const falls = end - peak + 1 >= SWELL_NOTES && highest - group[end]!.midi >= SWELL_LEAST;
  return [
    // a wedge that stops short of the highest note leads nowhere: alone it takes the note in
    ...(climbs ? [{ track, kind: 'crescendo' as const, startTick: group[first]!.tick, endTick: falls ? top.tick : endOf(top) }] : []),
    ...(falls ? [{ track, kind: 'diminuendo' as const, startTick: top.tick, endTick: endOf(group[end]!) }] : []),
  ];
}

/** A made pair's chart with its tune's signs; the tune is the right hand's, or the one hand's; where the hands take turns, bar by bar, it goes over to the other. */
export function withSigns(chart: Chart): Chart {
  const tracks = chart.tracks.filter((t) => t.role === 'play');
  const plays = (track: string, bar: number) => chart.notes.some((n) => n.track === track && n.bar === bar);
  const main = tracks.find((t) => t.hand === 'RH') ?? tracks[0];
  if (!main) return chart;
  // a hand that plays under the tune in any bar only accompanies, also where the tune rests
  const byTurns = chart.bars.every((b) => tracks.filter((t) => plays(t.id, b.index)).length <= 1);
  const carrier = chart.bars.map((b) => (!byTurns || plays(main.id, b.index) ? main.id : tracks.find((t) => t !== main && plays(t.id, b.index))?.id ?? main.id));
  const barTicks = chart.bars[0]!.endTick - chart.bars[0]!.startTick;
  const lines = tracks.map((t) => ({ track: t.id, groups: slurGroups(lineOf(chart, t.id).filter((n) => carrier[n.bar] === t.id)) })).filter((l) => l.groups.length > 0);
  const slurs = lines.flatMap(({ track, groups }) => groups.filter((g) => g.length > 1).map((g): Slur => ({ track, voice: 1, startTick: g[0]!.tick, endTick: g.at(-1)!.last })));
  const swells = lines.slice(0, 1).flatMap(({ track, groups }) => swellsOf(groups, barTicks, track));
  return { ...chart, ...(slurs.length > 0 ? { slurs } : {}), ...(swells.length > 0 ? { directions: [...(chart.directions ?? []), ...swells] } : {}) };
}
