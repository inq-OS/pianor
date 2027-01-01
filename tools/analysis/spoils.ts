/**
 * Spoiled copies of real music (core_25 rule 7): a passage changed in one known way a listener should hear as wrong, or in a way
 * that leaves it as good as it was. A judge of music is tested on them: it should pass the passage and its harmless copy and
 * catch the spoiled one. Kinds marked `held` are kept out of every board a reviewer is tuned on. Pure.
 */
import { midiToSpelling, pitchClass, type Chart, type ChartNote } from '../../src/core/chart/index.ts';
import { keyAlters, keyAt } from '../../src/core/chart/key.ts';
import { firstPrintedBar, meterAt, pulseTicks } from '../../src/core/chart/time.ts';
import { harmonyUnder, readMusic } from '../../src/core/musicality/index.ts';
import type { Random } from '../../src/core/random.ts';
import { breakLeap, breakMeter, moveInKey } from './boardControls.ts';

export const SPOIL_KINDS = ['clash', 'sign', 'chord', 'end', 'drift', 'leap', 'shuffle', 'late', 'left', 'bars', 'rhythm', 'behind', 'lurch', 'dull'] as const;
export type SpoilKind = (typeof SPOIL_KINDS)[number];
export const HARMLESS_KINDS = ['key', 'passing'] as const;
export type HarmlessKind = (typeof HARMLESS_KINDS)[number];

export const SPOILS: Readonly<Record<SpoilKind, { readonly says: string; readonly grade: 'subtle' | 'gross'; readonly held: boolean }>> = {
  clash: { says: 'one tune note rubs against the left hand and leaps away', grade: 'subtle', held: false },
  sign: { says: 'one tune note a half step off, outside the key', grade: 'subtle', held: false },
  chord: { says: "one bar's left hand from another bar, against the tune", grade: 'subtle', held: false },
  end: { says: 'the last note off the home chord', grade: 'subtle', held: false },
  drift: { says: 'three tune notes a third or a fourth off, in the key', grade: 'subtle', held: false },
  leap: { says: 'one tune note a tenth off', grade: 'gross', held: false },
  shuffle: { says: "the tune's pitches in another order", grade: 'gross', held: false },
  late: { says: 'the tune half a beat late', grade: 'gross', held: false },
  left: { says: 'the left hand a step up', grade: 'gross', held: false },
  bars: { says: 'two bars of the tune change places over the same left hand', grade: 'subtle', held: true },
  rhythm: { says: "two bars' note lengths in the opposite order", grade: 'subtle', held: true },
  behind: { says: 'the left hand a bar behind', grade: 'gross', held: true },
  lurch: { says: 'the second half a half step up', grade: 'gross', held: true },
  dull: { says: "the tune's first bar again in every bar but the last", grade: 'gross', held: true },
};

type Hand = 'RH' | 'LH';
const idsOf = (chart: Chart, hand: Hand) => new Set(chart.tracks.filter((t) => t.role === 'play' && t.hand === hand).map((t) => t.id));
const tuneOf = (chart: Chart) => chart.notes.filter((n) => idsOf(chart, 'RH').has(n.track)).sort((a, b) => a.tick - b.tick || b.midi - a.midi);
const underOf = (chart: Chart) => chart.notes.filter((n) => idsOf(chart, 'LH').has(n.track)).sort((a, b) => a.tick - b.tick);
const fifthsOf = (chart: Chart) => chart.keyMap[0]!.fifths;
const pulseOf = (chart: Chart) => pulseTicks(meterAt(chart.meterMap, 0), chart.ppq);
const tied = (chart: Chart) => chart.notes.some((n) => n.tieNext);
/** Whether a note is tied on or tied into: it cannot change alone. */
const bound = (chart: Chart, n: ChartNote) => n.tieNext === true || chart.notes.some((o) => o.tieNext && o.track === n.track && o.midi === n.midi && o.tick + o.dur === n.tick);

/** The notes a single-note tune plays alone, or null for a tune with chords. */
function line(chart: Chart): ChartNote[] | null {
  const tune = tuneOf(chart);
  return tune.length > 5 && new Set(tune.map((n) => n.tick)).size === tune.length ? tune : null;
}

function replaced(chart: Chart, to: ReadonlyMap<ChartNote, ChartNote>): Chart {
  const notes = chart.notes.map((n) => to.get(n) ?? n).sort((a, b) => a.tick - b.tick || b.midi - a.midi);
  const midis = notes.map((n) => n.midi);
  return { ...chart, notes, range: { low: Math.min(...midis), high: Math.max(...midis) } };
}

const spelled = (n: ChartNote, midi: number, flats: boolean): ChartNote => ({ ...n, midi, spelling: midiToSpelling(midi, flats) });
const far = (a: ChartNote | undefined, midi: number, by: number) => a === undefined || Math.abs(a.midi - midi) > by;
const under = (chart: Chart, n: ChartNote) => underOf(chart).filter((o) => o.tick < n.tick + n.dur && n.tick < o.tick + o.dur);

/** Whether a note is at home in the chord written over it, the colours of `style` with it: putting it there spoils nothing. */
function homeIn(chart: Chart, style: string): (n: ChartNote) => boolean {
  const { harmony } = readMusic(chart, style);
  return (n) => {
    const { given, chord } = harmonyUnder(harmony, { tick: n.tick, end: n.tick + n.dur });
    return given && chord !== null && [...chord.tones, ...chord.colours].includes(pitchClass(n.midi));
  };
}

/** One note of the tune replaced by one of what `choices` offers for it. */
function oneNote(chart: Chart, style: string, random: Random, choices: (n: ChartNote, before: ChartNote | undefined, after: ChartNote | undefined) => ChartNote[]): Chart | null {
  const tune = line(chart);
  if (!tune) return null;
  const [pulse, home] = [pulseOf(chart), homeIn(chart, style)];
  const open = tune.slice(1, -1).flatMap((n, i) => {
    if (bound(chart, n) || n.dur < pulse / 2 || (n.tick - chart.bars[n.bar]!.startTick) % pulse !== 0) return [];
    return choices(n, tune[i], tune[i + 2]).filter((to) => !home(to)).map((to) => [n, to] as const);
  });
  return open.length === 0 ? null : replaced(chart, new Map([random.pick(open)]));
}

function clash(chart: Chart, random: Random, style: string): Chart | null {
  return oneNote(chart, style, random, (n, before, after) => [1, -1, 2, -2].map((s) => moveInKey(n, s, fifthsOf(chart))).filter((to) =>
    n.dur >= pulseOf(chart) && far(before, to.midi, 2) && far(after, to.midi, 2) && under(chart, n).some((o) => [1, 11].includes(pitchClass(to.midi - o.midi)) && Math.min(o.tick + o.dur, n.tick + n.dur) - Math.max(o.tick, n.tick) >= pulseOf(chart) / 2)));
}

function sign(chart: Chart, random: Random, style: string): Chart | null {
  const { fifths } = keyAt(chart.keyMap, 0);
  const own = new Set(Object.entries(keyAlters(fifths)).map(([step, alter]) => pitchClass({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[step]! + alter)));
  return oneNote(chart, style, random, (n, before, after) => [1, -1].map((s) => spelled(n, n.midi + s, s < 0)).filter((to) => !own.has(pitchClass(to.midi)) && !chart.notes.some((o) => Math.abs(o.bar - n.bar) <= 1 && pitchClass(o.midi) === pitchClass(to.midi)) && far(before, to.midi, 1) && far(after, to.midi, 1)));
}

/** The share of the tune's length in a bar that a left hand's pitches hold. */
function agrees(tune: readonly ChartNote[], left: readonly ChartNote[]): number {
  const held = new Set(left.map((n) => pitchClass(n.midi)));
  const all = tune.reduce((s, n) => s + n.dur, 0);
  return all === 0 ? 1 : tune.filter((n) => held.has(pitchClass(n.midi))).reduce((s, n) => s + n.dur, 0) / all;
}

const barOf = (notes: readonly ChartNote[], bar: number) => notes.filter((n) => n.bar === bar);
const lengthOf = (chart: Chart, bar: number) => chart.bars[bar]!.endTick - chart.bars[bar]!.startTick;

/** Bars of one hand put in other places: `order[b]` is the bar heard at bar `b`. Rests go along. */
function reordered(chart: Chart, hand: Hand, order: readonly number[]): Chart | null {
  if (tied(chart) || order.some((from, to) => lengthOf(chart, from) !== lengthOf(chart, to))) return null;
  const ids = idsOf(chart, hand);
  const moved = <T extends { track: string; bar: number; tick: number }>(items: readonly T[]): T[] => [
    ...items.filter((n) => !ids.has(n.track)),
    ...order.flatMap((from, to) => items.filter((n) => ids.has(n.track) && n.bar === from).map((n) => ({ ...n, bar: to, tick: n.tick - chart.bars[from]!.startTick + chart.bars[to]!.startTick }))),
  ].sort((a, b) => a.tick - b.tick);
  return { ...chart, notes: moved(chart.notes), rests: moved(chart.rests), slurs: undefined, tuplets: undefined };
}

function chord(chart: Chart, random: Random): Chart | null {
  const [tune, left] = [tuneOf(chart), underOf(chart)];
  const last = chart.bars.length - 1;
  const open = chart.bars.slice(1, -1).flatMap(({ index: to }) => chart.bars.slice(0, last).flatMap(({ index: from }) => {
    if (barOf(left, from).length === 0 || agrees(barOf(tune, to), barOf(left, to)) < 0.6 || agrees(barOf(tune, to), barOf(left, from)) > 0.25) return [];
    return [chart.bars.map((b) => (b.index === to ? from : b.index))];
  }));
  return open.length === 0 ? null : reordered(chart, 'LH', random.pick(open));
}

function bars(chart: Chart, random: Random): Chart | null {
  const [tune, left] = [tuneOf(chart), underOf(chart)];
  const inner = chart.bars.slice(1, -1).map((b) => b.index);
  const open = inner.flatMap((a) => inner.filter((b) => b > a && agrees(barOf(tune, a), barOf(left, b)) + agrees(barOf(tune, b), barOf(left, a)) < 0.7 && agrees(barOf(tune, a), barOf(left, a)) + agrees(barOf(tune, b), barOf(left, b)) > 1.2).map((b) => chart.bars.map(({ index }) => (index === a ? b : index === b ? a : index))));
  return open.length === 0 ? null : reordered(chart, 'RH', random.pick(open));
}

function behind(chart: Chart): Chart | null {
  const left = underOf(chart);
  if (new Set(left.map((n) => pitchClass(n.midi))).size < 4) return null;
  const moved = reordered(chart, 'LH', chart.bars.map((b) => Math.max(0, b.index - 1)));
  return moved && fits(chart) - fits(moved) >= 0.25 ? moved : null;
}

const fits = (chart: Chart) => chart.bars.reduce((s, b) => s + agrees(barOf(tuneOf(chart), b.index), barOf(underOf(chart), b.index)), 0) / chart.bars.length;

function end(chart: Chart, random: Random, style: string): Chart | null {
  const tune = line(chart);
  const last = tune?.at(-1);
  if (!last || bound(chart, last)) return null;
  const { fifths, mode } = chart.keyMap[0]!;
  const tonic = pitchClass(fifths * 7 + (mode === 'minor' ? 9 : 0));
  if (pitchClass(last.midi) !== tonic) return null;
  const home = homeIn(chart, style);
  const open = [-1, 1, 3, -2].map((s) => moveInKey(last, s, fifths)).filter((to) => !home(to));
  return open.length === 0 ? null : replaced(chart, new Map([[last, random.pick(open)]]));
}

function drift(chart: Chart, random: Random, style: string): Chart | null {
  const tune = line(chart);
  if (!tune || tune.length < 14) return null;
  const inner = tune.slice(2, -2).filter((n) => !bound(chart, n));
  const third = Math.floor(inner.length / 3);
  if (third < 1) return null;
  const home = homeIn(chart, style);
  const open = [0, 1, 2].map((k) => inner.slice(k * third, (k + 1) * third).flatMap((n) => [2, 3, -2, -3].map((s) => [n, moveInKey(n, s, fifthsOf(chart))] as const)).filter(([, to]) => !home(to)));
  return open.some((o) => o.length === 0) ? null : replaced(chart, new Map(open.map((o) => random.pick(o))));
}

function shuffle(chart: Chart, random: Random): Chart | null {
  const tune = line(chart);
  if (!tune || tied(chart)) return null;
  const pitches = [...tune];
  for (let i = pitches.length - 1; i > 0; i--) {
    const j = random.int(0, i);
    [pitches[i], pitches[j]] = [pitches[j]!, pitches[i]!];
  }
  return replaced(chart, new Map(tune.map((n, i) => [n, { ...n, midi: pitches[i]!.midi, spelling: pitches[i]!.spelling }])));
}

const leftUp = (chart: Chart): Chart | null => (underOf(chart).length === 0 ? null : replaced(chart, new Map(underOf(chart).map((n) => [n, moveInKey(n, 1, fifthsOf(chart))]))));

function rhythm(chart: Chart, random: Random): Chart | null {
  const tune = line(chart);
  if (!tune || tied(chart) || chart.tuplets?.length) return null;
  const pulse = pulseOf(chart);
  const open = chart.bars.slice(1, -1).flatMap(({ index, startTick, endTick }) => {
    const here = barOf(tune, index);
    if (here.length < 3 || here[0]!.tick !== startTick || here.reduce((s, n) => s + n.dur, 0) !== endTick - startTick) return [];
    let tick = startTick;
    const turned = [...here].reverse().map((n) => n.dur).map((dur, i) => {
      const n = { ...here[i]!, tick, dur };
      tick += dur;
      return n;
    });
    const struck = (notes: readonly ChartNote[]) => notes.filter((n) => (n.tick - startTick) % pulse === 0).length;
    return struck(turned) < struck(here) || turned[0]!.dur < here[0]!.dur ? [new Map(here.map((n, i) => [n, turned[i]!]))] : [];
  });
  if (open.length < 2) return null;
  const first = random.int(0, open.length - 2);
  return replaced({ ...chart, slurs: undefined, ornaments: undefined, graces: undefined }, new Map([...open[first]!, ...open[first + 1]!]));
}

/** The written chords from bar `from` on moved with the notes. */
function chordsMoved(chart: Chart, from: number, by: number, flats: boolean): Chart {
  if (chart.chords === undefined) return chart;
  const bars = chart.chords.split('|').map((b) => b.trim());
  // one written bar for each whole bar: a pick-up has none
  const whole = from - (firstPrintedBar(chart) === 0 ? 1 : 0);
  let last = '';
  const full = bars.map((b) => (last = b === '%' ? last : b));
  const moved = full.map((b, i) => (i < whole ? b : b.replace(/(^|[\s/])([A-G])([b#]?)/g, (_, gap: string, step: string, sign: string) => {
    const { step: to, alter } = midiToSpelling(60 + pitchClass({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[step]! + (sign === '#' ? 1 : sign === 'b' ? -1 : 0) + by), flats);
    return `${gap}${to}${alter > 0 ? '#' : alter < 0 ? 'b' : ''}`;
  })));
  return { ...chart, chords: moved.join(' | ') };
}

/** Every note from bar `from` on moved by half steps, spelled anew. */
const shifted = (chart: Chart, from: number, by: number): Chart => replaced(chordsMoved(chart, from, by, false), new Map(chart.notes.filter((n) => n.bar >= from).map((n) => [n, spelled(n, n.midi + by, false)])));

function dull(chart: Chart): Chart | null {
  const last = chart.bars.length - 1;
  if (barOf(tuneOf(chart), 0).length < 2) return null;
  const made = reordered(chart, 'RH', chart.bars.map((b) => (b.index === last ? last : 0)));
  // a tune that says its first bar in every bar anyway is not spoiled by it
  const said = (c: Chart) => tuneOf(c).map((n) => `${n.tick}:${n.midi}:${n.dur}`).join();
  return made && said(made) !== said(chart) ? made : null;
}

/** `style` says which notes are at home over written chords. */
export function spoil(kind: SpoilKind, chart: Chart, random: Random, style = 'book'): Chart | null {
  switch (kind) {
    case 'clash': return clash(chart, random, style);
    case 'sign': return sign(chart, random, style);
    case 'chord': return chord(chart, random);
    case 'end': return end(chart, random, style);
    case 'drift': return drift(chart, random, style);
    case 'leap': return line(chart) ? breakLeap(chart, 'RH', random) : null;
    case 'shuffle': return shuffle(chart, random);
    case 'late': return line(chart) ? breakMeter({ ...chart, slurs: undefined, ornaments: undefined, graces: undefined, tuplets: undefined }, 'RH') : null;
    case 'left': return leftUp(chart);
    case 'bars': return bars(chart, random);
    case 'rhythm': return rhythm(chart, random);
    case 'behind': return behind(chart);
    case 'lurch': return tied(chart) ? null : shifted(chart, Math.floor(chart.bars.length / 2), 1);
    case 'dull': return dull(chart);
  }
}

const KEY_STEPS: ReadonlyMap<number, number> = new Map([[2, 2], [-2, -2], [1, 7], [-1, -7]]);

/** A copy as good as its original: in another key, or with a third of the tune filled by a passing note. */
export function harmless(kind: HarmlessKind, chart: Chart, random: Random): Chart | null {
  if (kind === 'key') {
    const open = [...KEY_STEPS].filter(([by, fifths]) => Math.abs(fifthsOf(chart) + fifths) <= 4 && by !== 0);
    if (open.length === 0 || chart.keyMap.length > 1) return null;
    const [by, fifths] = random.pick(open);
    const key = { ...chart.keyMap[0]!, fifths: fifthsOf(chart) + fifths };
    return replaced({ ...chordsMoved(chart, 0, by, key.fifths < 0), keyMap: [key] }, new Map(chart.notes.map((n) => [n, spelled(n, n.midi + by, key.fifths < 0)])));
  }
  const tune = line(chart);
  if (!tune || tied(chart)) return null;
  const open = tune.slice(0, -1).flatMap((n, i) => {
    const next = tune[i + 1]!;
    const step = moveInKey(n, Math.sign(next.midi - n.midi), fifthsOf(chart));
    return [3, 4].includes(Math.abs(next.midi - n.midi)) && n.dur === chart.ppq && next.tick === n.tick + n.dur && Math.abs(next.midi - step.midi) <= 2 ? [{ n, step }] : [];
  });
  if (open.length === 0) return null;
  const { n, step } = random.pick(open);
  const half = n.dur / 2;
  const cut = replaced({ ...chart, slurs: undefined }, new Map([[n, { ...n, dur: half }]]));
  return { ...cut, notes: [...cut.notes, { ...step, tick: n.tick + half, dur: half }].sort((a, b) => a.tick - b.tick || b.midi - a.midi) };
}
