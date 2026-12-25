/**
 * A round of transposing (ft_1_72 rule 2): four bars of a tune the student knows, too high or too low for the keys it may use, and the same
 * bars moved within them. The moved line is what is played; which of its notes the student supplies is the step's.
 * The move is core_19's (`moved`): every interval kept. Pure; the same tune, step and seed give the same round.
 */
import { chartWithoutSymbols, sliceChart, tieLinks, type Chart, type ChartNote } from '../chart';
import { keyAlters, keyAt } from '../chart/key.ts';
import { diatonicIndex, isBlackKey, pitchClass } from '../chart/pitch.ts';
import { melodyOf, phrasesOf, type BarSpan } from '../phrases/index.ts';
import { Random } from '../random';
import { songChart } from '../song/songChart';
import { homesOf, moved, type Home, type VariationOptions } from '../variation/index.ts';
import type { TransposeStep } from './steps.ts';

/** AX-3 provisional: a round's bars, the fewest and most melody notes in them, and the fewest different keys of a tune worth moving. */
export const ROUND_BARS = 4;
const NOTES = { least: 6, most: 32, keys: 3 } as const;
/** The most signs the moved line may open with, the old signature's naturals and the new one's own: more leave no room for four bars. */
const MOST_SIGNS = 9;
/** AX-3 provisional: how much wider than the tune the reach is where the student finds one of several starts, in semitones. */
const REACH_SLACK = 2;
/** The letters under five fingers. */
const FIVE_FINGERS = 4;

/** A place the whole tune can be played at: how far it goes, and the four bars there. */
export interface Start {
  readonly home: Home;
  readonly moved: Chart;
}

/** The keys the tune may use now: no note of the moved tune lies outside them. */
export interface Reach {
  readonly low: number;
  readonly high: number;
}

export interface TransposeRound {
  readonly bars: BarSpan;
  /** The four bars as the piece writes them, and moved; the same notes at the same places in both. */
  readonly written: Chart;
  readonly moved: Chart;
  readonly home: Home;
  readonly reach: Reach;
  /** The notes of `moved` the student supplies; the others stand on the line from the start. */
  readonly asked: readonly number[];
  /** Where the student finds the start: every place that brings the whole tune within reach, `home` among them. Empty where the first note is given, and once the start is found. */
  readonly starts: readonly Start[];
}

/** The stretches of `chart` a round can take: a phrase of four bars, or two of two that follow each other, with a melody of single notes and no bars a repeat sign plays twice. */
export function transposeBars(chart: Chart): BarSpan[] {
  const phrases = phrasesOf(chart, chart.id).map((p) => p.bars);
  const long = (b: BarSpan) => b.to - b.from + 1;
  const spans = phrases.flatMap((p, i) => {
    if (long(p) === ROUND_BARS) return [p];
    const next = phrases[i + 1];
    return next && long(p) === ROUND_BARS / 2 && long(next) === ROUND_BARS / 2 && next.from === p.to + 1 ? [{ from: p.from, to: next.to }] : [];
  });
  return spans.filter((span) => {
    const four = sliceChart(chart, span.from, span.to), line = melodyIn(four);
    // each note has ended when the next begins
    const single = line.every((n, i) => i === 0 || line[i - 1]!.tick + line[i - 1]!.dur <= n.tick);
    return single && !four.repeats?.length && line.length >= NOTES.least && line.length <= NOTES.most && new Set(line.map((n) => n.midi)).size >= NOTES.keys;
  });
}

/** Every round `step` can make of `bars`, each at another home; none where the tune cannot be moved as the step asks. */
export function transposeRounds(chart: Chart, bars: BarSpan, step: TransposeStep, seed: string, options: VariationOptions = {}): TransposeRound[] {
  const four = sliceChart(chart, bars.from, bars.to);
  const written = step.hands === 'melody' ? melodyOnly(four) : four;
  if (step.hands === 'both' && !bothHands(written)) return [];
  if (step.fiveFingers && !underOneHand(written)) return [];
  const phrase = { chart: written, bars: { from: 0, to: ROUND_BARS - 1 } };
  const places = homesOf(phrase).flatMap((home) => { const made = moved(phrase, home, options); return made.ok ? [{ home, chart: made.phrase.chart }] : []; });
  return places.flatMap(({ home, chart }) => {
    if (!servesSigns(written, chart, home, step)) return [];
    const melody = melodyIn(written), reach = reachFor(melody, melodyIn(chart), step);
    const fits = step.start === 'found' ? shiftsWithin(melody, reach) : [];
    const starts = fits.flatMap((by) => places.filter((p) => p.home.semitones === by).map((p) => ({ home: p.home, moved: withSignature(p.chart, written, step) })));
    // each key that fits the reach is a right start, so the tune must stand well at every one
    if (starts.length < fits.length) return [];
    const line = withSignature(chart, written, step);
    if ([line, ...starts.map((s) => s.moved)].some((c) => signsAtChange(written, c) > MOST_SIGNS)) return [];
    return [{ bars, written, moved: line, home, reach, asked: askedOf(chart, step, seed), starts }];
  });
}

/** How far the line can be moved, in semitones, to lie whole within `reach`. */
function shiftsWithin(line: readonly ChartNote[], reach: Reach): number[] {
  const midis = line.map((n) => n.midi), least = reach.low - Math.min(...midis), most = reach.high - Math.max(...midis);
  return Array.from({ length: Math.max(0, most - least + 1) }, (_, i) => least + i);
}

/** How many signs stand where the second line's signature replaces the first's: from flats to sharps each old one is cancelled. */
function signsAtChange(from: Chart, to: Chart): number {
  const [old, next] = [from, to].map((c) => c.keyMap[0]!.fifths) as [number, number];
  return old * next < 0 ? Math.abs(old) + Math.abs(next) : Math.abs(next);
}

/** Whether the new key is one the step names. */
function servesSigns(written: Chart, chart: Chart, home: Home, step: TransposeStep): boolean {
  const [least, most] = step.signs;
  // a first step keeps the hand's shape: white keys before, white keys after, whatever signature no note meets
  if (most === 0) return blackKeys(written) === 0 && blackKeys(chart) === 0;
  const signs = Math.abs(home.fifths);
  if (signs < least || signs > most || (least > 0 && signsMet(chart) === 0)) return false;
  return step.signature === 'drawn' || blackKeys(chart) === 1;
}

/** One round of `step` from the tunes, drawn by `seed`; null when none of them can serve it. */
export function transposeRound(tunes: readonly { readonly chart: Chart; readonly bars: BarSpan }[], step: TransposeStep, seed: string, options: VariationOptions = {}): (TransposeRound & { readonly piece: string }) | null {
  const random = new Random(`transpose#${seed}`);
  for (const { chart, bars } of random.shuffle(tunes)) {
    const rounds = transposeRounds(chart, bars, step, seed, options);
    if (rounds.length > 0) return { ...random.pick(rounds), piece: chart.id };
  }
  return null;
}

/** Both lines as one chart, the written bars and then the moved ones, for a staff of two lines; `asked` in its notes. */
export function transposePage(round: Pick<TransposeRound, 'written' | 'moved' | 'asked' | 'starts'>): { readonly chart: Chart; readonly asked: readonly number[]; readonly movedFrom: number } {
  const { written } = round;
  // while several starts are open the line shows the old signature: a new one would name its key
  const parts: Readonly<Record<string, Chart>> = { written, moved: round.starts.length > 1 ? { ...round.moved, keyMap: written.keyMap } : round.moved };
  const { fifths, mode } = written.keyMap[0]!;
  const { num, den } = written.meterMap[0]!;
  const song = {
    schemaVersion: 1 as const, id: 'transpose', title: written.title, contentVersion: 1, status: 'draft' as const, source: 'transpose', license: 'NaN',
    bpm: written.tempoMap[0]!.bpm, key: { fifths, mode }, meter: { num, den: den as 4 },
    nodes: Object.keys(parts).map((id) => ({ id, kind: 'piece' as const, piece: id })),
  };
  const joined = songChart(song, (id) => parts[id])!.chart;
  const movedFrom = written.notes.length;
  // the page asks the notes in a new key: no chord symbols over it, as those of the old line would run on over the new one
  return { chart: chartWithoutSymbols(joined), asked: round.asked.map((i) => i + movedFrom), movedFrom };
}

/** The asked notes that sound first: one, or one of each hand. */
export function firstAsked(round: Pick<TransposeRound, 'moved' | 'asked'>): number[] {
  const { moved: { notes }, asked } = round, first = Math.min(...asked.map((i) => notes[i]!.tick));
  return asked.filter((i) => notes[i]!.tick === first);
}

/**
 * The round moved to where the key `played` starts it, or null where that key brings no place of the whole tune within reach.
 * With both hands either may strike first; a key that could start both is the melody's.
 */
export function startedAt<R extends TransposeRound>(round: R, played: number): R | null {
  const melody = melodyOf(round.written), first = firstAsked(round).sort((a, b) => Number(round.moved.notes[b]!.track === melody) - Number(round.moved.notes[a]!.track === melody));
  for (const i of first) {
    const start = round.starts.find((s) => s.moved.notes[i]!.midi === played);
    if (start) return { ...round, home: start.home, moved: start.moved, starts: [] };
  }
  return null;
}

/** How far and which way the tune was moved, as musicians name it: up a fifth is `{ up: true, interval: 5 }`. An interval of 1 keeps every letter and is a semitone. */
export function movedBy(round: Pick<TransposeRound, 'written' | 'moved'>): { readonly up: boolean; readonly interval: number } {
  const [from, to] = [round.written, round.moved].map((chart) => diatonicIndex(chart.notes[0]!.spelling)) as [number, number];
  return { up: round.moved.notes[0]!.midi > round.written.notes[0]!.midi, interval: Math.abs(to - from) + 1 };
}

/** The melody's notes, in time order. */
export function melodyIn(chart: Chart): ChartNote[] {
  const melody = melodyOf(chart);
  return chart.notes.filter((n) => n.track === melody).sort((a, b) => a.tick - b.tick);
}

/** Two hands play, the melody on the upper staff, where the reach is drawn, and each hand one key at a time, so an empty place is one key. */
export function bothHands(chart: Chart): boolean {
  const played = chart.tracks.filter((t) => t.role === 'play' && chart.notes.some((n) => n.track === t.id));
  const single = new Set(chart.notes.map((n) => `${n.track}@${n.tick}`)).size === chart.notes.length;
  return single && played.length === 2 && played[0]!.id === melodyOf(chart);
}

/** The chart with its melody's hand alone. */
export function melodyOnly(chart: Chart): Chart {
  const melody = melodyOf(chart);
  const keep = <T extends { readonly track: string }>(list: readonly T[]) => list.filter((x) => x.track === melody);
  return {
    ...chart, tracks: chart.tracks.filter((t) => t.id === melody), notes: keep(chart.notes), rests: keep(chart.rests),
    ...(chart.slurs ? { slurs: keep(chart.slurs) } : {}), ...(chart.graces ? { graces: keep(chart.graces) } : {}),
    ...(chart.ornaments ? { ornaments: keep(chart.ornaments) } : {}), ...(chart.tuplets ? { tuplets: keep(chart.tuplets) } : {}),
    ...(chart.directions ? { directions: keep(chart.directions) } : {}), ...(chart.clefChanges ? { clefChanges: keep(chart.clefChanges) } : {}),
  };
}

function underOneHand(chart: Chart): boolean {
  const letters = melodyIn(chart).map((n) => diatonicIndex(n.spelling));
  return Math.max(...letters) - Math.min(...letters) <= FIVE_FINGERS;
}

/** How many different black keys the chart's notes stand on. */
function blackKeys(chart: Chart): number {
  return new Set(chart.notes.filter((n) => isBlackKey(n.midi)).map((n) => pitchClass(n.midi))).size;
}

/** How many letters of the chart's notes its signature alters. */
function signsMet(chart: Chart): number {
  return new Set(chart.notes.filter((n) => keyAlters(keyAt(chart.keyMap, n.tick).fifths)[n.spelling.step] !== 0).map((n) => n.spelling.step)).size;
}

/** The moved line's signature: none where the ear is to find its signs, or where the piece has none and no note would meet the new one. */
function withSignature(chart: Chart, written: Chart, step: TransposeStep): Chart {
  const plain = step.signature === 'heard' || (signsMet(chart) === 0 && written.keyMap[0]!.fifths === 0);
  return plain ? { ...chart, keyMap: [{ ...chart.keyMap[0]!, fifths: 0 }] } : chart;
}

/** The reach that holds the moved tune and not the written one, which always goes past it on the side it came from. */
function reachFor(before: readonly ChartNote[], after: readonly ChartNote[], step: TransposeStep): Reach {
  // a key named by its signature has one start
  const slack = step.start === 'found' && step.signs[0] === 0 ? REACH_SLACK : 0;
  const midis = after.map((n) => n.midi);
  const up = after[0]!.midi > before[0]!.midi;
  // the room is on the side away from the written tune, so that never fits
  return { low: Math.min(...midis) - (up ? 0 : slack), high: Math.max(...midis) + (up ? slack : 0) };
}

/** The notes of a line outside the reach, by index. */
export function outOfReach(line: readonly { readonly midi: number }[], reach: Reach): number[] {
  return line.flatMap((n, i) => (n.midi < reach.low || n.midi > reach.high ? [i] : []));
}

function askedOf(chart: Chart, step: TransposeStep, seed: string): number[] {
  // a note held on by a tie is struck once, at its start
  const { continuations } = tieLinks(chart, new Set(chart.tracks.map((t) => t.id)));
  const all = chart.notes.map((_, i) => i).filter((i) => !continuations.has(i));
  if (step.given === 'none') return all;
  const first = Math.min(...chart.notes.map((n) => n.tick));
  const later = all.filter((i) => chart.notes[i]!.tick > first);
  if (step.given === 'first') return later;
  const random = new Random(`transpose-gap#${seed}`);
  if (step.given === 'all-but-a-note') {
    // a note that moves on from the one before: a key struck again asks nothing
    const line = melodyIn(chart).filter((n) => all.includes(chart.notes.indexOf(n)));
    const moves = line.filter((n, i) => i > 0 && n.midi !== line[i - 1]!.midi);
    return [chart.notes.indexOf(random.pick(moves))];
  }
  const bars = [...new Set(later.map((i) => chart.notes[i]!.bar))].filter((b) => b > 0);
  const bar = random.pick(bars);
  return later.filter((i) => chart.notes[i]!.bar === bar);
}
