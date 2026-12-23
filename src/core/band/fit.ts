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

interface Sounding { readonly from: number; readonly to: number; readonly midi: number }

/** The notes as they sound: a note tied to the next one is held on. */
function sounding(chart: Chart): Sounding[] {
  const { continuations } = tieLinks(chart, new Set(chart.tracks.map((t) => t.id)));
  const held = (note: ChartNote): number => {
    const next = note.tieNext ? chart.notes.find((n) => n.midi === note.midi && n.tick === note.tick + note.dur) : undefined;
    return note.tick + note.dur + (next ? held(next) - next.tick : 0);
  };
  return chart.notes.filter((_, i) => !continuations.has(i)).map((n) => ({ from: n.tick, to: held(n), midi: n.midi }));
}

interface Span { readonly chord: KeyedChord; readonly from: number; readonly to: number }

/** The written chords on the chart's ticks; null when they cannot be read or are not one entry a whole bar. */
function chordSpans(chart: Chart, chords: string): Span[] | null {
  const meter = meterAt(chart.meterMap, 0), key = chart.keyMap[0]!, beat = pulseTicks(meter);
  const bars = writtenBars(key, chords, pulsesPerBar(meter));
  const pickup = chart.bars[0]!.endTick - chart.bars[0]!.startTick < beat * pulsesPerBar(meter) ? 1 : 0;
  if (!bars || bars.length !== chart.bars.length - pickup) return null;
  return bars.flatMap((bar, i) => {
    let at = chart.bars[i + pickup]!.startTick;
    return bar.map(({ chord, beats }) => ({ chord: chordInKey(key, chord), from: at, to: (at += beats * beat) }));
  });
}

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
  PARTS.forEach((one, i) => PARTS.slice(i + 1).forEach((other) => {
    if (jobOf(one) !== jobOf(other)) problems.push(...clashes(one, other, heard.get(one)!, heard.get(other)!, { spans, beat, chart: first }));
  }));
  return problems;
}

function clashes(one: PartId, other: PartId, high: readonly Sounding[], low: readonly Sounding[], { spans, beat, chart }: { spans: readonly Span[]; beat: number; chart: Chart }): string[] {
  return high.flatMap((a) => low.flatMap((b) => {
    const from = Math.max(a.from, b.from), shared = Math.min(a.to, b.to) - from;
    if (shared <= 0) return [];
    const where = `${one} and ${other} bar ${barOf(chart, from)}`, tones = spans.find((s) => from >= s.from && from < s.to)?.chord.tones ?? [];
    // a passing note between two beats may rub; one on a beat, or one that stays, may only where the chord itself does
    const heard = from % beat === 0 || shared >= beat;
    const found: string[] = [];
    if (heard && rubs(a.midi, b.midi) && !(tones.includes(pitchClass(a.midi)) && tones.includes(pitchClass(b.midi)))) found.push(`${where}: ${a.midi} rubs against ${b.midi}`);
    if (jobOf(other) === 'bass' && jobOf(one) === 'chords' && b.midi > a.midi) found.push(`${where}: the bass ${b.midi} lies over the chord's ${a.midi}`);
    return found;
  }));
}
