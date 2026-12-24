import { clefsIn, tickToMs, withClefs, type Chart, type ChartNote } from '../chart';
import { meterAt, pulsesPerBar } from '../chart/time';
import { Random } from '../random';
import { inKey, lineOf } from '../variation';
import { fourBars, melodyAlone, melodyTracks, type Bars } from './fourBars';
import type { MixStep } from './mendProgress';

/**
 * The Mend quest's other damage, "the bars mixed up" (ft_1_68 rule 6): four bars of the piece sound as written and stand on the staff
 * in another order; the student plays them in the order they sounded, and each one played moves to its place. Pure: which rounds a
 * piece can serve, and how the staff lies at each moment. The order that sounded is the one right answer.
 */

/** A stretch of ticks that moves as one: a bar, or half of one. */
interface Span {
  readonly from: number;
  readonly to: number;
}

/** One phrase that can be mixed up: its bars in the piece, and the parts that move, in the order they sound, in the piece's ticks. */
interface Mixable {
  readonly bars: Bars;
  readonly parts: readonly Span[];
}

/** A round as the screen plays it. */
export interface MixRound {
  readonly step: MixStep;
  /** The bars of the piece on the staff. */
  readonly bars: Bars;
  /** Those bars as they sound, the melody's hand alone. */
  readonly written: Chart;
  /** The parts that moved, in the order they sound, in ticks of `written`; they follow each other and are equally long. */
  readonly parts: readonly Span[];
  /** The parts as they lie on the staff at first, by their place in `parts`. */
  readonly lies: readonly number[];
  /** The phrase's own mark, so the next round takes another (`MendProgress.last`). */
  readonly gap: string;
}

/** `AX-3 provisional:` a part with this many notes shorter than this is a run no ear puts in order. */
const RUN = { notes: 8, noteMs: 100 } as const;
/** `AX-3 provisional:` at least this many parts have more than one note. */
const FULL_PARTS = 2;

/** Each chart's phrases, found once: a chart never changes. */
const found = new WeakMap<Chart, Readonly<Record<'bars' | 'halves', readonly Mixable[]>>>();

function mixables(chart: Chart): Readonly<Record<'bars' | 'halves', readonly Mixable[]>> {
  const known = found.get(chart);
  if (known) return known;
  const all: Record<'bars' | 'halves', Mixable[]> = { bars: [], halves: [] };
  for (const { bars, places } of fourBars(chart)) {
    const whole = places.map(({ from, to }) => ({ from: chart.bars[from]!.startTick, to: chart.bars[to]!.endTick }));
    if (!steady(chart, whole[0]!.from, whole.at(-1)!.to)) continue;
    const tracks = melodyTracks(chart, bars);
    if (canMix(chart, bars, tracks, whole)) all.bars.push({ bars, parts: whole });
    // the halves of two bars that follow each other, the other two standing as written; a bar of three beats has none
    if (pulsesPerBar(meterAt(chart.meterMap, whole[0]!.from)) % 2 === 1) continue;
    whole.slice(1).forEach((second, i) => {
      const parts = [whole[i]!, second].flatMap(({ from, to }) => [{ from, to: (from + to) / 2 }, { from: (from + to) / 2, to }]);
      if (canMix(chart, bars, tracks, parts, true)) all.halves.push({ bars, parts });
    });
  }
  // the harder step comes only after the plain one
  const kept = all.bars.length > 0 ? all : { bars: [], halves: [] };
  found.set(chart, kept);
  return kept;
}

/** Whether one meter, key and tempo hold from tick `from` to `to`: a part that moves takes none along. */
function steady(chart: Chart, from: number, to: number): boolean {
  return [chart.meterMap, chart.keyMap, chart.tempoMap].every((map) => !map.some((m: { tick: number }) => m.tick > from && m.tick < to));
}

/**
 * Whether the parts can change places: equally long, each one movable, and none that begins with all the keys of another, so the
 * keys alone tell which is played and the order that sounds is the only right one. At least two are more than one note: four
 * single notes are no bars to put in order.
 */
function canMix(chart: Chart, bars: Bars, tracks: ReadonlySet<string>, parts: readonly Span[], inBar = false): boolean {
  if (new Set(parts.map((p) => p.to - p.from)).size > 1) return false;
  const line = lineOf({ chart, bars }, tracks);
  const all = parts.map((part) => (canMove(chart, line, tracks, part, inBar) ? chart.notes.filter((n) => tracks.has(n.track) && inPart(part, n.tick)) : null));
  if (all.filter((notes) => new Set(notes?.map((n) => n.tick)).size > 1).length < FULL_PARTS) return false;
  const keys = all.map((notes) => notes && keysOf(notes));
  return keys.every((own, i) => own !== null && keys.every((o, j) => i === j || !o?.startsWith(own)));
}

const inPart = ({ from, to }: Span, tick: number) => tick >= from && tick < to;

/**
 * Whether one part can stand elsewhere: it has a note to play, a single one first, nothing in it lasts over its ends, and the ear
 * can follow it. `inBar`: a part of a bar also keeps the key's own notes and begins with one, so no sharp reaches into a part it
 * does not belong to.
 */
function canMove(chart: Chart, line: ReturnType<typeof lineOf>, tracks: ReadonlySet<string>, part: Span, inBar: boolean): boolean {
  const inside = (tick: number) => inPart(part, tick);
  const its = chart.notes.filter((n) => tracks.has(n.track)), mine = its.filter((n) => inside(n.tick));
  const over = its.some((n) => (n.tick < part.from && n.tick + n.dur > part.from) || (inside(n.tick) && (n.tick + n.dur > part.to || (n.tieNext && n.tick + n.dur === part.to))));
  const restOver = chart.rests.some((r) => tracks.has(r.track) && inside(r.tick) && r.tick + r.dur > part.to);
  const tupletOver = (chart.tuplets ?? []).some((t) => tracks.has(t.track) && inside(t.startTick) !== inside(t.endTick));
  const first = line.find(({ note }) => inside(note.tick));
  if (over || restOver || tupletOver || !first?.single) return false;
  const late = first.note.tick !== part.from;
  // one key after a rest is an accompaniment, not a tune
  if (late && new Set(mine.map((n) => n.midi)).size === 1 && mine.length > 1) return false;
  const run = line.filter(({ note }) => inside(note.tick) && tickToMs(chart.tempoMap, note.tick + note.dur, chart.ppq) - tickToMs(chart.tempoMap, note.tick, chart.ppq) < RUN.noteMs);
  return run.length < RUN.notes && (!inBar || (!late && mine.every((n) => inKey(chart, n))));
}

/** The keys of a part in the order they are played, each onset closed, so `startsWith` compares whole onsets. */
const keysOf = (notes: readonly ChartNote[]) => [...notes].sort((a, b) => a.tick - b.tick || a.midi - b.midi).map((n, i, all) => `${n.midi}${all[i + 1]?.tick === n.tick ? '+' : ' '}`).join('');

const kindOf = (step: MixStep) => (step === 'halves' ? 'halves' : 'bars');
const markOf = ({ parts }: Mixable) => `mix@${parts[0]!.from}-${parts.at(-1)!.to}`;

/** How many different rounds `step` has on `chart`: each phrase can lie in many orders, so one phrase is enough for a step. */
export function mixCount(chart: Chart, step: MixStep): number {
  return mixables(chart)[kindOf(step)].length;
}

/** A round of `step` on `chart`, the same for the same seed; never the phrase of the round before (`last`) while there is another. */
export function mixRound(chart: Chart, step: MixStep, seed: string, last?: string): MixRound | null {
  const all = mixables(chart)[kindOf(step)];
  const others = all.filter((m) => markOf(m) !== last);
  const open = others.length > 0 ? others : all;
  if (open.length === 0) return null;
  const random = new Random(`mix-round#${chart.id}#${step}#${seed}`);
  const { bars, parts } = random.pick(open);
  const start = chart.bars[bars.from]!.startTick;
  return {
    step, bars, written: melodyAlone(chart, bars),
    parts: parts.map(({ from, to }) => ({ from: from - start, to: to - start })), lies: mixUp(parts.length, random), gap: markOf({ bars, parts }),
  };
}

/** An order in which no part lies where it belongs, drawn evenly among them. */
function mixUp(n: number, random: Random): number[] {
  const own = Array.from({ length: n }, (_, i) => i);
  for (;;) {
    const lies = random.shuffle([...own]);
    if (lies.every((part, place) => part !== place)) return lies;
  }
}

/** How the parts lie once the first `placed` were played: those in their places, the rest after them as they lay. */
export function liesNow({ lies }: Pick<MixRound, 'lies'>, placed: number): number[] {
  return [...Array.from({ length: placed }, (_, i) => i), ...lies.filter((part) => part >= placed)];
}

/** `written` with its parts lying in the order `lies`: every note keeps its index, so the judge and the staff agree on it. */
export function mixedChart(written: Chart, parts: readonly Span[], lies: readonly number[]): Chart {
  const length = parts[0]!.to - parts[0]!.from, start = parts[0]!.from;
  const moved = (tick: number) => {
    const part = parts.findIndex((p) => tick >= p.from && tick < p.to);
    return part < 0 ? tick : tick + start + lies.indexOf(part) * length - parts[part]!.from;
  };
  const barAt = (tick: number) => written.bars.findIndex((b) => tick >= b.startTick && tick < b.endTick);
  const at = <T extends { tick: number }>(list: readonly T[]) => list.map((n) => ({ ...n, tick: moved(n.tick) }));
  const inBar = <T extends { tick: number; bar: number }>(list: readonly T[]) => at(list).map((n) => ({ ...n, bar: barAt(n.tick) }));
  const spans = <T extends { startTick: number; endTick: number }>(list: readonly T[]) => list
    .map((s) => ({ ...s, startTick: moved(s.startTick), endTick: moved(s.endTick) }));
  return {
    ...written, notes: inBar(written.notes), rests: inBar(written.rests),
    // a slur from one part into another would point the way
    ...(written.slurs ? { slurs: spans(written.slurs.filter((s) => partAt(parts, s.startTick) === partAt(parts, s.endTick))) } : {}),
    ...(written.tuplets ? { tuplets: spans(written.tuplets) } : {}),
    ...(written.graces ? { graces: at(written.graces) } : {}), ...(written.ornaments ? { ornaments: at(written.ornaments) } : {}),
    // each part keeps the clefs it is written in (core_09.AC90)
    ...(written.clefChanges ? { clefChanges: undefined, ...mixedClefs(written, parts, moved) } : {}),
    // a hairpin from one part into another would point the way too; its end is moved with its last tick
    ...(written.directions ? { directions: written.directions.filter((d) => partAt(parts, d.startTick) === partAt(parts, lastTick(d))).map((d) => ({ ...d, startTick: moved(d.startTick), endTick: moved(lastTick(d)) + d.endTick - lastTick(d) })) } : {}),
  };
}

/** The clefs of the bars with their parts moved: what is before the parts, each part where it lies, and what is after them. */
function mixedClefs(written: Chart, parts: readonly Span[], moved: (tick: number) => number): Pick<Chart, 'tracks' | 'clefChanges'> {
  const end = written.bars.at(-1)!.endTick, first = parts[0]!.from, last = parts.at(-1)!.to;
  return withClefs(written.tracks, [{ from: 0, to: first }, ...parts, { from: last, to: end }]
    .flatMap(({ from, to }) => (to > from ? clefsIn(written, from, to, moved(from) - from) : [])));
}

/** The last tick a direction is over: a word's own. */
const lastTick = (d: { startTick: number; endTick: number }) => Math.max(d.startTick, d.endTick - 1);

const partAt = (parts: readonly Span[], tick: number) => parts.findIndex((p) => tick >= p.from && tick < p.to);

/** The part a note of `written` is in, by its place in `parts`; -1 outside them. */
export function partOf({ written, parts }: Pick<MixRound, 'written' | 'parts'>, note: number): number {
  return partAt(parts, written.notes[note]!.tick);
}

/** When part `n` has sounded to its end, in ms from the start of the round. */
export function partHeardMs({ written, parts }: Pick<MixRound, 'written' | 'parts'>, n: number): number {
  return tickToMs(written.tempoMap, parts[n]!.to, written.ppq);
}

/**
 * The part a wrong key belongs to, when the student plays another part than the one asked: what was played of part `asked` (the
 * onsets before `note`) and then `midi` is how it goes on. None when no loose part goes so: a slip of the finger, not of the order.
 */
export function partPlayed({ written, parts }: Pick<MixRound, 'written' | 'parts'>, asked: number, note: number, midi: number): number | null {
  const onsets = (part: Span) => {
    const its = written.notes.filter((n) => n.tick >= part.from && n.tick < part.to);
    return [...new Set(its.map((n) => n.tick))].sort((a, b) => a - b).map((tick) => its.filter((n) => n.tick === tick).map((n) => n.midi).sort((a, b) => a - b));
  };
  const own = onsets(parts[asked]!), at = written.notes[note]!.tick;
  const done = new Set(written.notes.filter((n) => n.tick >= parts[asked]!.from && n.tick < at).map((n) => n.tick)).size;
  const other = parts.findIndex((part, i) => {
    if (i <= asked) return false;
    const its = onsets(part);
    return its[done]?.includes(midi) === true && own.slice(0, done).every((keys, k) => keys.join() === its[k]!.join());
  });
  return other < 0 ? null : other;
}
