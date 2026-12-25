/**
 * The harmony of each pulse (core_25 rule 2): the chords that explain best what sounds, found over the whole passage at once
 * (Viterbi), so a chord holds until the notes ask for another; or the chords written with the piece, which stand over them. Pure.
 */
import type { Chart } from '../chart';
import { keyAlters, keyAt, tonicStep } from '../chart/key.ts';
import { spellingToMidi, STEPS } from '../chart/pitch.ts';
import { firstPrintedBar, pulsesPerBar } from '../chart/time.ts';
import { writtenBars } from '../backing/chordNames.ts';
import { chordInKey, type ChordSuffix } from '../backing/degree.ts';
import { coloursOf, type StyleRules } from './styles.ts';
import { pitchClass, together, type Heard, type Pulse, type Sounding } from './sounding.ts';

/** A chord found from the notes; a written one may be a sixth chord too. */
type Found = '' | 'm' | 'dim' | 'aug' | '7' | 'maj7' | 'm7' | 'm7b5' | 'dim7';
export type Quality = Found | '6' | 'm6';
/** The chords looked for, as half steps over the root, and what a rarer one must bring to be chosen. */
const QUALITIES: Readonly<Record<Found, { readonly tones: readonly number[]; readonly cost: number }>> = {
  '': { tones: [0, 4, 7], cost: 0 }, m: { tones: [0, 3, 7], cost: 0 }, dim: { tones: [0, 3, 6], cost: 0.35 }, aug: { tones: [0, 4, 8], cost: 0.6 },
  7: { tones: [0, 4, 7, 10], cost: 0.15 }, maj7: { tones: [0, 4, 7, 11], cost: 0.8 }, m7: { tones: [0, 3, 7, 10], cost: 0.55 },
  m7b5: { tones: [0, 3, 6, 10], cost: 0.6 }, dim7: { tones: [0, 3, 6, 9], cost: 0.4 },
};

export interface Chord {
  readonly root: number;
  readonly quality: Quality;
  readonly tones: readonly number[];
  /** Notes beside its own that the style lets stay (rule 10); none for a chord found from the notes. */
  readonly colours: readonly number[];
  /** Every tone belongs to the key (in the minor, with its raised sixth and seventh). */
  readonly inKey: boolean;
}

export interface Harmony {
  readonly pulse: Pulse;
  /** Null where nothing sounds. */
  readonly chord: Chord | null;
  /** The share of what sounds in this pulse, by length, that the chord holds. */
  readonly fit: number;
  /** From one chord change to the next at least three different pitch classes sound, one or more of them under the tune: the chord is heard, not guessed from the tune alone. */
  readonly heard: boolean;
  /** The chord was written with the piece. */
  readonly given: boolean;
}

/** `AX-3 provisional:` the weights of the chord finder. */
const WEIGHTS = { bass: 1.6, onPulse: 1.25, outUnder: 1.3, outTune: 0.6, rootInBass: 0.35, inKey: 0.3, changeBar: 0.4, changeHalf: 1, changeWeak: 1.7 } as const;

/** The pitch classes at home in the key at `tick`: its scale, and in the minor its raised sixth and seventh. */
export function homeClasses(chart: Chart, tick: number): { own: ReadonlySet<number>; tonic: number; mode: 'major' | 'minor' } {
  const key = keyAt(chart.keyMap, tick);
  const alters = keyAlters(key.fifths);
  const own = new Set(STEPS.map((step) => pitchClass(spellingToMidi({ step, alter: alters[step], octave: 4 }))));
  const step = tonicStep(key.fifths, key.mode);
  const tonic = pitchClass(spellingToMidi({ step, alter: alters[step], octave: 4 }));
  if (key.mode === 'minor') own.add(pitchClass(tonic - 1)).add(pitchClass(tonic - 3));
  return { own, tonic, mode: key.mode };
}

const CHORDS = Array.from({ length: 12 }, (_, root) => root).flatMap((root) =>
  (Object.keys(QUALITIES) as Found[]).map((quality) => ({ root, quality, tones: QUALITIES[quality].tones.map((t) => pitchClass(root + t)), cost: QUALITIES[quality].cost })));

interface Weighed {
  readonly pc: number;
  readonly weight: number;
  readonly tune: boolean;
  readonly bass: boolean;
}

/** The chord of each pulse as written with the piece, or null where nobody wrote any, or not one bar for each whole bar. */
function writtenHarmony(chart: Chart, sounding: Sounding, rules: StyleRules): Harmony[] | null {
  if (chart.chords === undefined || chart.meterMap.length > 1) return null;
  const { fifths, mode } = keyAt(chart.keyMap, 0);
  const meter = chart.meterMap[0]!;
  const bars = writtenBars({ fifths, mode }, chart.chords, pulsesPerBar(meter));
  const first = firstPrintedBar(chart) === 0 ? 1 : 0;
  if (!bars || bars.length !== chart.bars.length - first) return null;
  const tune = new Set(sounding.tune);
  return sounding.pulses.map((pulse) => {
    const { own } = homeClasses(chart, pulse.tick);
    // a pick-up goes with the chord it leads to
    const bar = bars[pulse.bar - first] ?? [bars[0]![0]!];
    const ends = bar.map((_, i) => bar.slice(0, i + 1).reduce((sum, c) => sum + c.beats, 0));
    const { chord } = bar[ends.findIndex((end) => pulse.place < end)] ?? bar.at(-1)!;
    const { tones, suffix } = chordInKey({ fifths, mode }, chord);
    const root = tones[0]!;
    const colours = coloursOf(rules, suffix, (half) => own.has(pitchClass(root + half))).map((half) => pitchClass(root + half));
    const notes = weighed(sounding.notes, tune, pulse);
    const total = notes.reduce((s, n) => s + n.weight, 0);
    const held = notes.reduce((s, n) => s + (tones.includes(n.pc) || colours.includes(n.pc) ? n.weight : 0), 0);
    return { pulse, chord: { root, quality: QUALITY_OF[suffix] ?? (suffix as Quality), tones, colours, inKey: tones.every((t) => own.has(t)) }, fit: total === 0 ? 1 : held / total, heard: true, given: true };
  });
}

const QUALITY_OF: Readonly<Partial<Record<ChordSuffix, Quality>>> = { '+': 'aug' };

export function harmonyOf(chart: Chart, sounding: Sounding, rules: StyleRules): Harmony[] {
  return writtenHarmony(chart, sounding, rules) ?? foundHarmony(chart, sounding);
}

function foundHarmony(chart: Chart, sounding: Sounding): Harmony[] {
  const tune = new Set(sounding.tune);
  const at = sounding.pulses.map((pulse) => ({ pulse, notes: weighed(sounding.notes, tune, pulse), own: homeClasses(chart, pulse.tick).own }));
  const path = bestPath(at.map(({ pulse, notes, own }) => ({ pulse, scores: CHORDS.map((c) => scoreOf(c, notes, own)) })));
  const spans = path.reduce<number[]>((ids, c, i) => [...ids, i > 0 && path[i - 1] === c ? ids[i - 1]! : i], []);
  const heardIn = new Map<number, { all: Set<number>; under: boolean }>();
  at.forEach(({ notes }, i) => {
    const span = heardIn.get(spans[i]!) ?? { all: new Set(), under: false };
    for (const n of notes) span.all.add(n.pc);
    heardIn.set(spans[i]!, { all: span.all, under: span.under || notes.some((n) => !n.tune) });
  });
  const heard = (i: number) => heardIn.get(spans[i]!)!.under && heardIn.get(spans[i]!)!.all.size >= 3;
  return at.map(({ pulse, notes, own }, i) => {
    const total = notes.reduce((s, n) => s + n.weight, 0);
    if (total === 0) return { pulse, chord: null, fit: 1, heard: false, given: false };
    const { root, quality, tones } = CHORDS[path[i]!]!;
    const held = notes.reduce((s, n) => s + (tones.includes(n.pc) ? n.weight : 0), 0);
    return { pulse, chord: { root, quality, tones, colours: [], inKey: tones.every((t) => own.has(t)) }, fit: held / total, heard: heard(i), given: false };
  });
}

function weighed(notes: readonly Heard[], tune: ReadonlySet<Heard>, pulse: Pulse): Weighed[] {
  const here = notes.filter((n) => together(n, pulse) > 0);
  const low = Math.min(...here.map((n) => n.midi));
  return here.map((n) => ({
    pc: pitchClass(n.midi), tune: tune.has(n), bass: n.midi === low && here.length > 1,
    weight: (together(n, pulse) / (pulse.end - pulse.tick)) * (n.tick === pulse.tick ? WEIGHTS.onPulse : 1),
  }));
}

function scoreOf(chord: (typeof CHORDS)[number], notes: readonly Weighed[], own: ReadonlySet<number>): number {
  if (notes.length === 0) return 0;
  let score = -chord.cost + (chord.tones.every((t) => own.has(t)) ? WEIGHTS.inKey : 0);
  for (const n of notes) {
    const weight = n.weight * (n.bass ? WEIGHTS.bass : 1);
    if (chord.tones.includes(n.pc)) score += weight + (n.bass && n.pc === chord.root ? WEIGHTS.rootInBass : 0);
    else score -= weight * (n.tune ? WEIGHTS.outTune : WEIGHTS.outUnder);
  }
  return score;
}

/** The chord of each pulse (its place in `CHORDS`) with the highest sum of scores less what each change costs. */
function bestPath(at: readonly { pulse: Pulse; scores: readonly number[] }[]): number[] {
  let sums = CHORDS.map(() => 0);
  const back: number[][] = [];
  for (const { pulse, scores } of at) {
    const best = sums.indexOf(Math.max(...sums));
    const half = pulse.pulses % 2 === 0 && pulse.place === pulse.pulses / 2;
    const change = pulse.place === 0 ? WEIGHTS.changeBar : half ? WEIGHTS.changeHalf : WEIGHTS.changeWeak;
    const from = sums.map((s, c) => (s >= sums[best]! - change ? c : best));
    back.push(from);
    sums = scores.map((score, c) => score + (from[c] === c ? sums[c]! : sums[best]! - change));
  }
  const path: number[] = [];
  let c = sums.indexOf(Math.max(...sums));
  for (let i = at.length - 1; i >= 0; i--) {
    path.unshift(c);
    c = back[i]![c]!;
  }
  return path;
}

const ROMAN = ['I', 'bII', 'II', 'bIII', 'III', 'IV', '#IV', 'V', 'bVI', 'VI', 'bVII', 'VII'] as const;

/** A chord's degree in the key at `tick`: V7, ii, vii°. */
export function romanOf(chart: Chart, tick: number, chord: Chord): string {
  const { tonic } = homeClasses(chart, tick);
  const degree = ROMAN[pitchClass(chord.root - tonic)]!;
  const small = ['m', 'dim', 'm7', 'm6', 'm7b5', 'dim7'].includes(chord.quality);
  const sign: Readonly<Record<Quality, string>> = { '': '', m: '', dim: '°', aug: '+', 7: '7', maj7: 'maj7', m7: '7', m7b5: 'ø7', dim7: '°7', 6: '6', m6: '6' };
  return (small ? degree.replace(/[IV]+/, (r) => r.toLowerCase()) : degree) + sign[chord.quality];
}
