/**
 * A round of turning a tune minor or major (ft_1_76 rule 2): four bars of a tune the student knows in one colour, and the same
 * bars on the same home note in the other, which is what is played. The turn is core_19's `mode`. Pure; the same tune, step and
 * seed give the same round.
 */
import { sliceChart, tieLinks, type Chart } from '../chart';
import { homeStep, keyAlters, modeOf, type ModeName } from '../chart/key.ts';
import { diatonicIndex, isBlackKey, STEPS } from '../chart/pitch.ts';
import type { BarSpan } from '../phrases/index.ts';
import { Random } from '../random';
import { bothHands, melodyOnly, ROUND_BARS, transposePage } from '../transpose/round.ts';
import { noteLabel, type NoteNaming } from '../text/noteName.ts';
import { homesOf, MODE_COLOURS, moved, variation, type VariationOptions } from '../variation/index.ts';
import type { ModeStep } from './steps.ts';

/** AX-3 provisional: the most sharps or flats of the major line where a sign is printed or found by ear, and of either line where the signature tells. */
const SIGNS = { beside: 1, signature: 4 } as const;
const [SIXTH, SEVENTH] = [5, 6];

/** A colour a tune can be turned to: a number of `MODE_COLOURS`, never a yes or no of major and minor, so the other modes can come. */
export type Colour = number;

export interface ModeRound {
  readonly bars: BarSpan;
  /** The four bars in the one colour, and in the colour asked (`to`); the same notes at the same places in both. */
  readonly written: Chart;
  readonly turned: Chart;
  readonly to: Colour;
  /** The mode each line stands in, whatever signature it is printed under. */
  readonly modes: { readonly written: ModeName; readonly turned: ModeName };
  /** The notes the two write differently, and the notes of `turned` the student supplies. */
  readonly changed: readonly number[];
  readonly asked: readonly number[];
}

/** Every round `step` can make of `bars` toward the colour `to`; none where the tune does not turn as the step asks. */
export function modeRounds(chart: Chart, bars: BarSpan, step: ModeStep, to: Colour, seed: string, options: VariationOptions = {}): ModeRound[] {
  const four = sliceChart(chart, bars.from, bars.to);
  if (step.hands === 'both' && !bothHands(four)) return [];
  const own = step.hands === 'both' ? four : melodyOnly(four);
  return placesOf(own, step, options).flatMap((tune) => {
    const inColour = (name: ModeName): Chart | null => {
      if (modeOf(tune.keyMap[0]!) === name) return tune;
      const made = variation({ kind: 'mode', arg: MODE_COLOURS[name] }, { chart: tune, bars: { from: 0, to: ROUND_BARS - 1 } }, seed, options);
      return made.ok ? made.phrase.chart : null;
    };
    const [major, minor] = step.pair.map(inColour);
    if (!major || !minor) return [];
    const changed = major.notes.flatMap((n, i) => (n.midi === minor.notes[i]!.midi ? [] : [i]));
    if (!servesDegrees(minor, major, changed, step) || !servesSigns(minor, major, step)) return [];
    // with no signature of its own the minor stands under the major's, each of its flats by its note
    const grey = step.told === 'signature' ? minor : { ...minor, keyMap: major.keyMap };
    const bright = to === MODE_COLOURS[step.pair[0]], modes = bright ? { written: step.pair[1], turned: step.pair[0] } : { written: step.pair[0], turned: step.pair[1] };
    const [written, turned] = bright ? [grey, major] : [major, grey];
    const asked = askedOf(turned, changed, step, seed);
    return asked.length > 0 ? [{ bars, written, turned, to, modes, changed, asked }] : [];
  });
}

/** One round of `step` from the bars of `chart`, drawn by `seed`; null when none of them serves it. */
export function modeRound(chart: Chart, spans: readonly BarSpan[], step: ModeStep, to: Colour, seed: string, options: VariationOptions = {}): ModeRound | null {
  const random = new Random(`mode#${seed}`);
  for (const bars of random.shuffle(spans)) {
    const rounds = modeRounds(chart, bars, step, to, seed, options);
    if (rounds.length > 0) return random.pick(rounds);
  }
  return null;
}

/** The tune where it is written; for the minor on white keys, wherever it can be moved to stand so. */
function placesOf(tune: Chart, step: ModeStep, options: VariationOptions): Chart[] {
  if (!step.whiteMinor) return [tune];
  const phrase = { chart: tune, bars: { from: 0, to: ROUND_BARS - 1 } };
  const white = tune.keyMap[0]!.mode === 'minor' ? 0 : MODE_COLOURS.minor;
  const elsewhere = homesOf(phrase).filter((h) => h.fifths === white).flatMap((home) => { const made = moved(phrase, home, options); return made.ok ? [made.phrase.chart] : []; });
  return tune.keyMap[0]!.fifths === white ? [tune] : elsewhere;
}

function servesDegrees(minor: Chart, major: Chart, changed: readonly number[], step: ModeStep): boolean {
  const home = STEPS.indexOf(homeStep(major.keyMap[0]!));
  const of = (i: number) => (diatonicIndex(minor.notes[i]!.spelling) - home + 49) % 7;
  const degrees = new Set(changed.map(of)), all = new Set(minor.notes.map((_, i) => of(i)));
  // a seventh that leads home stands as high in the minor
  const leads = all.has(SEVENTH) && !degrees.has(SEVENTH);
  switch (step.degrees) {
    case 'third': return !degrees.has(SIXTH) && !all.has(SEVENTH) && !all.has(SIXTH);
    case 'sixth': return degrees.has(SIXTH) && !all.has(SEVENTH);
    case 'seventh': return leads;
    case 'any': return true;
    // the one note that tells the old mode from the plain one, and no other
    case 'low-seventh': return degrees.has(SEVENTH) && degrees.size === 1;
    case 'high-sixth': return degrees.has(SIXTH) && degrees.size === 1;
  }
}

function servesSigns(minor: Chart, major: Chart, step: ModeStep): boolean {
  const [bright, grey] = [major, minor].map((c) => Math.abs(c.keyMap[0]!.fifths)) as [number, number];
  if (step.told !== 'signature') return bright <= SIGNS.beside;
  // white but for a seventh that leads home
  if (step.whiteMinor) return grey === 0 && new Set(minor.notes.filter((n) => isBlackKey(n.midi)).map((n) => n.midi % 12)).size <= 1;
  return bright <= SIGNS.signature && grey <= SIGNS.signature;
}

function askedOf(turned: Chart, changed: readonly number[], step: ModeStep, seed: string): number[] {
  const { continuations } = tieLinks(turned, new Set(turned.tracks.map((t) => t.id)));
  const struck = (i: number) => !continuations.has(i);
  if (step.missing === 'the-changed') return changed.filter(struck);
  // the first of its bar: a sign holds to the bar line, so a later one would stand without it
  if (step.missing === 'a-changed-note') return [new Random(`mode-gap#${seed}`).pick(changed.filter((i, k) => struck(i) && !changed.slice(0, k).some((j) => turned.notes[j]!.bar === turned.notes[i]!.bar && struck(j))))];
  const first = step.missing === 'all' ? -1 : Math.min(...turned.notes.map((n) => n.tick));
  return turned.notes.flatMap((n, i) => (n.tick > first && struck(i) ? [i] : []));
}

/** The colour a step asks for when `wish` is wanted: that one, or the one of the step's pair nearer to it. */
export function colourFor(step: ModeStep, wish: Colour): Colour {
  const [bright, dark] = step.pair.map((m) => MODE_COLOURS[m]) as [Colour, Colour];
  return wish - bright > dark - wish ? dark : bright;
}

/** How a line's mode is written after its home note: nothing for the major and `m` for the minor, as in a chord's name, an old mode by its first letters. */
const MODE_SIGNS: Readonly<Record<ModeName, string>> = { major: '', minor: 'm', lydian: ' lyd', mixolydian: ' mix', dorian: ' dor', phrygian: ' phr', locrian: ' loc' };

/** The key of a line as a chord symbol names it, `C` or `Cm`, or `C mix`, in the player's letters: the home note is the same, the colour tells them apart. */
export function colourName(round: ModeRound, which: 'written' | 'turned', naming: NoteNaming): string {
  const key = round.turned.keyMap[0]!, step = homeStep(key);
  return noteLabel({ step, alter: keyAlters(key.fifths)[step], octave: 4 }, naming).replace('b', '♭') + MODE_SIGNS[round.modes[which]];
}

/** Both lines as one chart, the written bars and then the turned ones; the turned ones alone where the student plays the same back. */
export function modePage(round: ModeRound, step: ModeStep): { readonly chart: Chart; readonly asked: readonly number[]; readonly movedFrom: number } {
  if (step.answer === 'same') return { chart: round.turned, asked: round.asked, movedFrom: 0 };
  return transposePage({ written: round.written, moved: round.turned, asked: round.asked, starts: [] });
}
