/**
 * The shape of a bar in one hand (core_21 rule 2): its rhythm (the lengths of its notes and rests, a chord one length) and
 * its figure (each note in steps of the scale from the first, counted in letters so a key or an accidental keeps the shape).
 * The names are the shapes themselves, so one shape has one name wherever it is read.
 */
import type { Chart } from '../chart';
import { pulseTicks } from '../chart/time.ts';

export interface Length {
  readonly ticks: number;
  readonly rest: boolean;
  /** Tied to the next length (core_21 rule 16). */
  readonly tie?: true | undefined;
}

export interface BarShape {
  /** The hand (the track's id where it has none) and the bar as written, 1 the first bar of the chart. */
  readonly hand: string;
  readonly bar: number;
  readonly lengths: readonly Length[];
  readonly cell: string;
  /** Null for a bar with a chord or with fewer than two notes. */
  readonly steps: readonly number[] | null;
  readonly figure: string | null;
}

const VALUES: Readonly<Record<number, string>> = { 1920: 'w', 1440: 'h.', 960: 'h', 720: 'q.', 480: 'q', 360: 'e.', 240: 'e', 180: 's.', 120: 's' };

/** A cell's name: its meter, then each length by its note value (`h.` a dotted half), a rest with `r` after it, a tie with `t`. */
export function cellIdOf(meter: { num: number; den: number }, lengths: readonly Length[]): string {
  return [`${meter.num}-${meter.den}`, ...lengths.map((l) => `${VALUES[l.ticks] ?? `t${l.ticks}`}${l.rest ? 'r' : ''}${l.tie ? 't' : ''}`)].join('-');
}

/** A figure's name: each step after the first, `u2` two steps up, `d1` one down, `0` the same letter again. */
export function figureIdOf(steps: readonly number[]): string {
  return ['fig', ...steps.slice(1).map((s) => (s > 0 ? `u${s}` : s < 0 ? `d${-s}` : '0'))].join('-');
}

/**
 * A style figure's name (ft_1_58): its letters as a figure's, its anchor, then each note's semitones from the anchor
 * (`n` where the scale gives the note, `m` before a fall): `sty-u2-u4-u5-a0-0-3-7-9` is the minor-sixth arpeggio.
 */
export function styleFigureIdOf(steps: readonly number[], anchor: number, semitones: readonly (number | null)[]): string {
  const letters = figureIdOf(steps).slice('fig-'.length);
  return ['sty', letters, `a${anchor}`, ...semitones.map((x) => (x === null ? 'n' : x < 0 ? `m${-x}` : String(x)))].join('-');
}

const LETTERS = 'CDEFGAB';
const stepIndex = (spelling: { step: string; octave: number }) => spelling.octave * 7 + LETTERS.indexOf(spelling.step);

/** Every bar of every play track that has a note or a rest in it, voice 1 only, in track then bar order. */
export function barShapes(chart: Chart): BarShape[] {
  const shapes: BarShape[] = [];
  const meterAt = (tick: number) => chart.meterMap.filter((m) => m.tick <= tick).at(-1) ?? chart.meterMap[0]!;
  for (const track of chart.tracks.filter((t) => t.role === 'play')) {
    chart.bars.forEach((bar, index) => {
      const onsets = new Map<number, { ticks: number; rest: boolean; notes: Chart['notes'] }>();
      for (const n of chart.notes) {
        if (n.track !== track.id || n.voice !== 1 || n.bar !== index) continue;
        const at = onsets.get(n.tick);
        if (at) { at.notes.push(n); at.ticks = Math.max(at.ticks, n.dur); } else onsets.set(n.tick, { ticks: n.dur, rest: false, notes: [n] });
      }
      for (const r of chart.rests) if (r.track === track.id && r.voice === 1 && r.bar === index && !onsets.has(r.tick)) onsets.set(r.tick, { ticks: r.dur, rest: true, notes: [] });
      if (onsets.size === 0) return;
      const events = [...onsets.entries()].sort((a, b) => a[0] - b[0]).map(([, e]) => e);
      const lengths = events.map((e) => ({ ticks: e.ticks, rest: e.rest }));
      const sounding = events.filter((e) => !e.rest);
      const single = sounding.length >= 2 && sounding.every((e) => e.notes.length === 1);
      const steps = single ? sounding.map((e) => stepIndex(e.notes[0]!.spelling) - stepIndex(sounding[0]!.notes[0]!.spelling)) : null;
      const meter = meterAt(bar.startTick);
      shapes.push({ hand: track.hand ?? track.id, bar: index + 1, lengths, cell: cellIdOf(meter, lengths), steps, figure: steps ? figureIdOf(steps) : null });
    });
  }
  return shapes;
}

export interface BeatShape {
  readonly hand: string;
  /** The bar as written (1 the first bar of the chart) and the beat of the meter in it (1 the first). */
  readonly bar: number;
  readonly beat: number;
  readonly steps: readonly number[];
  readonly figure: string;
}

/**
 * Figures shorter than a bar (core_21 rule 7): each beat of the meter (a dotted quarter in 6/8) that holds two notes or
 * more, one at a time with no rest between them, read as steps of the scale from its first note. Voice 1 of each play track.
 */
export function beatShapes(chart: Chart): BeatShape[] {
  const shapes: BeatShape[] = [];
  const meterAt = (tick: number) => chart.meterMap.filter((m) => m.tick <= tick).at(-1) ?? chart.meterMap[0]!;
  for (const track of chart.tracks.filter((t) => t.role === 'play')) {
    chart.bars.forEach((bar, index) => {
      const pulse = pulseTicks(meterAt(bar.startTick), chart.ppq);
      const notes = chart.notes.filter((n) => n.track === track.id && n.voice === 1 && n.bar === index);
      const rests = chart.rests.filter((r) => r.track === track.id && r.voice === 1 && r.bar === index);
      for (let beat = 0, start = bar.startTick; start < bar.endTick; beat++, start += pulse) {
        const inBeat = notes.filter((n) => n.tick >= start && n.tick < start + pulse).sort((a, b) => a.tick - b.tick);
        const onsets = new Set(inBeat.map((n) => n.tick));
        if (onsets.size < 2 || onsets.size !== inBeat.length) continue;
        const first = inBeat[0]!.tick;
        const last = inBeat.at(-1)!.tick;
        if (rests.some((r) => r.tick > first && r.tick < last)) continue;
        const steps = inBeat.map((n) => stepIndex(n.spelling) - stepIndex(inBeat[0]!.spelling));
        shapes.push({ hand: track.hand ?? track.id, bar: index + 1, beat: beat + 1, steps, figure: figureIdOf(steps) });
      }
    });
  }
  return shapes;
}
