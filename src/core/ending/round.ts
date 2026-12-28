/**
 * A round of bringing a tune home (ft_1_75 rule 2): four bars of a tune the student knows that end on the key's home note, with the
 * last notes missing. The student plays them; which keys are right follows from where home lies and how far a note may move, so an
 * ending may be the tune's own or another good one. Pure; the same tune, step and seed give the same round.
 */
import { clefsOf, sliceChart, type Chart, type ChartNote } from '../chart';
import { tonicStep } from '../chart/key.ts';
import { diatonicIndex, ledgerLinePositions, midiToSpelling, PIECE_HIGH, PIECE_LOW, spellingToMidi, staffPosition, STEPS, type Spelling } from '../chart/pitch.ts';
import { phrasesOf, type BarSpan } from '../phrases/index.ts';
import { Random } from '../random';
import { melodyIn, melodyOnly, ROUND_BARS, transposeBars } from '../transpose/round.ts';
import { homesOf, inKey, keyNote, moved, type VariationOptions } from '../variation/index.ts';
import type { EndingStep } from './steps.ts';

/** AX-3 provisional: a missing note may need this many ledger lines, and the last bars an ending is taken from. */
const LEDGER = 2;
const LAST_BARS = 2;

export interface EndingRound {
  readonly bars: BarSpan;
  /** The melody of the four bars, as the piece writes it. */
  readonly written: Chart;
  /** The missing notes, by their index in `written`, in the order they are asked. */
  readonly missing: readonly number[];
  /** How many letters a missing note may lie from the one before it; null: any home note. */
  readonly move: number | null;
  /** No note stands three times running, so what the student makes up is a tune (ft_1_83's answers). */
  readonly varied?: true;
}

/** The stretches of `chart` a round can take: four bars of single notes that end on the home note of their one major key, no note held over the last bars. */
export function endingBars(chart: Chart): BarSpan[] {
  const homes = new Set(phrasesOf(chart, chart.id).filter((p) => p.endsHome).map((p) => p.bars.to));
  return transposeBars(chart).filter((span) => {
    if (!homes.has(span.to)) return false;
    const four = sliceChart(chart, span.from, span.to), line = melodyIn(four);
    const last = line.filter((n) => n.bar >= ROUND_BARS - LAST_BARS);
    return four.keyMap.length === 1 && four.keyMap[0]!.mode === 'major' && last.every((n) => inKey(four, n) && !n.tieNext);
  });
}

/** Every round `step` can make of `bars`, in each key and with each number of missing notes it allows; none where the tune's end does not serve it. */
export function endingRounds(chart: Chart, bars: BarSpan, step: EndingStep, options: VariationOptions = {}): EndingRound[] {
  const tune = melodyOnly(sliceChart(chart, bars.from, bars.to));
  return inKeys(tune, step, options).flatMap((written) => stopped(written, bars, step));
}

/** The tune in its own key where the step allows it, and where the step allows sharps or flats in every other key it can be moved to. */
function inKeys(tune: Chart, step: EndingStep, options: VariationOptions): Chart[] {
  const [least, most] = step.signs, phrase = { chart: tune, bars: { from: 0, to: ROUND_BARS - 1 } };
  const homes = most === 0 ? [] : homesOf(phrase);
  const elsewhere = homes.flatMap((home) => { const made = moved(phrase, home, options); return made.ok ? [made.phrase.chart] : []; });
  return [tune, ...elsewhere].filter((c) => { const signs = Math.abs(fifthsAt(c)); return signs >= least && signs <= most; });
}

function stopped(written: Chart, bars: BarSpan, step: EndingStep): EndingRound[] {
  const line = melodyIn(written), [least, most] = step.missing;
  const rounds: EndingRound[] = [];
  for (let n = least; n <= Math.min(most, line.length - 1); n++) {
    const gone = line.slice(-n), before = line.at(-n - 1)!, stop = diatonicIndex(before.spelling);
    if (gone[0]!.bar < ROUND_BARS - LAST_BARS) break;
    // the held half of a tied note is no key of its own
    if (before.tieNext) continue;
    const away = homeAway(written, stop);
    // a walk has a note for every letter of the way
    if (away < step.away[0] || away > step.away[1] || (step.move !== null && away > n * step.move)) continue;
    const round = { bars, written, missing: gone.map((g) => written.notes.indexOf(g)), move: step.move };
    // the tune's own ending is always one of the right ones
    if (ownFits(round)) rounds.push(round);
  }
  return rounds;
}

function ownFits(round: EndingRound): boolean {
  const own = round.missing.map((i) => round.written.notes[i]!.spelling);
  return own.every((s, i) => openPlaces(round, own.slice(0, i)).includes(diatonicIndex(s)));
}

/** One round of `step` from the bars of `chart`, drawn by `seed`; null when none of them serves it. */
export function endingRound(chart: Chart, spans: readonly BarSpan[], step: EndingStep, seed: string, options: VariationOptions = {}): EndingRound | null {
  const random = new Random(`ending#${seed}`);
  for (const bars of random.shuffle(spans)) {
    const rounds = endingRounds(chart, bars, step, options);
    if (rounds.length > 0) return random.pick(rounds);
  }
  return null;
}

/** Every place, in letters up from C0, a note of the melody's hand may stand on: the keys a piece may use, near its staff. */
function readablePlaces(written: Chart): number[] {
  // the missing notes are the last ones, so the clef is the one the tune ends in
  const last = written.notes.at(-1)!, clef = clefsOf(written)(last.track, last.tick), fifths = fifthsAt(written);
  const places: number[] = [];
  for (let i = diatonicIndex(midiToSpelling(PIECE_LOW)); i <= diatonicIndex(midiToSpelling(PIECE_HIGH)); i++) {
    const spelling = keyNote(fifths, i), midi = spellingToMidi(spelling);
    if (midi >= PIECE_LOW && midi <= PIECE_HIGH && ledgerLinePositions(staffPosition(spelling, clef)).length <= LEDGER) places.push(i);
  }
  return places;
}

/** How many letters the nearest home note lies from `index`, of those that can stand on the staff. */
function homeAway(written: Chart, index: number, places = readablePlaces(written)): number {
  const home = STEPS.indexOf(tonicStep(fifthsAt(written), 'major'));
  return Math.min(...places.filter((p) => p % 7 === home).map((p) => Math.abs(p - index)));
}

/**
 * The places on the staff, in letters up from C0, where the next missing note may stand after the `placed` ones: near enough to
 * the note before, with home still in reach of the notes left, and home itself for the last.
 */
export function openPlaces(round: EndingRound, placed: readonly Spelling[]): number[] {
  const { written, missing, move } = round, places = readablePlaces(written);
  const from = diatonicIndex(placed.at(-1) ?? beforeEnd(round).spelling), left = missing.length - placed.length - 1;
  return places.filter((i) => (move === null || Math.abs(i - from) <= move) && homeAway(written, i, places) <= left * (move ?? 0) && !tooOften(round, placed, i));
}

/** Whether a note at `i` would stand a third time running in a round where none may, or, with one note left, would leave only a third home note to end on. */
export function tooOften({ written, missing, varied }: EndingRound, placed: readonly Spelling[], i: number): boolean {
  if (!varied) return false;
  const left = missing.length - placed.length - 1, before = [...melodyIn(written).slice(0, -missing.length).map((n) => n.spelling), ...placed].slice(-2).map(diatonicIndex);
  return before.at(-1) === i && ((before.length === 2 && before[0] === i) || (left === 1 && homeAway(written, i) === 0));
}

/** Those places as the notes a key there writes. */
export function openSpellings(round: EndingRound, placed: readonly Spelling[]): Spelling[] {
  return openPlaces(round, placed).map((i) => keyNote(fifthsAt(round.written), i));
}

/** The note the tune stopped on. */
export function beforeEnd(round: EndingRound): ChartNote {
  return melodyIn(round.written).at(-round.missing.length - 1)!;
}

/** The sharps (or flats, under nought) of a round's one key. */
export const fifthsAt = (chart: Chart): number => chart.keyMap[0]!.fifths;

/** A note on another key; the finger written for the old one says nothing of it. */
function moveNote(note: ChartNote, spelling: Spelling): ChartNote {
  const there = { ...note, spelling, midi: spellingToMidi(spelling) };
  delete there.finger;
  return there;
}

/** The tune with the student's ending in place of its own. */
export function endedTune(round: EndingRound, placed: readonly Spelling[]): Chart {
  const at = new Map(placed.map((spelling, i) => [round.missing[i]!, spelling]));
  const notes = round.written.notes.map((n, i) => { const s = at.get(i); return s && spellingToMidi(s) !== n.midi ? moveNote(n, s) : n; });
  const { range } = round.written, midis = notes.map((n) => n.midi);
  return { ...round.written, notes, range: { ...range, low: Math.min(range.low, ...midis), high: Math.max(range.high, ...midis) } };
}

/** What sounds while the end is missing: the tune up to its last note there, the student's own among them. */
export function tuneSoFar(round: EndingRound, placed: readonly Spelling[]): Chart {
  const left = new Set(round.missing.slice(placed.length)), ended = endedTune(round, placed);
  return { ...ended, notes: ended.notes.filter((_, i) => !left.has(i)) };
}
