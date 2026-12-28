/**
 * Whether the parts of a band's tune fit each other (ft_1_83 rule 3, AC2). Every band is a choice of one part for some of the jobs,
 * and two notes rub or do not whoever else plays, so each two parts of different jobs are held against each other: where no two
 * clash, no band does. Pure.
 */
import { meterAt, pulseTicks, pulsesPerBar, tieLinks, type Chart, type ChartNote } from '../chart/index.ts';
import { pitchClass } from '../chart/pitch.ts';
import { writtenBars } from '../backing/chordNames.ts';
import { chordInKey, type KeyedChord } from '../backing/degree.ts';
import { JOB_PLACE, PARTS, jobOf, type PartId } from './tune.ts';

export type BandParts = Readonly<Record<PartId, Chart>>;

export interface Sounding { readonly from: number; readonly to: number; readonly midi: number }

/** The notes as they sound: a note tied to the next one is held on. */
export function sounding(chart: Chart): Sounding[] {
  const { continuations } = tieLinks(chart, new Set(chart.tracks.map((t) => t.id)));
  const held = (note: ChartNote): number => {
    const next = note.tieNext ? chart.notes.find((n) => n.midi === note.midi && n.tick === note.tick + note.dur) : undefined;
    return note.tick + note.dur + (next ? held(next) - next.tick : 0);
  };
  return chart.notes.filter((_, i) => !continuations.has(i)).map((n) => ({ from: n.tick, to: held(n), midi: n.midi }));
}

export interface Span { readonly chord: KeyedChord; readonly from: number; readonly to: number }

/** The written chords on the chart's ticks; null when they cannot be read or are not one entry a whole bar. */
export function chordSpans(chart: Chart, chords: string): Span[] | null {
  const meter = meterAt(chart.meterMap, 0), key = chart.keyMap[0]!, beat = pulseTicks(meter);
  const bars = writtenBars(key, chords, pulsesPerBar(meter));
  const pickup = chart.bars[0]!.endTick - chart.bars[0]!.startTick < beat * pulsesPerBar(meter) ? 1 : 0;
  if (!bars || bars.length !== chart.bars.length - pickup) return null;
  return bars.flatMap((bar, i) => {
    let at = chart.bars[i + pickup]!.startTick;
    return bar.map(({ chord, beats }) => ({ chord: chordInKey(key, chord), from: at, to: (at += beats * beat) }));
  });
}

/** Beats are counted from the first whole bar: a pick-up may be shorter than one. */
const onBeat = (chart: Chart, tick: number, beat: number): boolean => (tick - chart.bars[0]!.endTick) % beat === 0;
const barOf = (chart: Chart, tick: number): number => chart.bars.findIndex((b) => tick < b.endTick) + 1;
/** A half step apart, in whatever octave. */
const rubs = (a: number, b: number): boolean => pitchClass(a - b) === 1 || pitchClass(b - a) === 1;

/** What keeps the parts of a tune from fitting, one sentence each; none when every band of them sounds right. */
export function bandProblems(parts: BandParts, chords: string): string[] {
  const first = parts.tune, beat = pulseTicks(meterAt(first.meterMap, 0)), problems: string[] = [];
  const spans = chordSpans(first, chords);
  if (!spans) return ['the chords cannot be read, or are not one entry a whole bar'];
  const heard = new Map(PARTS.map((part) => [part, sounding(parts[part])]));
  const end = (chart: Chart) => chart.bars.at(-1)!.endTick;
  for (const part of PARTS) {
    const { low, high } = JOB_PLACE[jobOf(part)], chart = parts[part];
    if (end(chart) !== end(first)) problems.push(`${part} is not as long as the tune`);
    for (const n of heard.get(part)!) {
      const chord = spans.find((s) => n.from >= s.from && n.from < s.to)?.chord;
      if (n.midi < low || n.midi > high) problems.push(`${part} bar ${barOf(chart, n.from)}: ${n.midi} lies outside ${low} to ${high}`);
      // a note a chord begins with, or one held as long as half a bar, is what the ear takes the harmony from
      const leans = spans.some((s) => s.from === n.from) || n.to - n.from > 2 * beat;
      if (chord && leans && !chord.tones.includes(pitchClass(n.midi))) problems.push(`${part} bar ${barOf(chart, n.from)}: ${n.midi} is not of the chord it rests on`);
    }
  }
  const last = spans.at(-1)!.chord;
  for (const part of PARTS) {
    const notes = heard.get(part)!, close = Math.max(...notes.map((n) => n.to)), ending = notes.filter((n) => n.to === close);
    // the last round of a band ends as every round does
    if (ending.some((n) => !last.tones.includes(pitchClass(n.midi)))) problems.push(`${part} ends on a note that is not of the last chord`);
  }
  const whole = pulsesPerBar(meterAt(first.meterMap, 0)) * beat;
  first.bars.forEach((bar, i) => {
    // a pick-up is the tune's alone, and the last bar that completes it a breath
    if (bar.endTick - bar.startTick < whole) return;
    const moves = PARTS.some((part) => part === jobOf(part) && heard.get(part)!.some((n) => n.from > bar.startTick && n.from < bar.endTick));
    if (!moves) problems.push(`bar ${i + 1}: every plain part holds one note, so the band stands still`);
  });
  PARTS.forEach((one, i) => PARTS.slice(i + 1).forEach((other) => {
    if (jobOf(one) !== jobOf(other)) problems.push(...clashes(one, other, heard.get(one)!, heard.get(other)!, { spans, beat, chart: first }));
  }));
  return problems;
}

/** How many beats two parts may go in octaves (or as one) before they are one voice. */
const OCTAVES = 3;

/** The longest row of beats from one bar on which two parts move together in octaves; two parts that only repeat a note are not moving. */
function inOctaves(one: readonly Sounding[], other: readonly Sounding[], beat: number, from: number, end: number): number | null {
  let row: { at: number; pc: number }[] = [];
  for (let at = from; at < end; at += beat) {
    const [a, b] = [one, other].map((part) => part.filter((n) => n.from <= at && n.to > at));
    const same = a!.length === 1 && b!.length === 1 && (a![0]!.from === at || b![0]!.from === at) && pitchClass(a![0]!.midi - b![0]!.midi) === 0;
    row = same ? [...row, { at, pc: pitchClass(a![0]!.midi) }] : [];
    if (row.filter((r, i) => r.pc !== row[i - 1]?.pc).length > OCTAVES) return row[0]!.at;
  }
  return null;
}

function clashes(one: PartId, other: PartId, high: readonly Sounding[], low: readonly Sounding[], { spans, beat, chart }: { spans: readonly Span[]; beat: number; chart: Chart }): string[] {
  // the chords are three voices, which no single one can swallow
  const together = jobOf(one) === 'chords' ? null : inOctaves(high, low, beat, chart.bars[0]!.endTick % beat, chart.bars.at(-1)!.endTick);
  const octaves = together === null ? [] : [`${one} and ${other} bar ${barOf(chart, together)}: they move in octaves, so two parts sound as one`];
  return [...octaves, ...high.flatMap((a) => low.flatMap((b) => {
    const from = Math.max(a.from, b.from), shared = Math.min(a.to, b.to) - from;
    if (shared <= 0) return [];
    const where = `${one} and ${other} bar ${barOf(chart, from)}`, tones = spans.find((s) => from >= s.from && from < s.to)?.chord.tones ?? [];
    // a passing note between two beats may rub; one on a beat, or one that stays, may only where the chord itself does
    const heard = onBeat(chart, from, beat) || shared >= beat;
    const found: string[] = [];
    if (heard && rubs(a.midi, b.midi) && !(tones.includes(pitchClass(a.midi)) && tones.includes(pitchClass(b.midi)))) found.push(`${where}: ${a.midi} rubs against ${b.midi}`);
    if (jobOf(other) === 'bass' && jobOf(one) === 'chords') {
      if (b.midi > a.midi) found.push(`${where}: the bass ${b.midi} lies over the chord's ${a.midi}`);
      // so low, a whole step is mud
      if (heard && a.midi - b.midi === 2) found.push(`${where}: the bass ${b.midi} lies a step under the chord's ${a.midi}`);
    }
    return found;
  }))];
}

/** The notes with a tie only where the next one is still the same key. */
export const untied = (notes: readonly ChartNote[]): ChartNote[] => notes.map((note) => {
  if (!note.tieNext || notes.some((n) => n.midi === note.midi && n.track === note.track && n.tick === note.tick + note.dur)) return note;
  const alone = { ...note };
  delete alone.tieNext;
  return alone;
});
