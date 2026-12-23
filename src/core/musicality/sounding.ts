/**
 * What sounds when in a chart (core_25 rule 1): its played notes with ties joined, the tune on top and what lies under it, and
 * the pulses it is counted in. Pure.
 */
import type { Chart, ChartNote } from '../chart';
import { tieChain, tieLinks } from '../chart/ties.ts';
import { firstPrintedBar, meterAt, pulseTicks, ticksPerBar } from '../chart/time.ts';
import { melodyOf } from '../phrases/index.ts';

/** A note as heard: tied notes are one, from the first one's start to the last one's end. */
export interface Heard {
  readonly tick: number;
  readonly end: number;
  readonly midi: number;
  readonly bar: number;
  readonly track: string;
  readonly spelling: ChartNote['spelling'];
}

/** A pulse of the meter, with its place in the bar (0 is the first; a pick-up holds the last places of a whole bar). */
export interface Pulse {
  readonly tick: number;
  readonly end: number;
  /** The length of a whole pulse: a pick-up may start inside one. */
  readonly length: number;
  readonly bar: number;
  readonly place: number;
  readonly pulses: number;
}

export interface Sounding {
  /** Every note as heard, by start and then from the top. */
  readonly notes: readonly Heard[];
  /** The tune: the highest note the melody's hand starts at each moment, the other hand's where that one rests a whole bar. */
  readonly tune: readonly Heard[];
  readonly pulses: readonly Pulse[];
}

export { pitchClass } from '../chart/pitch.ts';

/** How long two notes sound together, in ticks: 0 when they do not. */
export const together = (a: Pick<Heard, 'tick' | 'end'>, b: Pick<Heard, 'tick' | 'end'>): number =>
  Math.max(0, Math.min(a.end, b.end) - Math.max(a.tick, b.tick));

/** The last of `items` (in time order, never empty) that starts at or before `tick`; the first when none does. */
export function lastBy<T>(items: readonly T[], tickOf: (item: T) => number, tick: number): T {
  let [low, high] = [0, items.length - 1];
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (tickOf(items[middle]!) <= tick) low = middle;
    else high = middle - 1;
  }
  return items[low]!;
}

export function soundingOf(chart: Chart): Sounding {
  const play = new Set(chart.tracks.filter((t) => t.role === 'play').map((t) => t.id));
  const links = tieLinks(chart, play);
  const notes = chart.notes
    .flatMap((n, i): Heard[] => {
      if (!play.has(n.track) || links.continuations.has(i)) return [];
      const last = chart.notes[tieChain(links, i).at(-1) ?? i]!;
      return [{ tick: n.tick, end: last.tick + last.dur, midi: n.midi, bar: n.bar, track: n.track, spelling: n.spelling }];
    })
    .sort((a, b) => a.tick - b.tick || b.midi - a.midi);
  return { notes, tune: tuneOf(chart, notes), pulses: pulsesOf(chart) };
}

function tuneOf(chart: Chart, notes: readonly Heard[]): Heard[] {
  const melody = melodyOf(chart);
  const inBar = new Map<number, Set<string>>();
  for (const n of notes) for (const b of chart.bars) if (n.tick < b.endTick && n.end > b.startTick) inBar.set(b.index, (inBar.get(b.index) ?? new Set()).add(n.track));
  const top = new Map<number, Heard>();
  for (const n of notes) {
    const leads = n.track === melody || !inBar.get(n.bar)?.has(melody ?? '');
    if (leads && !top.has(n.tick)) top.set(n.tick, n);
  }
  return [...top.values()];
}

function pulsesOf(chart: Chart): Pulse[] {
  return chart.bars.flatMap((bar) => {
    const meter = meterAt(chart.meterMap, bar.startTick);
    const length = pulseTicks(meter, chart.ppq);
    const start = barStart(chart, bar.index);
    const pulses = Math.max(1, Math.ceil((bar.endTick - start) / length));
    return Array.from({ length: pulses }, (_, place) => ({
      tick: Math.max(bar.startTick, start + place * length), end: Math.min(bar.endTick, start + (place + 1) * length), length, bar: bar.index, place, pulses,
    })).filter((p) => p.end > bar.startTick);
  });
}

/** Where a bar's first beat is: an upbeat is counted back from its bar line, as if the bar were whole. */
export function barStart(chart: Chart, index: number): number {
  const bar = chart.bars[index]!;
  return isUpbeat(chart, index) ? bar.endTick - wholeBar(chart, index) : bar.startTick;
}

const wholeBar = (chart: Chart, index: number): number => ticksPerBar(meterAt(chart.meterMap, chart.bars[index]!.startTick), chart.ppq);

/** The pick-up of a piece, or a short bar inside it that makes the short bar before it whole (the upbeat of a new section). */
function isUpbeat(chart: Chart, index: number): boolean {
  if (index === 0) return firstPrintedBar(chart) === 0;
  const [before, bar] = [chart.bars[index - 1]!, chart.bars[index]!];
  const whole = wholeBar(chart, index);
  return bar.endTick - bar.startTick < whole && bar.endTick - before.startTick === whole && !isUpbeat(chart, index - 1);
}
