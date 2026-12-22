/**
 * A round for the singer (ft_1_72 rule 2): four bars of a tune the student knows, too high or too low for the voice, and the same
 * bars moved to where it can sing them. The moved line is what is played; which of its notes the student supplies is the step's.
 * The move is core_19's (`moved`): every interval kept. Pure; the same tune, step and seed give the same round.
 */
import { sliceChart, tieLinks, type Chart, type ChartNote } from '../chart';
import { keyAlters, keyAt } from '../chart/key.ts';
import { diatonicIndex, isBlackKey, pitchClass } from '../chart/pitch.ts';
import { melodyOf, phrasesOf, type BarSpan } from '../phrases/index.ts';
import { Random } from '../random';
import { songChart } from '../song/songChart';
import { homesOf, moved, type Home, type VariationOptions } from '../variation/index.ts';
import type { SingerStep } from './steps.ts';

/** AX-3 provisional: a round's bars, the fewest and most melody notes in them, and the fewest different keys of a tune worth moving. */
export const ROUND_BARS = 4;
const NOTES = { least: 6, most: 32, keys: 3 } as const;
/** AX-3 provisional: how much wider than the tune the voice is where the student finds the start, in semitones: a few starts fit. */
const VOICE_SLACK = 2;
/** The letters under five fingers. */
const FIVE_FINGERS = 4;

/** The keys the voice still reaches today. */
export interface Voice {
  readonly low: number;
  readonly high: number;
}

export interface SingerRound {
  readonly bars: BarSpan;
  /** The four bars as the piece writes them, and moved; the same notes at the same places in both. */
  readonly written: Chart;
  readonly moved: Chart;
  readonly home: Home;
  readonly voice: Voice;
  /** The notes of `moved` the student supplies; the others stand on the line from the start. */
  readonly asked: readonly number[];
}

/** The stretches of `chart` a round can take: a phrase of four bars, or two of two that follow each other, with a melody of single notes. */
export function singerBars(chart: Chart): BarSpan[] {
  const phrases = phrasesOf(chart, chart.id).map((p) => p.bars);
  const long = (b: BarSpan) => b.to - b.from + 1;
  const spans = phrases.flatMap((p, i) => {
    if (long(p) === ROUND_BARS) return [p];
    const next = phrases[i + 1];
    return next && long(p) === ROUND_BARS / 2 && long(next) === ROUND_BARS / 2 && next.from === p.to + 1 ? [{ from: p.from, to: next.to }] : [];
  });
  return spans.filter((span) => {
    const line = melodyIn(sliceChart(chart, span.from, span.to));
    // each note has ended when the next begins
    const single = line.every((n, i) => i === 0 || line[i - 1]!.tick + line[i - 1]!.dur <= n.tick);
    return single && line.length >= NOTES.least && line.length <= NOTES.most && new Set(line.map((n) => n.midi)).size >= NOTES.keys;
  });
}

/** Every round `step` can make of `bars`, each at another home; none where the tune cannot be moved as the step asks. */
export function singerRounds(chart: Chart, bars: BarSpan, step: SingerStep, seed: string, options: VariationOptions = {}): SingerRound[] {
  const four = sliceChart(chart, bars.from, bars.to);
  const written = step.hands === 'melody' ? melodyOnly(four) : four;
  if (step.hands === 'both' && playTracks(written).length < 2) return [];
  if (step.fiveFingers && !underOneHand(written)) return [];
  const phrase = { chart: written, bars: { from: 0, to: ROUND_BARS - 1 } };
  return homesOf(phrase).flatMap((home) => {
    const made = moved(phrase, home, options);
    if (!made.ok) return [];
    const chart = made.phrase.chart;
    if (!servesSigns(written, chart, home, step)) return [];
    const voice = voiceFor(melodyIn(written), melodyIn(chart), step);
    return [{ bars, written, moved: withSignature(chart, written, step), home, voice, asked: askedOf(chart, step, seed) }];
  });
}

/** Whether the new key is one the step names. */
function servesSigns(written: Chart, chart: Chart, home: Home, step: SingerStep): boolean {
  const [least, most] = step.signs;
  // a first step keeps the hand's shape: white keys before, white keys after, whatever signature no note meets
  if (most === 0) return blackKeys(written) === 0 && blackKeys(chart) === 0;
  const signs = Math.abs(home.fifths);
  if (signs < least || signs > most || (least > 0 && signsMet(chart) === 0)) return false;
  return step.signature === 'drawn' || blackKeys(chart) === 1;
}

/** One round of `step` from the tunes, drawn by `seed`; null when none of them can serve it. */
export function singerRound(tunes: readonly { readonly chart: Chart; readonly bars: BarSpan }[], step: SingerStep, seed: string, options: VariationOptions = {}): (SingerRound & { readonly piece: string }) | null {
  const random = new Random(`singer#${seed}`);
  for (const { chart, bars } of random.shuffle(tunes)) {
    const rounds = singerRounds(chart, bars, step, seed, options);
    if (rounds.length > 0) return { ...random.pick(rounds), piece: chart.id };
  }
  return null;
}

/** Both lines as one chart, the written bars and then the moved ones, for a staff of two lines; `asked` in its notes. */
export function singerPage(round: Pick<SingerRound, 'written' | 'moved' | 'asked'>): { readonly chart: Chart; readonly asked: readonly number[]; readonly movedFrom: number } {
  const { written } = round;
  const parts: Readonly<Record<string, Chart>> = { written, moved: round.moved };
  const { fifths, mode } = written.keyMap[0]!;
  const { num, den } = written.meterMap[0]!;
  const song = {
    schemaVersion: 1 as const, id: 'singer', title: written.title, contentVersion: 1, status: 'draft' as const, source: 'singer', license: 'NaN',
    bpm: written.tempoMap[0]!.bpm, key: { fifths, mode }, meter: { num, den: den as 4 },
    nodes: Object.keys(parts).map((id) => ({ id, kind: 'piece' as const, piece: id })),
  };
  const joined = songChart(song, (id) => parts[id])!.chart;
  const movedFrom = written.notes.length;
  return { chart: joined, asked: round.asked.map((i) => i + movedFrom), movedFrom };
}

/** The melody's notes, in time order. */
export function melodyIn(chart: Chart): ChartNote[] {
  const melody = melodyOf(chart);
  return chart.notes.filter((n) => n.track === melody).sort((a, b) => a.tick - b.tick);
}

const playTracks = (chart: Chart) => chart.tracks.filter((t) => t.role === 'play' && chart.notes.some((n) => n.track === t.id));

function melodyOnly(chart: Chart): Chart {
  const melody = melodyOf(chart);
  const keep = <T extends { readonly track: string }>(list: readonly T[]) => list.filter((x) => x.track === melody);
  return {
    ...chart, tracks: chart.tracks.filter((t) => t.id === melody), notes: keep(chart.notes), rests: keep(chart.rests),
    ...(chart.slurs ? { slurs: keep(chart.slurs) } : {}), ...(chart.graces ? { graces: keep(chart.graces) } : {}),
    ...(chart.ornaments ? { ornaments: keep(chart.ornaments) } : {}), ...(chart.tuplets ? { tuplets: keep(chart.tuplets) } : {}),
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
function withSignature(chart: Chart, written: Chart, step: SingerStep): Chart {
  const plain = step.signature === 'heard' || (signsMet(chart) === 0 && written.keyMap[0]!.fifths === 0);
  return plain ? { ...chart, keyMap: [{ ...chart.keyMap[0]!, fifths: 0 }] } : chart;
}

/** The voice that can sing the moved tune and not the written one, which always goes past it on the side it came from. */
function voiceFor(before: readonly ChartNote[], after: readonly ChartNote[], step: SingerStep): Voice {
  const slack = step.start === 'found' ? VOICE_SLACK : 0;
  const midis = after.map((n) => n.midi);
  const up = after[0]!.midi > before[0]!.midi;
  // the room is on the side away from the written tune, so that never fits
  return { low: Math.min(...midis) - (up ? 0 : slack), high: Math.max(...midis) + (up ? slack : 0) };
}

/** The notes of a line the voice does not reach, by index. */
export function outOfVoice(line: readonly { readonly midi: number }[], voice: Voice): number[] {
  return line.flatMap((n, i) => (n.midi < voice.low || n.midi > voice.high ? [i] : []));
}

function askedOf(chart: Chart, step: SingerStep, seed: string): number[] {
  // a note held on by a tie is struck once, at its start
  const { continuations } = tieLinks(chart, new Set(chart.tracks.map((t) => t.id)));
  const all = chart.notes.map((_, i) => i).filter((i) => !continuations.has(i));
  if (step.given === 'none') return all;
  const first = Math.min(...chart.notes.map((n) => n.tick));
  const later = all.filter((i) => chart.notes[i]!.tick > first);
  if (step.given === 'first') return later;
  const random = new Random(`singer-gap#${seed}`);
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
